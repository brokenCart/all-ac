"use client";

import { startTransition, useEffect, useId, useRef, useState } from "react";
import { Archive, BookOpen, Check, ChevronDown, ExternalLink, Play, RotateCcw } from "lucide-react";
import { ENTRIES_BY_KEY, articleBackup, articleHref, getSheet, levelLabel, levelTone, type Problem } from "@/lib/sheet";
import { useLinks } from "@/lib/links";
import {
  cancelRevisit,
  daysUntil,
  isDue,
  markForgot,
  markManySolved,
  markRevised,
  REVISIT_DAYS,
  reviseNow,
  startRevisit,
  toggleSolved,
  type State,
} from "@/lib/store";

export interface Group {
  title: string;
  problems: Problem[];
}

/**
 * A long table (A2Z is ~490 rows, ~28 elements each) takes a phone most of a second to build, so the
 * first rows go up at once and the rest follow a batch per frame, at low priority so a tap or a
 * keystroke never waits on them. Enough for a tall phone screen and then some.
 */
const FIRST_ROWS = 40;
const ROWS_PER_BATCH = 120;

const stageText = (stage: number) => `revisit ${stage + 1} of ${REVISIT_DAYS.length}`;

function RevisitCell({ p, s, now }: { p: Problem; s: State; now: number }) {
  const e = s.solved[p.key];
  if (!e) return <span className="faint" aria-label="not solved yet">—</span>;
  if (!e.revisit) {
    return (
      <button
        type="button"
        className="chip chip-offer"
        onClick={() => startRevisit(p.key)}
        aria-label={`Revisit ${p.name} in ${REVISIT_DAYS.join(", ")} days`}
        title={`Revisit in ${REVISIT_DAYS.join(", ")} days`}
      >
        <RotateCcw size={12} strokeWidth={1.75} aria-hidden />
        revisit
      </button>
    );
  }
  const stage = e.revisit.stage;
  if (isDue(e, now)) {
    // Two outcomes: it stuck (go on to the next, longer interval) or it didn't (start again from 3 days).
    return (
      <span className="rev-due" role="group" aria-label={`${stageText(stage)} for ${p.name} is due`}>
        <button
          type="button"
          className="chip chip-due"
          onClick={() => markRevised(p.key)}
          title={
            stage + 1 < REVISIT_DAYS.length
              ? `Remembered it: next revisit in ${REVISIT_DAYS[stage + 1]} days`
              : "Remembered it: this was the last revisit"
          }
        >
          <Check size={12} strokeWidth={2} aria-hidden />
          got it <span className="chip-meta">{stage + 1}/{REVISIT_DAYS.length}</span>
        </button>
        <button
          type="button"
          className="chip chip-again"
          onClick={() => markForgot(p.key)}
          title={`Didn't stick: back in ${REVISIT_DAYS[0]} days`}
        >
          again
        </button>
      </span>
    );
  }
  return <ScheduledRevisit p={p} stage={stage} days={daysUntil(e.revisit.due, now)} />;
}

/** A queued revisit reads as a label; its menu holds "revise now" and "cancel", so a stray click changes nothing. */
function ScheduledRevisit({ p, stage, days }: { p: Problem; stage: number; days: number }) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const actRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (ev: PointerEvent) => {
      if (!wrapRef.current?.contains(ev.target as Node)) setOpen(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    setOpen((o) => {
      if (!o && buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        setOpenUp(window.innerHeight - rect.bottom < 170);
      }
      return !o;
    });
  }

  function onMenuKey(e: React.KeyboardEvent, idx: number) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (idx + (e.key === "ArrowDown" ? 1 : -1) + 2) % 2;
      actRefs.current[next]?.focus();
    }
  }

  const when = `in ${days} ${days === 1 ? "day" : "days"}`;
  return (
    <span className="rev-menu" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="chip chip-quiet"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${stageText(stage)} for ${p.name}, due ${when}. Options`}
        onClick={toggle}
      >
        in {days}d <span className="chip-meta">{stage + 1}/{REVISIT_DAYS.length}</span>
        <ChevronDown size={12} strokeWidth={1.75} aria-hidden className="picker-chev" />
      </button>
      {open && (
        <span
          className="rev-pop"
          id={menuId}
          data-up={openUp || undefined}
          role="group"
          aria-label={`${stageText(stage)}, due ${when}`}
        >
          <span className="rev-pop-head">
            {stageText(stage)} · due {when}
          </span>
          <button
            ref={(el) => {
              actRefs.current[0] = el;
            }}
            type="button"
            className="rev-pop-act"
            autoFocus
            onKeyDown={(e) => onMenuKey(e, 0)}
            onClick={() => {
              reviseNow(p.key);
              setOpen(false);
            }}
          >
            revise now
          </button>
          <button
            ref={(el) => {
              actRefs.current[1] = el;
            }}
            type="button"
            className="rev-pop-act rev-pop-cancel"
            onKeyDown={(e) => onMenuKey(e, 1)}
            onClick={() => {
              cancelRevisit(p.key);
              setOpen(false);
            }}
          >
            cancel this revisit
          </button>
        </span>
      )}
    </span>
  );
}

export function ProblemTable({
  groups,
  s,
  highlight,
  showStep = false,
  emptyText,
}: {
  groups: Group[];
  s: State;
  highlight?: number | null;
  showStep?: boolean;
  emptyText: React.ReactNode;
}) {
  const now = Date.now();
  const count = groups.reduce((n, g) => n + g.problems.length, 0);
  // Shift+click on a second box ticks every unticked problem between it and the last box clicked. The
  // rows are remembered as they were at that click: under "to do" the ticked row has since gone.
  const lastTicked = useRef<{ key: string; order: string[] } | null>(null);
  const linksOf = useLinks([...new Set(groups.flatMap((g) => g.problems.map((p) => p.sheetId)))]);

  // How many rows are built so far; it only grows, so ticking or filtering never shrinks the page.
  const [budget, setBudget] = useState(FIRST_ROWS);
  const behind = budget < count;
  useEffect(() => {
    if (!behind) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => startTransition(() => setBudget((b) => b + ROWS_PER_BATCH)));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [behind, budget]);

  if (count === 0) return <p className="empty">{emptyText}</p>;

  // A highlighted row (a jump from search, #p-<n>) is built straight away so it can be scrolled to.
  let left = budget;
  if (highlight != null) {
    let i = 0;
    for (const g of groups)
      for (const p of g.problems) {
        i++;
        if (p.n === highlight) left = Math.max(left, i);
      }
  }
  const visible = groups.map((g) => {
    const take = Math.min(g.problems.length, left);
    left -= take;
    return take;
  });

  function tick(p: Problem, shift: boolean) {
    const order = groups.flatMap((g) => g.problems.map((q) => q.key));
    const prev = lastTicked.current;
    lastTicked.current = { key: p.key, order };
    if (shift && prev && prev.key !== p.key && !s.solved[p.key]) {
      const from = prev.order.indexOf(prev.key);
      const to = prev.order.indexOf(p.key);
      if (from >= 0 && to >= 0) {
        const [a, b] = from < to ? [from, to] : [to, from];
        markManySolved(prev.order.slice(a, b + 1));
        return;
      }
    }
    toggleSolved(p.key);
  }

  return (
    <table className="ptable">
      <thead>
        <tr>
          <th scope="col" className="c-status">
            <span className="sr-only">solved</span>
          </th>
          <th scope="col" className="c-num">no.</th>
          <th scope="col">problem</th>
          <th scope="col" className="c-diff">level</th>
          <th scope="col" className="c-links">links</th>
          <th scope="col" className="c-rev">revisit</th>
        </tr>
      </thead>
      {groups.map((g, gi) =>
        visible[gi] === 0 ? null : (
          <tbody key={g.title || gi}>
            {g.title && (
              <tr className="group-row">
                <th scope="rowgroup" colSpan={6}>
                  {g.title.toLowerCase()}
                  <span className="group-count">
                    {g.problems.filter((p) => s.solved[p.key]).length}/{g.problems.length}
                  </span>
                </th>
              </tr>
            )}
            {g.problems.slice(0, visible[gi]).map((p) => {
              const done = !!s.solved[p.key];
              const l = linksOf(p);
              return (
                <tr
                  key={`${p.sheetId}:${p.n}`}
                  id={showStep ? `p-${p.sheetId}-${p.n}` : `p-${p.n}`}
                  data-done={done || undefined}
                  data-hl={highlight === p.n || undefined}
                >
                  <td className="c-status">
                    <button
                      type="button"
                      className="tick"
                      aria-pressed={done}
                      aria-label={done ? `Mark #${p.n} ${p.name} as not solved` : `Mark #${p.n} ${p.name} as solved`}
                      onMouseDown={(e) => {
                        if (e.shiftKey) e.preventDefault();
                      }}
                      onClick={(e) => tick(p, e.shiftKey)}
                    >
                      {done && <Check size={12} strokeWidth={2.5} aria-hidden />}
                    </button>
                  </td>
                  <td className="c-num">#{p.n}</td>
                  <td className="c-name">
                    <span className="pnum" aria-hidden>
                      #{p.n}{" "}
                    </span>
                    {p.practice ? (
                      <a href={p.practice} target="_blank" rel="noreferrer" className="pname">
                        {p.name}
                      </a>
                    ) : articleHref(l) ? (
                      <a href={articleHref(l)!} target="_blank" rel="noreferrer" className="pname">
                        {p.name}
                      </a>
                    ) : (
                      <span className="pname">{p.name}</span>
                    )}
                    <AlsoIn p={p} />
                    {showStep && (
                      <span className="psub">
                        {getSheet(p.sheetId).short} · step {String(p.step).padStart(2, "0")} · {p.section.toLowerCase()}
                      </span>
                    )}
                  </td>
                  <td className={`c-diff ${levelLabel(p) ? `d-${levelTone(p)}` : "faint"}`}>
                    {levelLabel(p) || (
                      <>
                        <span aria-hidden>—</span>
                        <span className="sr-only">no level</span>
                      </>
                    )}
                  </td>
                  <td className="c-links">
                    <LinkSlot
                      href={p.practice}
                      wide
                      label={`Practice ${p.name} on ${p.platform ?? "the platform"}`}
                      title={`Practice on ${p.platform ?? "the platform"}`}
                    >
                      <ExternalLink size={13} strokeWidth={1.75} aria-hidden />
                      <span aria-hidden>{p.platform ?? "practice"}</span>
                    </LinkSlot>
                    <LinkSlot
                      href={articleHref(l)}
                      label={`${l.articleRelated ? "Related page" : l.articleKind === "practice" ? "Editorial page" : "Article"} for ${p.name}${l.article ? "" : " (Internet Archive copy)"}`}
                      title={
                        l.articleRelated
                          ? "Related page (the original article is gone)"
                          : l.article
                            ? l.articleKind === "practice"
                              ? "Editorial / problem page on takeUforward"
                              : "Article"
                            : "Article, Internet Archive copy (gone from the original site)"
                      }
                      text={l.articleKind === "practice" && !l.articleRelated ? "editorial" : "article"}
                    >
                      <BookOpen size={13} strokeWidth={1.75} aria-hidden />
                    </LinkSlot>
                    <LinkSlot
                      href={articleBackup(l)}
                      label={`Internet Archive copy of the ${l.articleRelated ? "related page" : "article"} for ${p.name}`}
                      title="Internet Archive copy of the article"
                      text="archive"
                    >
                      <Archive size={13} strokeWidth={1.75} aria-hidden />
                    </LinkSlot>
                    <LinkSlot href={l.video} label={`Video for ${p.name}`} title="Video" text="video">
                      <Play size={13} strokeWidth={1.75} aria-hidden />
                    </LinkSlot>
                  </td>
                  <td className="c-rev">
                    <RevisitCell p={p} s={s} now={now} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        ),
      )}
    </table>
  );
}

/** Where else this problem is listed: ticking it here ticks it there too. */
function AlsoIn({ p }: { p: Problem }) {
  const others = (ENTRIES_BY_KEY.get(p.key) ?? []).filter((e) => e !== p);
  const here = others.filter((e) => e.sheetId === p.sheetId).map((e) => `#${e.n}`);
  const sheets = [...new Set(others.filter((e) => e.sheetId !== p.sheetId).map((e) => getSheet(e.sheetId).short))];
  const parts = [...(here.length ? [`same as ${here.join(", ")}`] : []), ...(sheets.length ? [`also in ${sheets.join(", ")}`] : [])];
  return parts.length ? <span className="psub">{parts.join(" · ")}</span> : null;
}

/**
 * One link in the links column. A missing link leaves an empty, hidden slot so the columns still line
 * up, rather than a dimmed icon that does nothing. On touch screens icons carry a short text label.
 */
function LinkSlot({
  href,
  label,
  title,
  wide,
  text,
  children,
}: {
  href: string | null;
  label: string;
  title: string;
  wide?: boolean;
  text?: string;
  children: React.ReactNode;
}) {
  const cls = `ilink${wide ? " ilink-wide" : " ilink-icon"}`;
  if (!href) return <span className={`${cls} ilink-none`} aria-hidden />;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cls} aria-label={label} title={title}>
      {children}
      {text && (
        <span className="ilink-text" aria-hidden>
          {text}
        </span>
      )}
    </a>
  );
}
