"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { UNIQUE_PROBLEMS, type Sheet } from "@/lib/sheet";
import { isDue, type State } from "@/lib/store";
import { uniqueSolved } from "./Overall";
import { Padded } from "./Padded";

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
  const everywhere = uniqueSolved(s);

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
          {everywhere > total && (
            <Link className="everywhere" href="/log#overall-h">
              <span className="tnum">{everywhere}</span> across all sheets
            </Link>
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
            <dt className="label">
              <Link href={`/problems?level=${b.id}`} title={`Filter ${sheet.short} to ${b.label} problems`}>
                {b.label}
              </Link>
            </dt>
            <dd className={`kv-num d-${b.tone}`}>
              <Padded n={solved[b.id] ?? 0} width={String(b.total).length} />
              <span className="kv-of">/{b.total}</span>
            </dd>
          </div>
        ))}
        <div>
          <dt className="label">
            {due > 0 ? <Link href="/revise">revise due</Link> : "revise due"}
          </dt>
          <dd className={`kv-num ${due ? "amber" : "dim"}`}>
            {due > 0 ? (
              <Link href="/revise" className="kv-link" aria-label={`${due} revisits due, open revise`}>
                <Padded n={due} width={2} />
              </Link>
            ) : (
              <Padded n={due} width={2} />
            )}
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
