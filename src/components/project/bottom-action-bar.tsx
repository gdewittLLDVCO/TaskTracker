"use client";

import { useEffect, useState } from "react";
import { Mic, Plus, Upload } from "lucide-react";

/**
 * Thumb-zone actions, pinned to the bottom with safe-area padding. Hidden
 * while any input/textarea is focused so the iOS keyboard doesn't overlap it.
 */
export function BottomActionBar({
  onAddTask,
  onRecord,
  onUpload,
}: {
  onAddTask: () => void;
  onRecord: () => void;
  onUpload: () => void;
}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const isEditable = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.isContentEditable);
    const onFocusIn = (e: FocusEvent) => {
      if (isEditable(e.target)) setHidden(true);
    };
    const onFocusOut = () => setHidden(false);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  if (hidden) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-stretch">
        <button
          type="button"
          onClick={onAddTask}
          className="flex flex-1 items-center justify-center gap-1.5 text-sm text-foreground active:bg-secondary"
        >
          <Plus className="size-4.5" /> Task
        </button>
        <button
          type="button"
          onClick={onRecord}
          aria-label="Record a voice note"
          className="flex flex-1 items-center justify-center"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card">
            <Mic className="size-4.5" />
          </span>
        </button>
        <button
          type="button"
          onClick={onUpload}
          className="flex flex-1 items-center justify-center gap-1.5 text-sm text-foreground active:bg-secondary"
        >
          <Upload className="size-4.5" /> Upload
        </button>
      </div>
    </div>
  );
}
