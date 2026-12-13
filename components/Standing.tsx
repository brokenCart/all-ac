"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { UNIQUE_PROBLEMS, type Sheet } from "@/lib/sheet";
import { isDue, type State } from "@/lib/store";

/**
 * A count zero-padded to `width` digits, with the padding set in the unlit dot colour: the column keeps
 * its width, but "022" reads as 22 and an empty sheet as 0, not as a zeroed odometer.
 */
export function Padded({ n, width }: { n: number; width: number }) {
  const digits = String(n);
  const lead = Math.max(0, width - digits.length);
  return (
    <span className="tnum" aria-label={digits}>
      {lead > 0 && (
        <span className="pad-lead" aria-hidden>
          {"0".repeat(lead)}
        </span>
      )}
      <span aria-hidden>{digits}</span>
    </span>
  );
}

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Problems ticked today (and still ticked), plus off-sheet solves logged today. */
function solvedToday(s: State): number {
  const since = startOfToday();
  const keys = new Set<string>();
  for (const ev of s.log) {
    if (ev.t < since) break; // newest first
    if ((ev.kind === "solved" && s.solved[ev.key]) || (ev.kind === "extra" && s.extras.some((x) => x.key === ev.key)))
      keys.add(ev.key);
  }
  return keys.size;
}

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
  const dueAll = UNIQUE_PROBLEMS.filter((p) => isDue(s.solved[p.key], now)).length;
  const dueElsewhere = dueAll - due;
  const today = solvedToday(s);

  return (
    <section className="standing" aria-label="Where you stand">
      <div className="standing-main">
        <h1 className="label">solved · {sheet.short}</h1>
        <p className="big-count">
          <Padded n={total} width={String(sheet.total).length} />
          <span className="big-of">/{sheet.total}</span>
        </p>
        <p className="standing-foot">
          {today > 0 && (
            <span className="today">
              <span className="amber tnum">+{today}</span> today
            </span>
          )}
          {onReset && (
            <button type="button" className="reset-sheet" disabled={total === 0} onClick={onReset}>
              <RotateCcw size={12} strokeWidth={1.75} aria-hidden /> reset this sheet
            </button>
          )}
        </p>
      </div>
      <dl className="standing-kv">
        {sheet.bands.map((b) => (
          <div key={b.id}>
            <dt className="label">{b.label}</dt>
            <dd className={`kv-num d-${b.tone}`}>
              <Padded n={solved[b.id] ?? 0} width={String(b.total).length} />
              <span className="kv-of">/{b.total}</span>
            </dd>
          </div>
        ))}
        <div>
          <dt className="label">revise due</dt>
          <dd className={`kv-num ${due ? "amber" : "dim"}`}>
            <Padded n={due} width={2} />
          </dd>
          {dueElsewhere > 0 && (
            <dd className="kv-note">
              <Link href="/revise">+{dueElsewhere} in other sheets</Link>
            </dd>
          )}
        </div>
        {s.extras.length > 0 && (
          <div>
            <dt className="label">
              <Link href="/log#extras-h" title="Solves logged from a pasted link that aren't on any sheet">
                off-sheet
              </Link>
            </dt>
            <dd className="kv-num">
              <Padded n={s.extras.length} width={2} />
            </dd>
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
