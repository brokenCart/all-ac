"use client";

import { useEffect } from "react";
import { Undo2, X } from "lucide-react";
import { dismissUndo, undoLast, useStorageOk, useUndo } from "@/lib/store";

const UNDO_FOR = 8000;

/**
 * Page-wide notices under the top bar: a warning when this browser stops saving, and a short-lived
 * "undo" for the last change that removed something (an untick, a reset, an import).
 */
export function Notices() {
  const storageOk = useStorageOk();
  const undo = useUndo();

  // The undo offer goes after a few seconds, or as soon as anything else changes (useUndo returns null).
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(dismissUndo, UNDO_FOR);
    return () => clearTimeout(t);
  }, [undo]);

  return (
    <>
      {!storageOk && (
        <p className="notice notice-err" role="alert">
          This browser isn&apos;t saving your progress (storage is full or blocked). Changes last until you close the
          tab. Export from the log page or sign in to keep them.
        </p>
      )}
      <div className="toast-slot" aria-live="polite">
        {undo && (
          <div className="toast" key={undo.id}>
            <span className="toast-text">{undo.label}</span>
            <button type="button" className="toast-act" onClick={undoLast}>
              <Undo2 size={13} strokeWidth={1.75} aria-hidden /> undo
            </button>
            <button type="button" className="icon-btn" aria-label="Dismiss" onClick={dismissUndo}>
              <X size={13} strokeWidth={1.75} aria-hidden />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
