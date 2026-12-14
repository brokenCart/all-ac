"use client";

import { useEffect, useState } from "react";
import { Undo2, X } from "lucide-react";
import { dismissUndo, undoLast, useStorageOk, useUndo } from "@/lib/store";
import { accountsEnabled, retrySync, useAccount } from "@/lib/sync";

/**
 * Page-wide notices under the top bar: a warning when this browser stops saving or the account stops
 * syncing, and a short-lived "undo" for the last change that removed something (an untick, a reset,
 * an import).
 */
export function Notices() {
  const storageOk = useStorageOk();
  const undo = useUndo();
  const [paused, setPaused] = useState(false);

  // Reset hover/focus pause whenever a new undo offer appears.
  const [lastUndoId, setLastUndoId] = useState<number | null>(null);
  if ((undo?.id ?? null) !== lastUndoId) {
    setLastUndoId(undo?.id ?? null);
    if (paused) setPaused(false);
  }

  // The undo offer goes after a few seconds (pausing while hovered or focused), or on any new change.
  useEffect(() => {
    if (!undo || paused) return;
    const remaining = Math.max(2000, undo.until - Date.now());
    const t = setTimeout(dismissUndo, remaining);
    return () => clearTimeout(t);
  }, [undo, paused]);

  // Ctrl/⌘+Z triggers the active undo offer (outside text inputs); Escape dismisses it.
  useEffect(() => {
    if (!undo) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const editable = !!t && (/input|textarea|select/i.test(t.tagName) || t.isContentEditable);
      if (!editable && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undoLast();
      } else if (e.key === "Escape" && !editable) {
        dismissUndo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  return (
    <>
      {!storageOk && (
        <p className="notice notice-err" role="alert">
          This browser isn&apos;t saving your progress (storage is full or blocked). Changes last until you close the
          tab. Export from the log page or sign in to keep them.
        </p>
      )}
      {accountsEnabled && <SyncNotice />}
      <div className="toast-slot" aria-live="polite">
        {undo && (
          <div
            className="toast"
            key={undo.id}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
            }}
          >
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

/** A failed save or pull stays on screen, in plain words, with a way to try again. */
function SyncNotice() {
  const acc = useAccount();
  const [retrying, setRetrying] = useState(false);
  if (!acc.user || acc.status === "synced" || (acc.status === "syncing" && !retrying)) return null;
  if (acc.status === "syncing") return <p className="notice">Trying again…</p>;
  return (
    <p className="notice notice-err" role="alert" title={acc.errorDetail ?? undefined}>
      {acc.error}
      <button
        type="button"
        className="notice-act"
        disabled={retrying}
        onClick={async () => {
          setRetrying(true);
          await retrySync();
          setRetrying(false);
        }}
      >
        try again
      </button>
    </p>
  );
}
