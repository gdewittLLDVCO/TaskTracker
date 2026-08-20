"use client";

import { useState } from "react";
import { Mic, Square } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useRecorder } from "@/hooks/use-recorder";
import { formatDuration } from "@/lib/format";
import { MAX_RECORDING_SECONDS } from "@/lib/constants";

export function RecordSheet({
  open,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    blob: Blob,
    seconds: number,
    format: { mimeType: string; extension: string },
  ) => Promise<boolean>;
}) {
  const recorder = useRecorder(MAX_RECORDING_SECONDS);
  const [saving, setSaving] = useState(false);

  function close(next: boolean) {
    if (!next) recorder.reset();
    onOpenChange(next);
  }

  async function save() {
    if (!recorder.blob || !recorder.format) return;
    setSaving(true);
    const ok = await onSave(recorder.blob, recorder.seconds, recorder.format);
    setSaving(false);
    if (ok) close(false);
  }

  const nearCap = recorder.seconds >= MAX_RECORDING_SECONDS - 30;

  return (
    <Drawer open={open} onOpenChange={close} dismissible={recorder.state !== "recording"}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>Voice note</DrawerTitle>
        </DrawerHeader>

        <div className="flex flex-col items-center gap-6 px-4 pb-10">
          {recorder.state === "error" && (
            <p className="text-center text-sm text-status-blocked">
              {recorder.error}
            </p>
          )}

          {(recorder.state === "idle" ||
            recorder.state === "requesting" ||
            recorder.state === "error") && (
            <button
              type="button"
              onClick={recorder.start}
              disabled={recorder.state === "requesting"}
              className="flex size-20 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sheet active:scale-95"
              aria-label="Start recording"
            >
              <Mic className="size-8" />
            </button>
          )}

          {recorder.state === "recording" && (
            <>
              <p
                className={`font-mono text-3xl tabular-nums ${nearCap ? "text-status-blocked" : ""}`}
              >
                {formatDuration(recorder.seconds)}
                <span className="ml-2 text-sm text-muted-foreground">
                  / {formatDuration(MAX_RECORDING_SECONDS)}
                </span>
              </p>
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="size-2.5 animate-pulse rounded-full bg-status-blocked" />
                Recording — keep the screen on
              </span>
              <button
                type="button"
                onClick={recorder.stop}
                className="flex size-20 items-center justify-center rounded-full bg-status-blocked text-white shadow-sheet active:scale-95"
                aria-label="Stop recording"
              >
                <Square className="size-7" />
              </button>
            </>
          )}

          {recorder.state === "stopped" && recorder.blob && (
            <>
              <p className="text-sm text-muted-foreground">
                {formatDuration(recorder.seconds)} recorded
              </p>
              {recorder.previewUrl && (
                <audio controls src={recorder.previewUrl} className="h-10 w-full" />
              )}
              <div className="flex w-full gap-2">
                <Button
                  variant="outline"
                  className="h-12 flex-1"
                  onClick={recorder.reset}
                  disabled={saving}
                >
                  Re-record
                </Button>
                <Button className="h-12 flex-1" onClick={save} disabled={saving}>
                  {saving ? "Uploading…" : "Save"}
                </Button>
              </div>
            </>
          )}

          <p className="text-center text-xs text-muted-foreground">
            Recordings are transcribed automatically. Audio stays playable.
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
