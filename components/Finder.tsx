"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Search, X } from "lucide-react";
import { PROBLEMS_BY_KEY, SHEETS, UNIQUE_PROBLEMS, getSheet, levelLabel, levelTone, onSheet, problemHref, type Problem, type Sheet } from "@/lib/sheet";
import { useActiveSheet } from "@/lib/useSheet";
import { findCompanies, type CompanyHit } from "@/lib/companyIndex";
import { parseProblemLink, type ParsedLink } from "@/lib/platforms";
import { addExtra, markSolved, useStore } from "@/lib/store";

type Result =
  | { kind: "problem"; p: Problem }
  | { kind: "extra"; link: ParsedLink }
  | { kind: "company"; hit: CompanyHit };

const MAX_RESULTS = 8;

/** Fired when search opens a problem, so the map can highlight it even without a URL change. */
export const JUMP_EVENT = "all-ac:jump";

/** The query is a pasted problem URL (not a name that happens to parse). */
function linkIn(q: string): ParsedLink | null {
  const query = q.trim();
  const link = parseProblemLink(query);
  return link && /^(https?:\/\/|www\.|(?:[a-z0-9-]+\.)+(com|org|jp|fi)\/)/i.test(query) ? link : null;
}

function search(q: string, sheet: Sheet): Result[] {
  const query = q.trim();
  if (!query) return [];
  const link = linkIn(query);
  if (link) {
    const known = sheet.problems.find((p) => p.key === link.key) ?? PROBLEMS_BY_KEY.get(link.key);
    return known ? [{ kind: "problem", p: known }] : [{ kind: "extra", link }];
  }
  const num = query.match(/^#?(\d{1,3})$/);
  const out: Problem[] = [];
  if (num) {
    const p = sheet.byNumber.get(Number(num[1]));
    if (p) out.push(p);
  }
  const companies = findCompanies(query);
  const room = MAX_RESULTS - companies.length;
  const terms = query.toLowerCase().split(/\s+/);
  // Active sheet first, then problems that only live in other sheets.
  const seen = new Set(out.map((p) => p.key));
  for (const p of [...sheet.problems, ...UNIQUE_PROBLEMS]) {
    if (out.length >= room) break;
    if (seen.has(p.key)) continue;
    const hay = `${p.name} ${p.section} ${p.tags.join(" ")}`.toLowerCase();
    if (terms.every((t) => hay.includes(t))) {
      out.push(p);
      seen.add(p.key);
    }
  }
  const problems = out.map((p): Result => ({ kind: "problem", p }));
  const named = companies.map((hit): Result => ({ kind: "company", hit }));
  // "linked" is more likely the start of "linked list" than of linkedin, so a guess goes last.
  return companies[0]?.exact ? [...named, ...problems] : [...problems, ...named];
}

function scrollIntoList(list: HTMLElement | null, row: HTMLElement | null) {
  if (!list || !row) return;
  const lr = list.getBoundingClientRect();
  const rr = row.getBoundingClientRect();
  if (rr.top < lr.top) list.scrollTop -= lr.top - rr.top;
  else if (rr.bottom > lr.bottom) list.scrollTop += rr.bottom - lr.bottom;
}

export function Finder({ disabled = false }: { disabled?: boolean }) {
  const s = useStore();
  const sheet = useActiveSheet();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [said, setSaid] = useState<{ id: number; text: string } | null>(null);
  const saidSeq = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  const keyNav = useRef(false);
  const listId = useId();
  const results = useMemo(() => search(q, sheet), [q, sheet]);
  const router = useRouter();
  const [mod, setMod] = useState("ctrl");
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⌘");
    const mq = window.matchMedia("(max-width: 1099px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  // A pasted link almost always means "I just solved this": Enter logs it, shift+enter opens it.
  const linkMode = !!linkIn(q);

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

  // Auto-clear the transient confirmation once its fade animation finishes.
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(null), 2800);
    return () => clearTimeout(t);
  }, [said]);

  function announce(text: string) {
    setSaid({ id: ++saidSeq.current, text });
  }

  /**
   * Open the problem's step on the map, scrolled to and highlighted (switching sheet if it lives
   * elsewhere), or the company list that asks it most if it's on no sheet.
   */
  function jump(p: Problem) {
    router.push(problemHref(p), { scroll: false });
    if (onSheet(p)) window.dispatchEvent(new CustomEvent(JUMP_EVENT, { detail: p.n }));
    setOpen(false);
    setQ("");
    setSaid(null);
    inputRef.current?.blur();
  }

  /** Open a company's list, filtered by whatever was typed after its name. */
  function openCompany({ company, rest }: CompanyHit) {
    router.push(`/companies?${new URLSearchParams({ c: company.id, ...(rest && { q: rest }) })}`);
    setOpen(false);
    setQ("");
    setSaid(null);
    inputRef.current?.blur();
  }

  function solve(p: Problem) {
    const was = !!s.solved[p.key];
    markSolved(p.key);
    const name = onSheet(p) ? `#${p.n} ${p.name}` : p.name;
    announce(was ? `${name} was already solved` : `Solved ${name}`);
    if (linkMode) {
      setQ("");
      setOpen(false);
    }
  }

  /**
   * Searching by name: Enter or click opens the problem, ctrl/⌘+enter (or the row's button) marks it
   * solved. A pasted link: Enter or click marks it solved (or logs an off-sheet solve), shift+enter opens.
   */
  function commit(r: Result | undefined, mods: { mark?: boolean; open?: boolean } = {}) {
    if (!r) return;
    if (r.kind === "company") {
      openCompany(r.hit);
    } else if (r.kind === "problem") {
      if (linkMode ? !mods.open : mods.mark) solve(r.p);
      else jump(r.p);
    } else {
      const was = s.extras.some((e) => e.key === r.link.key);
      if (!was) addExtra({ key: r.link.key, url: r.link.url, title: r.link.title, platform: r.link.platform });
      announce(
        was
          ? `${r.link.title} (${r.link.platform}) was already logged`
          : `Logged ${r.link.title} (${r.link.platform}) as an off-sheet solve`,
      );
      setQ("");
      setOpen(false);
    }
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

  const showList = open && q.trim().length > 0;

  return (
    <div className="finder" ref={wrapRef}>
      <label className="finder-box">
        <Search size={14} strokeWidth={1.75} aria-hidden className="finder-icon" />
        <span className="sr-only">Find a problem or company, or log a problem</span>
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
          placeholder={disabled ? "pick a sheet first" : narrow ? "problem or company" : "problem, company or link"}
          disabled={disabled}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            keyNav.current = true;
            if (listRef.current) listRef.current.scrollTop = 0;
            setOpen(true);
            setSaid(null);
          }}
          onFocus={() => {
            if (!open) {
              lastPointer.current = null;
              keyNav.current = false;
            }
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (!results.length) return;
              keyNav.current = true;
              const next = Math.min(active + 1, results.length - 1);
              setActive(next);
              scrollIntoList(listRef.current, document.getElementById(`${listId}-${next}`));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              if (!results.length) return;
              keyNav.current = true;
              const next = Math.max(active - 1, 0);
              setActive(next);
              scrollIntoList(listRef.current, document.getElementById(`${listId}-${next}`));
            } else if (e.key === "Enter") {
              e.preventDefault();
              commit(results[active], { mark: e.metaKey || e.ctrlKey, open: e.shiftKey });
            } else if (e.key === "Escape") {
              if (q) setQ("");
              else inputRef.current?.blur();
              setOpen(false);
            }
          }}
        />
        {q ? (
          <button
            type="button"
            className="input-clear"
            aria-label="Clear search"
            onClick={() => {
              setQ("");
              setActive(0);
              setOpen(false);
              inputRef.current?.focus();
            }}
          >
            <X size={13} strokeWidth={1.75} aria-hidden />
          </button>
        ) : (
          <kbd className="finder-kbd" aria-hidden>
            /
          </kbd>
        )}
      </label>
      {showList && (
        <div className="finder-pop">
          <ul ref={listRef} id={listId} role="listbox" aria-label="Matches" className="finder-list">
            {results.length === 0 && (
              <li className="finder-empty">
                No match for “{q.trim()}”. Search by name, #number or company, or paste a problem link.
              </li>
            )}
            {results.map((r, i) => {
              const id = `${listId}-${i}`;
              if (r.kind === "company") {
                const { company, rest } = r.hit;
                return (
                  <li
                    key={`company:${company.id}`}
                    id={id}
                    role="option"
                    aria-selected={i === active}
                    className="finder-row"
                    onPointerMove={(e) => onRowPointerMove(e, i)}
                    onClick={() => commit(r)}
                  >
                    <span className="finder-num">company</span>
                    <span className="finder-name">
                      {company.name}
                      <span className="finder-sub">
                        <span className="finder-sub-num">company · </span>
                        {rest ? `its problems matching “${rest}”` : `${company.count} problems`}
                      </span>
                    </span>
                    <span className="finder-act">
                      <span className="finder-go" aria-hidden>
                        open <ArrowRight size={13} strokeWidth={1.75} />
                      </span>
                    </span>
                  </li>
                );
              }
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
                    onPointerMove={(e) => onRowPointerMove(e, i)}
                    onClick={() => commit(r)}
                  >
                    <span className="finder-num">{r.link.platform}</span>
                    <span className="finder-name">
                      {r.link.title}
                      <span className="finder-sub">
                        <span className="finder-sub-num">{r.link.platform} · </span>not on any sheet
                      </span>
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
                  onPointerMove={(e) => onRowPointerMove(e, i)}
                  onClick={() => commit(r)}
                >
                  <span className="finder-num">{onSheet(r.p) && `#${r.p.n}`}</span>
                  <span className="finder-name">
                    {r.p.name}
                    <span className="finder-sub">
                      {onSheet(r.p) ? (
                        <>
                          <span className="finder-sub-num">#{r.p.n} · </span>
                          {SHEETS.length > 1 && <>{getSheet(r.p.sheetId).short} · </>}
                          {getSheet(r.p.sheetId).steps[r.p.step - 1].short}
                        </>
                      ) : (
                        "company lists"
                      )}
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
                        title={linkMode ? "Mark solved (enter)" : `Mark solved (${mod}+enter)`}
                        onClick={(e) => {
                          e.stopPropagation();
                          solve(r.p);
                        }}
                      >
                        mark solved
                      </button>
                    )}
                    {!linkMode && (
                      <span className="finder-go" aria-hidden>
                        open <ArrowRight size={13} strokeWidth={1.75} />
                      </span>
                    )}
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
                  : results[active]?.kind === "company"
                    ? "enter open"
                    : linkMode
                      ? "enter mark solved · shift+enter open"
                      : `enter open · ${mod}+enter mark solved`}
              </span>
              <span>↑↓ move · esc close</span>
            </div>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {said?.text ?? ""}
      </p>
      {said && !showList && (
        <p className="finder-said" key={said.id}>
          <span className="dot" data-s="solved" data-new aria-hidden />
          {said.text}
        </p>
      )}
    </div>
  );
}
