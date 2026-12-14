"use client";

import { useEffect, useRef, useState } from "react";
import { levelLabel, type Sheet } from "@/lib/sheet";
import { isDue, type State } from "@/lib/store";

const FLASH_MS = 750;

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
  // Track only keys solved during this session's recent tick so switching sheets never re-flashes old dots.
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
    <section className="map" aria-label="Every problem in the sheet, one row per step">
      {sheet.steps.map((st, idx) => {
        const solvedCount = st.problems.filter((p) => s.solved[p.key]).length;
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
            aria-label={`Step ${st.n}, ${st.short}: ${solvedCount} of ${st.problems.length} solved`}
            data-complete={complete || undefined}
            onKeyDown={(e) => onRowKeyDown(e, idx)}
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
                const isFresh = !!e && fresh.has(p.key);
                return (
                  <span
                    key={`${p.sheetId}:${p.n}`}
                    className="dot"
                    data-s={state}
                    data-new={isFresh || undefined}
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
