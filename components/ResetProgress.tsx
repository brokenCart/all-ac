"use client";

import { useRef } from "react";
import { noteCount, resetAll, resetProblems, useStore } from "@/lib/store";
import { SHEETS_BY_KEY, type Sheet } from "@/lib/sheet";
import { accountsEnabled, useAccount } from "@/lib/sync";

/**
 * Confirm step for a reset: says exactly what will go, with the safe choice focused.
 * A sheet's reset lives on that sheet's map; erasing everything lives on the log page.
 */
export function ResetConfirm({
  sheet,
  onDone,
  onClose,
}: {
  /** The sheet to reset; omit to erase all progress. */
  sheet?: Sheet;
  onDone: (text: string) => void;
  onClose: () => void;
}) {
  const s = useStore();
  const acc = useAccount();
  const cancel = useReturnFocus(onClose);
  const synced = accountsEnabled && !!acc.user;

  const sheetSolvedKeys = sheet ? [...new Set(sheet.problems.filter((p) => s.solved[p.key]).map((p) => p.key))] : [];
  const shared = sheet
    ? sheetSolvedKeys.filter((k) => (SHEETS_BY_KEY.get(k) ?? []).some((id) => id !== sheet.id)).length
    : 0;

  function confirm() {
    if (sheet) {
      const n = resetProblems(
        sheet.problems.map((p) => p.key),
        `reset ${sheet.short}`,
      );
      onDone(`Reset ${sheet.short}: ${n} ${n === 1 ? "problem" : "problems"} unticked.`);
    } else {
      resetAll();
      onDone("All progress erased.");
    }
    onClose();
  }

  return (
    <div
      className="reset"
      role="alertdialog"
      aria-labelledby="reset-q"
      aria-describedby="reset-d"
      onKeyDown={(e) => {
        if (e.key === "Escape") cancel();
      }}
    >
      <p id="reset-q" className="reset-q">
        {sheet
          ? `Untick all ${sheetSolvedKeys.length} solved ${sheetSolvedKeys.length === 1 ? "problem" : "problems"} in ${sheet.short}?`
          : `Erase all progress: ${Object.keys(s.solved).length} solved, ${s.extras.length} off-sheet, ${noteCount(s)} ${noteCount(s) === 1 ? "note" : "notes"}, and the whole log?`}
      </p>
      <p id="reset-d" className="reset-d">
        {shared > 0 && <>{shared} of them are also in other sheets and will be unticked there too. </>}
        {sheet && <>Their revisits and log entries are deleted with them; notes stay. </>}
        You can undo it for a few seconds afterwards{synced ? "; after that it's gone from this browser and your account" : ""}.{" "}
        {sheet ? "Export from the log page first to keep a copy." : "Export first to keep a copy."}
      </p>
      <div className="reset-actions">
        <button type="button" className="btn" autoFocus onClick={cancel}>
          cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={confirm}>
          {sheet ? `yes, reset ${sheet.short}` : "yes, erase everything"}
        </button>
      </div>
    </div>
  );
}

/**
 * For an inline confirm: remembers what had focus when it opened (its trigger), and puts focus back
 * there when the confirm is dismissed, so keyboard users don't land at the top of the page.
 */
export function useReturnFocus(onClose: () => void) {
  const opener = useRef<HTMLElement | null>(null);
  if (opener.current === null && typeof document !== "undefined") {
    opener.current = document.activeElement as HTMLElement | null;
  }
  return () => {
    onClose();
    const el = opener.current;
    requestAnimationFrame(() => el?.isConnected && el.focus());
  };
}
