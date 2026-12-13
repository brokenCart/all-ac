"use client";

import { RotateCcw } from "lucide-react";
import { pad, type Sheet } from "@/lib/sheet";
import { isDue, type State } from "@/lib/store";

export function Standing({ s, sheet, onReset }: { s: State; sheet: Sheet; onReset?: () => void }) {
  const now = Date.now();
  const solved: Record<string, number> = {};
  const dueKeys = new Set<string>();
  let total = 0;
  for (const p of sheet.problems) {
    const e = s.solved[p.key];
    if (e) {
      solved[p.band] = (solved[p.band] ?? 0) + 1;
      total += 1;
    }
    if (isDue(e, now)) dueKeys.add(p.key);
  }
  const due = dueKeys.size;

  return (
    <section className="standing" aria-label="Where you stand">
      <div className="standing-main">
        <h1 className="label">solved · {sheet.short}</h1>
        <p className="big-count">
          <span className="tnum">{pad(total, String(sheet.total).length)}</span>
          <span className="big-of">/{sheet.total}</span>
        </p>
        {onReset && (
          <button type="button" className="reset-sheet" disabled={total === 0} onClick={onReset}>
            <RotateCcw size={12} strokeWidth={1.75} aria-hidden /> reset this sheet
          </button>
        )}
      </div>
      <dl className="standing-kv">
        {sheet.bands.map((b) => (
          <div key={b.id}>
            <dt className="label">{b.label}</dt>
            <dd className={`kv-num d-${b.tone}`}>
              {solved[b.id] ?? 0}
              <span className="kv-of">/{b.total}</span>
            </dd>
          </div>
        ))}
        <div>
          <dt className="label">revise due</dt>
          <dd className={`kv-num ${due ? "amber" : "dim"}`}>{pad(due, 2)}</dd>
        </div>
        {s.extras.length > 0 && (
          <div>
            <dt className="label">off-sheet</dt>
            <dd className="kv-num">{s.extras.length}</dd>
          </div>
        )}
      </dl>
      <ul className="legend" aria-label="Map legend">
        <li>
          <span className="dot" data-s="solved" aria-hidden />
          solved
        </li>
        <li>
          <span className="dot" data-s="due" aria-hidden />
          revise due
        </li>
        <li>
          <span className="dot" aria-hidden />
          to do
        </li>
      </ul>
    </section>
  );
}
