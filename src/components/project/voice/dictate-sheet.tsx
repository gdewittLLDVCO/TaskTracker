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
import type { useDictation } from "@/hooks/use-dictation";

export function DictateSheet({
  open,
  onOpenChange,
  dictation,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dictation: ReturnType<typeof useDictation>;
  onSave: (text: string) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  const hasText = dictation.finalText.trim().length > 0;

  function close(next: boolean) {
    if (!next) dictation.reset();
    onOpenChange(next);
  }

  async function save() {
    if (!hasText) return;
    setSaving(true);
    const ok = await onSave(dictation.finalText.trim());
    setSaving(false);
    if (ok) close(false);
  }

  return (
    <Drawer open={open} onOpenChange={close}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>Dictate a note</DrawerTitle>
        </DrawerHeader>

        <div className="space-y-4 px-4 pb-8">
          {dictation.error && (
            <p className="text-sm text-status-blocked">{dictation.error}</p>
          )}

          {dictation.listening ? (
            <div className="min-h-32 rounded-xl bg-surface-sunken p-4 text-[15px] leading-relaxed">
              {dictation.finalText}
              {dictation.interim && (
                <span className="text-muted-foreground italic">
                  {dictation.finalText ? " " : ""}
                  {dictation.interim}
                </span>
              )}
              {!dictation.finalText && !dictation.interim && (
                <span className="text-muted-foreground">Listening…</span>
              )}
            </div>
          ) : (
            <textarea
              value={dictation.finalText}
              onChange={(e) => dictation.setFinalText(e.target.value)}
              placeholder="Tap the mic and start talking. You can edit before saving."
              className="field-sizing-content min-h-32 w-full resize-none rounded-xl bg-surface-sunken p-4 text-[15px] leading-relaxed outline-none focus:ring-2 focus:ring-ring/40"
            />
          )}

          <div className="flex items-center justify-center gap-4">
            {dictation.listening ? (
              <button
                type="button"
                onClick={dictation.stop}
                className="flex size-16 items-center justify-center rounded-full bg-status-blocked text-white shadow-sheet active:scale-95"
                aria-label="Stop dictating"
              >
                <Square className="size-6" />
              </button>
            ) : (
              <button
                type="button"
                onClick={dictation.start}
                className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sheet active:scale-95"
                aria-label="Start dictating"
              >
                <Mic className="size-6" />
              </button>
            )}
          </div>

          <Button
            className="h-12 w-full"
            onClick={save}
            disabled={!hasText || saving || dictation.listening}
          >
            {saving ? "Saving…" : "Save note"}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
