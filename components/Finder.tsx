"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Search } from "lucide-react";
import { PROBLEMS_BY_KEY, SHEETS, UNIQUE_PROBLEMS, getSheet, levelLabel, levelTone, type Problem, type Sheet } from "@/lib/sheet";
import { useActiveSheet } from "@/lib/useSheet";
import { parseProblemLink, type ParsedLink } from "@/lib/platforms";
import { addExtra, markSolved, useStore } from "@/lib/store";

type Result = { kind: "problem"; p: Problem } | { kind: "extra"; link: ParsedLink };

/** Fired when search opens a problem, so the map can highlight it even without a URL change. */
export const JUMP_EVENT = "all-ac:jump";

function search(q: string, sheet: Sheet): Result[] {
  const query = q.trim();
  if (!query) return [];
  const link = parseProblemLink(query);
  if (link && /^(https?:\/\/|www\.|(?:[a-z0-9-]+\.)+(com|org|jp|fi)\/)/i.test(query)) {
    const onSheet = sheet.problems.find((p) => p.key === link.key) ?? PROBLEMS_BY_KEY.get(link.key);
    return onSheet ? [{ kind: "problem", p: onSheet }] : [{ kind: "extra", link }];
  }
  const num = query.match(/^#?(\d{1,3})$/);
  const out: Problem[] = [];
  if (num) {
    const p = sheet.byNumber.get(Number(num[1]));
    if (p) out.push(p);
  }
  const terms = query.toLowerCase().split(/\s+/);
  // Active sheet first, then problems that only live in other sheets.
  const seen = new Set(out.map((p) => p.key));
  for (const p of [...sheet.problems, ...UNIQUE_PROBLEMS]) {
    if (out.length >= 8) break;
    if (seen.has(p.key)) continue;
    const hay = `${p.name} ${p.section} ${p.tags.join(" ")}`.toLowerCase();
    if (terms.every((t) => hay.includes(t))) {
      out.push(p);
      seen.add(p.key);
    }
  }
  return out.map((p) => ({ kind: "problem", p }));
}

export function Finder({ disabled = false }: { disabled?: boolean }) {
  const s = useStore();
  const sheet = useActiveSheet();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [said, setSaid] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const results = useMemo(() => search(q, sheet), [q, sheet]);
  const router = useRouter();
  const [mod, setMod] = useState("ctrl");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⌘");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        !disabled &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key === "/" &&
        !/input|textarea|select/i.test(t.tagName) &&
        !t.isContentEditable
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [disabled]);

  /** Open the problem's step on the map, scrolled to and highlighted (switching sheet if it lives elsewhere). */
  function jump(p: Problem) {
    router.push(`/?sheet=${p.sheetId}&step=${p.step}#p-${p.n}`, { scroll: false });
    window.dispatchEvent(new CustomEvent(JUMP_EVENT, { detail: p.n }));
    setOpen(false);
    setQ("");
    setSaid("");
    inputRef.current?.blur();
  }

  function solve(p: Problem) {
    const was = !!s.solved[p.key];
    markSolved(p.key);
    setSaid(was ? `#${p.n} ${p.name} was already solved` : `Solved #${p.n} ${p.name}`);
  }

  /** Enter or click opens a problem; with ctrl/⌘ (or the row's button) it marks it solved. Links log an off-sheet solve. */
  function commit(r: Result | undefined, markInstead = false) {
    if (!r) return;
    if (r.kind === "problem") {
      if (markInstead) solve(r.p);
      else jump(r.p);
    } else {
      const was = s.extras.some((e) => e.key === r.link.key);
      if (!was) addExtra({ key: r.link.key, url: r.link.url, title: r.link.title, platform: r.link.platform });
      setSaid(
        was
          ? `${r.link.title} (${r.link.platform}) was already logged`
          : `Logged ${r.link.title} (${r.link.platform}) as an off-sheet solve`,
      );
      setQ("");
      setOpen(false);
    }
  }

  const showList = open && q.trim().length > 0;

  return (
    <div className="finder" ref={wrapRef}>
      <label className="finder-box">
        <Search size={14} strokeWidth={1.75} aria-hidden className="finder-icon" />
        <span className="sr-only">Find or log a problem</span>
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
          placeholder={disabled ? "pick a sheet first" : "find or log a problem"}
          disabled={disabled}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
            setSaid("");
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              commit(results[active], e.metaKey || e.ctrlKey);
            } else if (e.key === "Escape") {
              if (q) setQ("");
              else inputRef.current?.blur();
              setOpen(false);
            }
          }}
        />
        <kbd className="finder-kbd" aria-hidden>
          /
        </kbd>
      </label>
      {showList && (
        <div className="finder-pop">
          <ul id={listId} role="listbox" aria-label="Matching problems" className="finder-list">
            {results.length === 0 && (
              <li className="finder-empty">
                No problem matches “{q.trim()}”. Try a sheet number like #117, part of a name, or paste a LeetCode,
                Codeforces, GFG, AtCoder, CodeChef or CSES link.
              </li>
            )}
            {results.map((r, i) => {
              const id = `${listId}-${i}`;
              if (r.kind === "extra") {
                const logged = s.extras.some((e) => e.key === r.link.key);
                return (
                  <li
                    key={r.link.key}
                    id={id}
                    role="option"
                    aria-selected={i === active}
                    className="finder-row"
                    data-done={logged || undefined}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => commit(r)}
                  >
                    <span className="finder-num">{r.link.platform}</span>
                    <span className="finder-name">
                      {r.link.title}
                      <span className="finder-sub">not on any sheet · logs as an off-sheet solve</span>
                    </span>
                    <span className="finder-act">
                      {logged ? (
                        <>
                          <Check size={13} strokeWidth={2} aria-hidden /> logged
                        </>
                      ) : (
                        "log solve"
                      )}
                    </span>
                  </li>
                );
              }
              const done = !!s.solved[r.p.key];
              return (
                <li
                  key={r.p.key}
                  id={id}
                  role="option"
                  aria-selected={i === active}
                  className="finder-row"
                  data-done={done || undefined}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => commit(r)}
                >
                  <span className="finder-num">#{r.p.n}</span>
                  <span className="finder-name">
                    {r.p.name}
                    <span className="finder-sub">
                      {SHEETS.length > 1 && <>{getSheet(r.p.sheetId).short} · </>}
                      {getSheet(r.p.sheetId).steps[r.p.step - 1].short}
                      {levelLabel(r.p) && (
                        <>
                          {" · "}
                          <span className={`d-${levelTone(r.p)}`}>{levelLabel(r.p)}</span>
                        </>
                      )}
                    </span>
                  </span>
                  <span className="finder-act">
                    {done ? (
                      <span className="finder-done">
                        <Check size={13} strokeWidth={2} aria-hidden /> solved
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="finder-solve"
                        tabIndex={-1}
                        title={`Mark solved (${mod}+enter)`}
                        onClick={(e) => {
                          e.stopPropagation();
                          solve(r.p);
                        }}
                      >
                        mark solved
                      </button>
                    )}
                    <span className="finder-go" aria-hidden>
                      open <ArrowRight size={13} strokeWidth={1.75} />
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
          {results.length > 0 && (
            <div className="finder-foot">
              <span>
                {results[active]?.kind === "extra"
                  ? "enter log solve"
                  : `enter open · ${mod}+enter mark solved`}
              </span>
              <span>↑↓ move · esc close</span>
            </div>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
      {said && !showList && <p className="finder-said">{said}</p>}
    </div>
  );
}
