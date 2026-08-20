"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  Loader2,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { UserChip } from "@/components/shared/user-chip";
import { RelativeTime } from "@/components/shared/relative-time";
import { formatBytes } from "@/lib/format";
import type { Tables } from "@/lib/database.types";

function iconFor(mime: string) {
  if (mime.startsWith("image/")) return ImageIcon;
  if (mime.includes("pdf") || mime.startsWith("text/")) return FileText;
  return FileIcon;
}

export function FilesSection({
  projectId,
  folders,
  files,
  profileMap,
  currentUserId,
  uploadInputRef,
  onLocalInsert,
  onLocalRemove,
  onRestore,
}: {
  projectId: string;
  folders: Tables<"folders">[];
  files: Tables<"files">[];
  profileMap: Map<string, Tables<"profiles">>;
  currentUserId: string;
  uploadInputRef: React.RefObject<HTMLInputElement | null>;
  onLocalInsert: (row: Tables<"files">) => void;
  onLocalRemove: (id: string) => void;
  onRestore: (row: Tables<"files">) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const sortedFolders = [...folders].sort((a, b) => a.sort_order - b.sort_order);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(
    sortedFolders[0]?.id ?? null,
  );
  const [uploadingNames, setUploadingNames] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const activeFiles = files
    .filter((f) => f.folder_id === activeFolderId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  async function uploadFiles(list: FileList | File[]) {
    if (!activeFolderId) return;
    for (const file of Array.from(list)) {
      const id = crypto.randomUUID();
      const safeName = file.name.replace(/[^\w.\- ]+/g, "_");
      const path = `${projectId}/${activeFolderId}/${id}/${safeName}`;
      const mime = file.type || "application/octet-stream";
      setUploadingNames((names) => [...names, file.name]);

      const { error: uploadError } = await supabase.storage
        .from("files")
        .upload(path, file, { contentType: mime });

      if (uploadError) {
        setUploadingNames((names) => names.filter((n) => n !== file.name));
        toast.error(`Couldn't upload ${file.name}`, {
          description: uploadError.message,
        });
        continue;
      }

      const row: Tables<"files"> = {
        id,
        project_id: projectId,
        folder_id: activeFolderId,
        storage_path: path,
        filename: file.name,
        size_bytes: file.size,
        mime_type: mime,
        uploaded_by: currentUserId,
        created_at: new Date().toISOString(),
      };
      const { error: insertError } = await supabase.from("files").insert({
        id: row.id,
        project_id: row.project_id,
        folder_id: row.folder_id,
        storage_path: row.storage_path,
        filename: row.filename,
        size_bytes: row.size_bytes,
        mime_type: row.mime_type,
        uploaded_by: row.uploaded_by,
      });
      setUploadingNames((names) => names.filter((n) => n !== file.name));
      if (insertError) {
        await supabase.storage.from("files").remove([path]);
        toast.error(`Couldn't save ${file.name}`);
        continue;
      }
      onLocalInsert(row);
    }
  }

  async function openFile(file: Tables<"files">) {
    // Pre-open so mobile popup blockers don't eat the tab after the await.
    const win = window.open("about:blank", "_blank");
    const { data, error } = await supabase.storage
      .from("files")
      .createSignedUrl(file.storage_path, 3600);
    if (error || !data) {
      win?.close();
      toast.error("Couldn't open the file.");
      return;
    }
    if (win) win.location.href = data.signedUrl;
    else window.location.assign(data.signedUrl);
  }

  async function deleteFile(file: Tables<"files">) {
    onLocalRemove(file.id);
    const { error } = await supabase.from("files").delete().eq("id", file.id);
    if (error) {
      onRestore(file);
      toast.error("Couldn't delete the file.");
      return;
    }
    await supabase.storage.from("files").remove([file.storage_path]);
  }

  return (
    <section id="files" className="scroll-mt-28">
      <h2 className="mb-3 font-serif text-base text-primary">Files</h2>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2">
        {sortedFolders.map((folder) => {
          const count = files.filter((f) => f.folder_id === folder.id).length;
          const active = folder.id === activeFolderId;
          return (
            <button
              key={folder.id}
              type="button"
              onClick={() => setActiveFolderId(folder.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-sunken text-muted-foreground"
              }`}
            >
              {folder.name}
              {count > 0 && (
                <span className={active ? "opacity-70" : "opacity-60"}>
                  {" "}
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl bg-card shadow-card transition-colors ${
          dragOver ? "ring-2 ring-ring/60" : ""
        }`}
      >
        {activeFiles.length === 0 && uploadingNames.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            Nothing here yet — drop files or use Upload below.
          </p>
        )}

        <ul className="divide-y divide-border/60">
          {uploadingNames.map((name) => (
            <li
              key={`up-${name}`}
              className="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" />
              Uploading {name}…
            </li>
          ))}
          {activeFiles.map((file) => {
            const Icon = iconFor(file.mime_type);
            return (
              <li key={file.id} className="flex items-center gap-3 px-3 py-1 animate-fade-slide-in">
                <button
                  type="button"
                  onClick={() => openFile(file)}
                  className="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left"
                >
                  <Icon className="size-4.5 shrink-0 text-action" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">
                      {file.filename}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      {formatBytes(file.size_bytes)}
                      {" · "}
                      <UserChip
                        profile={profileMap.get(file.uploaded_by)}
                        size="sm"
                      />
                      <RelativeTime iso={file.created_at} />
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${file.filename}`}
                  onClick={() => deleteFile(file)}
                  className="flex size-10 shrink-0 items-center justify-center text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <input
        ref={uploadInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) uploadFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </section>
  );
}
