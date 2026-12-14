"use client";

import { useRef } from "react";
import { levelLabel, type Sheet } from "@/lib/sheet";
import { isDue, type State } from "@/lib/store";

export function DotMap({
  sheet,
  s,
  selected,
  onSelect,
}: {
  sheet: Sheet;
  s: State;
  selected: number;
  onSelect: (step: number, problem?: number) => void;
}) {
  // Problems solved before this view mounted don't animate; ones lit during the session do. The map
  // only mounts once saved progress is read (FirstRunGate), so the first render sees the real state.
  const initial = useRef<Set<string> | null>(null);
  if (initial.current === null) initial.current = new Set(Object.keys(s.solved));
  const now = Date.now();

  return (
    <section className="map" aria-label="Every problem in the sheet, one row per step">
      {sheet.steps.map((st) => {
        const solvedCount = st.problems.filter((p) => s.solved[p.key]).length;
        const complete = solvedCount === st.problems.length;
        return (
          <button
            key={st.n}
            type="button"
            className="map-row"
            aria-pressed={selected === st.n}
            aria-label={`Step ${st.n}, ${st.short}: ${solvedCount} of ${st.problems.length} solved`}
            data-complete={complete || undefined}
            onClick={(e) => {
              const n = (e.target as HTMLElement).dataset?.n;
              onSelect(st.n, n ? Number(n) : undefined);
            }}
          >
            <span className="map-k">{String(st.n).padStart(2, "0")}</span>
            <span className="map-name">{st.short}</span>
            <span className="map-dots" aria-hidden>
              {st.problems.map((p) => {
                const e = s.solved[p.key];
                const state = isDue(e, now) ? "due" : e ? "solved" : undefined;
                const fresh = !!e && initial.current !== null && !initial.current.has(p.key);
                return (
                  <span
                    key={`${p.sheetId}:${p.n}`}
                    className="dot"
                    data-s={state}
                    data-new={fresh || undefined}
                    data-n={p.n}
                    title={`#${p.n} ${p.name}${levelLabel(p) ? ` · ${levelLabel(p)}` : ""}`}
                  />
                );
              })}
            </span>
            <span className="map-count tnum">
              {solvedCount}/{st.problems.length}
            </span>
          </button>
        );
      })}
    </section>
  );
}
