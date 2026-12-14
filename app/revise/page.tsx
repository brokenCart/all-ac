"use client";

import { ENTRIES_BY_KEY, UNIQUE_PROBLEMS } from "@/lib/sheet";
import { useActiveSheet } from "@/lib/useSheet";
import { daysUntil, isDue, REVISIT_DAYS, useStore } from "@/lib/store";
import { ProblemTable } from "@/components/ProblemTable";
import { Padded } from "@/components/Padded";

export default function RevisePage() {
  const s = useStore();
  const activeSheet = useActiveSheet();
  const now = Date.now();
  const scheduled = UNIQUE_PROBLEMS.filter((p) => s.solved[p.key]?.revisit)
    .map((p) => (ENTRIES_BY_KEY.get(p.key) ?? []).find((e) => e.sheetId === activeSheet.id) ?? p)
    .sort((a, b) => s.solved[a.key]!.revisit!.due - s.solved[b.key]!.revisit!.due);
  const due = scheduled.filter((p) => isDue(s.solved[p.key], now));
  const later = scheduled.filter((p) => !isDue(s.solved[p.key], now));
  const nextDue = later[0] ? daysUntil(s.solved[later[0].key]!.revisit!.due, now) : null;

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">revise</h1>
        <p className="detail-meta">
          Problems you mark for revisit come back after {REVISIT_DAYS.join(", ")} days. &ldquo;got it&rdquo; moves one
          on to the next, longer gap; &ldquo;again&rdquo; starts it over at {REVISIT_DAYS[0]} days.
        </p>
      </header>
      <section className="revise-block" aria-labelledby="due-h">
        <h2 id="due-h" className="section-h">
          due now{" "}
          <span className={due.length ? "amber" : "dim"}>
            <Padded n={due.length} width={2} />
          </span>
        </h2>
        <ProblemTable
          groups={[{ title: "", problems: due }]}
          s={s}
          showStep
          emptyText={
            scheduled.length === 0
              ? "Nothing queued. Press “revisit” on a solved problem to add it."
              : `Nothing due today. Next revisit is in ${nextDue} day${nextDue === 1 ? "" : "s"}.`
          }
        />
      </section>
      <section className="revise-block" aria-labelledby="later-h">
        <h2 id="later-h" className="section-h">
          coming up{" "}
          <span className="dim">
            <Padded n={later.length} width={2} />
          </span>
        </h2>
        <ProblemTable
          groups={[{ title: "", problems: later }]}
          s={s}
          showStep
          emptyText="Nothing scheduled after today."
        />
      </section>
    </div>
  );
}
