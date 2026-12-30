"use client";

import { useEffect, useRef, useState } from "react";
import type { Sheet } from "@/lib/sheet";
import { isDue, type State } from "@/lib/store";
import { Marks } from "./Marks";

const FLASH_MS = 750;

/** The sheet as a row per step, each step's problems counted in marks. */
export function DotMap({
  sheet,
  s,
  selected,
  onSelect,
}: {
  sheet: Sheet;
  s: State;
  selected: number;
  onSelect: (step: number) => void;
}) {
  // Track only keys solved during this session's recent tick so switching sheets never re-flashes old marks.
  const prevSolved = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const current = new Set(Object.keys(s.solved));
    if (prevSolved.current === null) {
      prevSolved.current = current;
      return;
    }
    const added = [...current].filter((k) => !prevSolved.current!.has(k));
    prevSolved.current = current;
    if (!added.length) return;
    setFresh((prev) => new Set([...prev, ...added]));
    const timer = setTimeout(() => {
      setFresh((prev) => {
        const next = new Set(prev);
        for (const k of added) next.delete(k);
        return next;
      });
    }, FLASH_MS);
    return () => clearTimeout(timer);
  }, [s.solved]);

  const now = Date.now();

  function onRowKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, idx: number) {
    const last = sheet.steps.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowDown") next = Math.min(last, idx + 1);
    else if (e.key === "ArrowUp") next = Math.max(0, idx - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next !== null && next !== idx) {
      e.preventDefault();
      rowRefs.current[next]?.focus();
    }
  }

  return (
    <section className="map" aria-label="The sheet, one row per step">
      {sheet.steps.map((st, idx) => {
        const solvedCount = st.problems.filter((p) => s.solved[p.key]).length;
        const due = st.problems.filter((p) => isDue(s.solved[p.key], now)).length;
        const complete = solvedCount === st.problems.length;
        return (
          <button
            key={st.n}
            ref={(el) => {
              rowRefs.current[idx] = el;
            }}
            type="button"
            className="map-row"
            aria-pressed={selected === st.n}
            aria-label={`Step ${st.n}, ${st.short}: ${solvedCount} of ${st.problems.length} solved${due ? `, ${due} due for revision` : ""}`}
            data-complete={complete || undefined}
            onKeyDown={(e) => onRowKeyDown(e, idx)}
            onClick={() => onSelect(st.n)}
          >
            <span className="map-k">{String(st.n).padStart(2, "0")}</span>
            <span className="map-name">{st.short}</span>
            <Marks
              solved={solvedCount}
              due={due}
              total={st.problems.length}
              fresh={st.problems.some((p) => s.solved[p.key] && fresh.has(p.key))}
            />
            <span className="map-count tnum">
              {solvedCount}/{st.problems.length}
            </span>
          </button>
        );
      })}
    </section>
  );
}
