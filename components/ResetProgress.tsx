"use client";

import { useState } from "react";
import { resetAll, resetProblems, useStore } from "@/lib/store";
import { useActiveSheet } from "@/lib/useSheet";
import { SHEETS_BY_KEY } from "@/lib/sheet";
import { accountsEnabled, useAccount } from "@/lib/sync";

type Scope = "sheet" | "all";

/** Two-step reset, opened from the log page header: pick what to clear, read what it will do, then confirm. */
export function ResetProgress({ onDone, onClose }: { onDone: (text: string) => void; onClose: () => void }) {
  const s = useStore();
  const sheet = useActiveSheet();
  const acc = useAccount();
  const [asking, setAsking] = useState<Scope | null>(null);

  const sheetSolved = sheet.problems.filter((p) => s.solved[p.key]);
  const shared = sheetSolved.filter((p) => (SHEETS_BY_KEY.get(p.key) ?? []).some((id) => id !== sheet.id)).length;
  const allSolved = Object.keys(s.solved).length;
  const nothing = allSolved === 0 && s.extras.length === 0 && s.log.length === 0;
  const synced = accountsEnabled && !!acc.user;

  function confirm() {
    if (asking === "sheet") {
      const n = resetProblems(sheet.problems.map((p) => p.key));
      onDone(`Reset ${sheet.short}: ${n} ${n === 1 ? "problem" : "problems"} unticked.`);
    } else {
      resetAll();
      onDone("All progress reset.");
    }
    setAsking(null);
    onClose();
  }

  return (
    <section className="reset" aria-labelledby="reset-h">
      <h2 id="reset-h" className="label">
        reset progress
      </h2>
      {asking ? (
        <div className="reset-confirm" role="alertdialog" aria-labelledby="reset-q" aria-describedby="reset-d">
          <p id="reset-q" className="reset-q">
            {asking === "sheet"
              ? `Untick all ${sheetSolved.length} solved problems in ${sheet.short}?`
              : `Erase all progress: ${allSolved} solved, ${s.extras.length} off-sheet, and the whole log?`}
          </p>
          <p id="reset-d" className="reset-d">
            {asking === "sheet" && shared > 0 && (
              <>
                {shared} of them are also in other sheets and will be unticked there too.{" "}
              </>
            )}
            Revisits go with them. This can&apos;t be undone
            {synced ? ", and your account is reset too" : ""}; export first if you might want it back.
          </p>
          <div className="reset-actions">
            <button type="button" className="btn" autoFocus onClick={() => setAsking(null)}>
              back
            </button>
            <button type="button" className="btn btn-danger" onClick={confirm}>
              {asking === "sheet" ? `yes, reset ${sheet.short}` : "yes, erase everything"}
            </button>
          </div>
        </div>
      ) : (
        <div className="reset-actions">
          <button type="button" className="btn btn-danger" disabled={sheetSolved.length === 0} onClick={() => setAsking("sheet")}>
            reset {sheet.short}
          </button>
          <button type="button" className="btn btn-danger" disabled={nothing} onClick={() => setAsking("all")}>
            reset everything
          </button>
          <button type="button" className="btn" onClick={onClose}>
            cancel
          </button>
        </div>
      )}
    </section>
  );
}
