"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, X } from "lucide-react";
import { SHEETS, type Sheet } from "@/lib/sheet";
import { setActiveSheet, useStore } from "@/lib/store";
import { useActiveSheet } from "@/lib/useSheet";

function matches(sh: Sheet, q: string) {
  const hay = `${sh.name} ${sh.short} ${sh.id} ${sh.about} ${sh.platforms.join(" ")}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((t) => hay.includes(t));
}

function scrollIntoList(list: HTMLElement | null, row: HTMLElement | null) {
  if (!list || !row) return;
  const lr = list.getBoundingClientRect();
  const rr = row.getBoundingClientRect();
  if (rr.top < lr.top) list.scrollTop -= lr.top - rr.top;
  else if (rr.bottom > lr.bottom) list.scrollTop += rr.bottom - lr.bottom;
}

/** The sheet switcher, as the sheet pages' title: a button that opens a searchable list of sheets with your progress in each. */
export function SheetPicker() {
  const s = useStore();
  const current = useActiveSheet();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  const keyNav = useRef(false);
  const listId = useId();
  const results = useMemo(() => SHEETS.filter((sh) => matches(sh, q)), [q]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const cur = SHEETS.find((sh) => sh.id === current.id);
    if (cur) {
      requestAnimationFrame(() =>
        scrollIntoList(listRef.current, document.getElementById(`${listId}-${cur.id}`)),
      );
    }
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open, current.id, listId]);

  function show(byKey = false) {
    setQ("");
    setActive(Math.max(0, SHEETS.findIndex((sh) => sh.id === current.id)));
    lastPointer.current = null;
    keyNav.current = byKey;
    setOpen(true);
  }

  function onRowPointerMove(e: React.PointerEvent, i: number) {
    if (e.pointerType !== "mouse") return;
    const prev = lastPointer.current;
    if (prev && prev.x === e.clientX && prev.y === e.clientY) return;
    lastPointer.current = { x: e.clientX, y: e.clientY };
    if (keyNav.current && !prev) return;
    keyNav.current = false;
    setActive(i);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }

  function pick(sh: Sheet | undefined) {
    if (!sh) return;
    setActiveSheet(sh.id);
    // drop what belonged to the old sheet: the map's ?step, the problems page's ?page
    const params = new URLSearchParams(path === "/" ? "" : window.location.search);
    params.delete("page");
    router.replace(params.size ? `${path}?${params}` : path, { scroll: false });
    close();
  }

  const solvedIn = (sh: Sheet) => sh.problems.reduce((n, p) => n + (s.solved[p.key] ? 1 : 0), 0);

  return (
    <div className="picker" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="picker-button picker-title"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(e) => (open ? close() : show(e.detail === 0))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            show(true);
          }
        }}
      >
        <span className="picker-current">{current.short}</span>
        <span className="sr-only">, switch sheet</span>
        <span className="picker-box" aria-hidden>
          <ChevronDown size={14} strokeWidth={1.75} className="picker-chev" />
        </span>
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
                keyNav.current = true;
                if (listRef.current) listRef.current.scrollTop = 0;
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  if (!results.length) return;
                  keyNav.current = true;
                  const next = Math.min(active + 1, results.length - 1);
                  setActive(next);
                  scrollIntoList(listRef.current, document.getElementById(`${listId}-${results[next].id}`));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  if (!results.length) return;
                  keyNav.current = true;
                  const next = Math.max(active - 1, 0);
                  setActive(next);
                  scrollIntoList(listRef.current, document.getElementById(`${listId}-${results[next].id}`));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  pick(results[active]);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  if (q) {
                    setQ("");
                    setActive(0);
                    keyNav.current = true;
                    if (listRef.current) listRef.current.scrollTop = 0;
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
                  keyNav.current = true;
                  if (listRef.current) listRef.current.scrollTop = 0;
                  inputRef.current?.focus();
                }}
              >
                <X size={13} strokeWidth={1.75} aria-hidden />
              </button>
            )}
          </label>
          <ul ref={listRef} id={listId} role="listbox" aria-label="Sheets" className="picker-list">
            {results.length === 0 && <li className="finder-empty">No sheet matches “{q.trim()}”.</li>}
            {results.map((sh, i) => {
              const isCurrent = sh.id === current.id;
              const solved = solvedIn(sh);
              return (
                <li
                  key={sh.id}
                  id={`${listId}-${sh.id}`}
                  role="option"
                  aria-selected={i === active}
                  data-current={isCurrent || undefined}
                  className="picker-row"
                  onPointerMove={(e) => onRowPointerMove(e, i)}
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
