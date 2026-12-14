"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, X } from "lucide-react";
import { SHEETS, type Sheet } from "@/lib/sheet";
import { setActiveSheet, useStore } from "@/lib/store";
import { useActiveSheet } from "@/lib/useSheet";
import { useFirstRun } from "./FirstSheet";

function matches(sh: Sheet, q: string) {
  const hay = `${sh.name} ${sh.short} ${sh.id} ${sh.about} ${sh.platforms.join(" ")}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((t) => hay.includes(t));
}

/** Top-bar sheet switcher: a button that opens a searchable list of sheets with your progress in each. */
export function SheetPicker() {
  const s = useStore();
  const current = useActiveSheet();
  const unpicked = useFirstRun();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const results = useMemo(() => SHEETS.filter((sh) => matches(sh, q)), [q]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const cur = SHEETS.find((sh) => sh.id === current.id);
    if (cur) {
      requestAnimationFrame(() =>
        document.getElementById(`${listId}-${cur.id}`)?.scrollIntoView({ block: "nearest" }),
      );
    }
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open, current.id, listId]);

  function show() {
    setQ("");
    setActive(Math.max(0, SHEETS.findIndex((sh) => sh.id === current.id)));
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }

  function pick(sh: Sheet | undefined) {
    if (!sh) return;
    setActiveSheet(sh.id);
    if (path === "/") router.replace("/", { scroll: false }); // drop the old sheet's ?step
    close();
  }

  const solvedIn = (sh: Sheet) => sh.problems.reduce((n, p) => n + (s.solved[p.key] ? 1 : 0), 0);

  return (
    <div className="picker" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="sheet-chip picker-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            show();
          }
        }}
      >
        {unpicked ? (
          <span className="picker-current">pick a sheet</span>
        ) : (
          <>
            <span className="dim">sheet</span>
            <span className="picker-current">{current.short}</span>
          </>
        )}
        <ChevronDown size={14} strokeWidth={1.75} aria-hidden className="picker-chev" />
      </button>
      {open && (
        <div className="picker-pop" role="dialog" aria-label="Switch sheet">
          <label className="picker-search">
            <span className="sr-only">Search sheets</span>
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
              placeholder="search sheets, e.g. dp or codeforces"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  if (!results.length) return;
                  const next = Math.min(active + 1, results.length - 1);
                  setActive(next);
                  document.getElementById(`${listId}-${results[next].id}`)?.scrollIntoView({ block: "nearest" });
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  if (!results.length) return;
                  const next = Math.max(active - 1, 0);
                  setActive(next);
                  document.getElementById(`${listId}-${results[next].id}`)?.scrollIntoView({ block: "nearest" });
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  pick(results[active]);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  if (q) {
                    setQ("");
                    setActive(0);
                  } else close();
                } else if (e.key === "Tab") {
                  close(false);
                }
              }}
            />
            {q && (
              <button
                type="button"
                className="input-clear"
                aria-label="Clear sheet filter"
                onClick={() => {
                  setQ("");
                  setActive(0);
                  inputRef.current?.focus();
                }}
              >
                <X size={13} strokeWidth={1.75} aria-hidden />
              </button>
            )}
          </label>
          <ul id={listId} role="listbox" aria-label="Sheets" className="picker-list">
            {results.length === 0 && <li className="finder-empty">No sheet matches “{q.trim()}”.</li>}
            {results.map((sh, i) => {
              const isCurrent = !unpicked && sh.id === current.id;
              const solved = solvedIn(sh);
              return (
                <li
                  key={sh.id}
                  id={`${listId}-${sh.id}`}
                  role="option"
                  aria-selected={i === active}
                  data-current={isCurrent || undefined}
                  className="picker-row"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(sh)}
                >
                  <span className="picker-check" aria-hidden>
                    {isCurrent && <Check size={13} strokeWidth={2} />}
                  </span>
                  <span className="picker-text">
                    <span className="picker-name">
                      {sh.short}
                      {isCurrent && <span className="sr-only"> (open now)</span>}
                    </span>
                    <span className="picker-about">{sh.about}</span>
                  </span>
                  <span className="picker-count tnum">
                    <span className={solved ? "amber" : undefined}>{solved}</span>
                    <span className="dim">/{sh.total}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="finder-foot">
            <span>↑↓ choose · enter open · esc close</span>
            <span className="tnum">{SHEETS.length} sheets</span>
          </p>
        </div>
      )}
    </div>
  );
}
