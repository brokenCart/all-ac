"use client";

import { useMemo, useState } from "react";
import { useActiveSheet } from "@/lib/useSheet";
import { isDue, useStore } from "@/lib/store";
import { ProblemTable } from "@/components/ProblemTable";

type Status = "all" | "todo" | "solved" | "due";

export default function ProblemsPage() {
  const s = useStore();
  const sheet = useActiveSheet();
  const [prevSheetId, setPrevSheetId] = useState(sheet.id);
  const [q, setQ] = useState("");
  const [band, setBand] = useState<string>("all");
  const [status, setStatus] = useState<Status>("all");
  const [hasPractice, setHasPractice] = useState(false);

  const hasUnlinked = sheet.problems.some((p) => !p.practice);
  if (prevSheetId !== sheet.id) {
    setPrevSheetId(sheet.id);
    if (band !== "all" && !sheet.bands.some((b) => b.id === band)) setBand("all");
    if (!hasUnlinked && hasPractice) setHasPractice(false);
  }
  const activeBand = sheet.bands.some((b) => b.id === band) ? band : "all";
  const activeHasPractice = hasUnlinked && hasPractice;

  const now = Date.now();
  const groups = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return sheet.steps.map((st) => ({
      title: `step ${String(st.n).padStart(2, "0")} · ${st.short}`,
      problems: st.problems.filter((p) => {
        const e = s.solved[p.key];
        if (activeBand !== "all" && p.band !== activeBand) return false;
        if (status === "todo" && e) return false;
        if (status === "solved" && !e) return false;
        if (status === "due" && !isDue(e, now)) return false;
        if (activeHasPractice && !p.practice) return false;
        if (terms.length) {
          const hay = `#${p.n} ${p.name} ${p.section} ${p.tags.join(" ")}`.toLowerCase();
          if (!terms.every((t) => hay.includes(t))) return false;
        }
        return true;
      }),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, activeBand, status, activeHasPractice, s, sheet]);

  const shown = groups.reduce((n, g) => n + g.problems.length, 0);

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">problems · {sheet.short}</h1>
        <p className="detail-meta tnum">
          showing {shown} of {sheet.total}
        </p>
      </header>
      <div className="filters" role="search">
        <label className="field">
          <span className="sr-only">Filter by name or number</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="filter by name, topic or #number" />
        </label>
        {sheet.bands.length > 0 && (
        <div className="seg" role="group" aria-label="Level">
          {[{ id: "all", label: "all" }, ...sheet.bands].map((b) => (
            <button key={b.id} type="button" aria-pressed={activeBand === b.id} onClick={() => setBand(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
        )}
        <div className="seg" role="group" aria-label="Status">
          {(
            [
              ["all", "any status"],
              ["todo", "to do"],
              ["solved", "solved"],
              ["due", "revise due"],
            ] as [Status, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={status === id} onClick={() => setStatus(id)}>
              {label}
            </button>
          ))}
        </div>
        {hasUnlinked && (
          <label className="check">
            <input type="checkbox" checked={activeHasPractice} onChange={(e) => setHasPractice(e.target.checked)} />
            has practice link
          </label>
        )}
      </div>
      <ProblemTable
        groups={groups}
        s={s}
        showStep={false}
        emptyText="No problems match these filters. Clear the search or set status back to “any status”."
      />
    </div>
  );
}
