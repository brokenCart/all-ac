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

  // The undo offer goes after a few seconds, or as soon as anything else changes (useUndo returns null).
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(dismissUndo, Math.max(0, undo.until - Date.now()));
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
      {accountsEnabled && <SyncNotice />}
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
