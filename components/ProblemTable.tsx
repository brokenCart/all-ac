"use client";

import { memo, startTransition, useCallback, useEffect, useId, useRef, useState } from "react";
import { Archive, BookOpen, Check, ChevronDown, ExternalLink, NotebookPen, Play, RotateCcw, X } from "lucide-react";
import { ENTRIES_BY_KEY, articleHref, getSheet, levelLabel, levelTone, onSheet, type Links, type Problem } from "@/lib/sheet";
import { useLinks, type LinkKinds } from "@/lib/links";
import {
  cancelRevisit,
  daysUntil,
  isDue,
  markForgot,
  markManySolved,
  markManyUnsolved,
  markRevised,
  NOTE_MAX,
  noteOf,
  REVISIT_DAYS,
  reviseNow,
  setNote,
  startRevisit,
  toggleSolved,
  type Entry,
  type State,
} from "@/lib/store";
import { Padded } from "./Padded";
import { useReturnFocus } from "./ResetProgress";

export interface Group {
  title: string;
  problems: Problem[];
  /** All of the group's problems, for its solved count, when `problems` is one page of them. */
  all?: Problem[];
}

/**
 * A long table (A2Z is ~490 rows, ~28 elements each) takes a phone most of a second to build, so the
 * first rows go up at once and the rest follow a batch per frame, at low priority so a tap or a
 * keystroke never waits on them. Enough for a tall phone screen and then some.
 */
const FIRST_ROWS = 50; // a whole page of a paged list (Pager)
const ROWS_PER_BATCH = 120;

/** A table taking a selection tells the others to drop theirs, so only one selection bar shows. */
const PICK_EVENT = "ptable:pick";

const rowId = (p: Problem) => (onSheet(p) ? `${p.sheetId}:${p.n}` : p.key);
/** "#12", or nothing for a problem with no number (one that is on no sheet, on the revise page). */
const numberOf = (p: Problem) => (p.n ? `#${p.n}` : "");
/** How a row's controls name its problem. */
const spoken = (p: Problem) => `${numberOf(p)} ${p.name}`.trim();

function editable(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (/input|textarea|select/i.test(el.tagName) || el.isContentEditable);
}

const stageText = (stage: number) => `revisit ${stage + 1} of ${REVISIT_DAYS.length}`;

function RevisitCell({ p, e, due, days }: { p: Problem; e: Entry | undefined; due: boolean; days: number }) {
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
  if (due) {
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
  return <ScheduledRevisit p={p} stage={stage} days={days} />;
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
  askedBy,
  tags = false,
  emptyText,
}: {
  groups: Group[];
  s: State;
  highlight?: number | null;
  showStep?: boolean;
  /** The other companies that ask a problem, for the companies page. */
  askedBy?: (p: Problem) => string | null;
  /** Whether rows name their problem's topics, or the topic to name first: the one the list is filtered by. */
  tags?: boolean | string;
  emptyText: React.ReactNode;
}) {
  const now = Date.now();
  const count = groups.reduce((n, g) => n + g.problems.length, 0);
  // Selecting works as in a file manager: ctrl/⌘+click adds or drops one problem and sets the anchor,
  // shift+click selects the run from the anchor (replacing the selection), ctrl/⌘+shift+click adds that
  // run to it. A plain click only ticks a box: it neither selects nor moves the anchor. Nothing changes
  // until an action on the selection bar. `base` is the selection before the current shift-run, so a
  // second shift+click moves the run's end instead of only growing it.
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const anchor = useRef<string | null>(null);
  const base = useRef<ReadonlySet<string>>(new Set());
  const tableId = useId();
  const barRef = useRef<HTMLDivElement>(null);
  // The row whose note is open for editing; one at a time per table.
  const [noting, setNoting] = useState<string | null>(null);
  const { of: linksOf, kinds } = useLinks([...new Set(groups.flatMap((g) => g.problems.map((p) => p.sheetId)))]);

  // Rows skip a redraw while their own props hold, so they get one click handler that never changes
  // and calls the current render's onBox.
  const latestBox = useRef<(p: Problem, e: React.MouseEvent) => void>(() => {});
  const box = useCallback((p: Problem, e: React.MouseEvent) => latestBox.current(p, e), []);
  useEffect(() => {
    latestBox.current = onBox;
  });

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

  useEffect(() => {
    const onPick = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== tableId) clearPicked();
    };
    window.addEventListener(PICK_EVENT, onPick);
    return () => window.removeEventListener(PICK_EVENT, onPick);
  }, [tableId]);

  useEffect(() => {
    if (!picked.size) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !editable(e.target)) clearPicked();
    };
    // As in a file manager, a plain click anywhere else drops the selection (a plain click on a box
    // also ticks it). Shift and ctrl/⌘ clicks change the selection instead, the bar acts on it, and a
    // right click leaves it be.
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey) return;
      if (barRef.current?.contains(e.target as Node)) return;
      clearPicked();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [picked]);

  // Only problems still on the table count: a filter that hides a picked row drops it from the action.
  const rows = groups.flatMap((g) => g.problems);
  const live = rows.length && picked.size ? [...new Set(rows.map((p) => p.key))].filter((k) => picked.has(k)) : [];
  const toSolve = live.filter((k) => !s.solved[k]).length;
  const toUnsolve = live.length - toSolve;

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

  function clearPicked() {
    setPicked(new Set());
    anchor.current = null;
    base.current = new Set();
  }

  /** A plain click ticks the box; with shift or ctrl/⌘ it selects rows for the selection bar instead. */
  function onBox(p: Problem, e: React.MouseEvent) {
    if (!e.shiftKey && !e.metaKey && !e.ctrlKey) {
      toggleSolved(p.key);
      return;
    }
    window.getSelection()?.removeAllRanges(); // drop any text or cell highlight the browser started
    const id = rowId(p);
    const add = e.metaKey || e.ctrlKey;
    const from = anchor.current ? rows.findIndex((q) => rowId(q) === anchor.current) : -1;
    let next: Set<string>;
    if (e.shiftKey && from >= 0) {
      const to = rows.findIndex((q) => rowId(q) === id);
      const [a, b] = from < to ? [from, to] : [to, from];
      next = new Set(add ? base.current : []);
      for (const q of rows.slice(a, b + 1)) next.add(q.key);
    } else if (e.shiftKey) {
      // no anchor yet: shift+click selects just this one and starts the run here
      next = new Set([p.key]);
      anchor.current = id;
      base.current = new Set();
    } else {
      next = new Set(picked);
      if (next.has(p.key)) next.delete(p.key);
      else next.add(p.key);
      anchor.current = id;
      base.current = next;
    }
    if (!next.size) anchor.current = null;
    setPicked(next);
    if (next.size) window.dispatchEvent(new CustomEvent(PICK_EVENT, { detail: tableId }));
  }

  function act(fn: (keys: string[]) => number) {
    fn(live);
    clearPicked();
  }

  return (
    <>
      <table className="ptable" data-bare={kinds.none || undefined}>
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
                      {(g.all ?? g.problems).filter((p) => s.solved[p.key]).length}/{(g.all ?? g.problems).length}
                    </span>
                  </th>
                </tr>
              )}
              {g.problems.slice(0, visible[gi]).map((p) => {
                const e = s.solved[p.key];
                return (
                  <Row
                    key={rowId(p)}
                    p={p}
                    e={e}
                    due={isDue(e, now)}
                    days={e?.revisit ? daysUntil(e.revisit.due, now) : 0}
                    note={noteOf(s, p.key)}
                    links={linksOf(p)}
                    kinds={kinds}
                    askedBy={askedBy?.(p) ?? null}
                    tags={tags}
                    picked={picked.has(p.key)}
                    highlighted={highlight === p.n}
                    noteOpen={noting === rowId(p)}
                    showStep={showStep}
                    tableId={tableId}
                    onBox={box}
                    onNote={setNoting}
                  />
                );
              })}
            </tbody>
          ),
        )}
      </table>
      {live.length > 0 && (
        <div ref={barRef} className="select-bar" role="region" aria-label="Selected problems">
          <span className="select-count">
            <Padded n={live.length} width={2} /> selected
          </span>
          <button type="button" className="toast-act" disabled={!toSolve} onClick={() => act(markManySolved)}>
            <Check size={13} strokeWidth={2} aria-hidden /> mark {toSolve} solved
          </button>
          <button type="button" className="toast-act select-untick" disabled={!toUnsolve} onClick={() => act(markManyUnsolved)}>
            untick {toUnsolve}
          </button>
          <button type="button" className="icon-btn" aria-label="Clear selection" title="Clear selection (esc)" onClick={clearPicked}>
            <X size={13} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}

/**
 * One problem's row, and its note editor while that's open. Memoised: lists run past 2,000 rows, and a
 * tick should redraw its own row rather than all of them. So its props are plain values (`due` and
 * `days`, not the time now), or objects and handlers that stay the same between renders.
 */
const Row = memo(function Row({
  p,
  e: entry,
  due,
  days,
  note,
  links: l,
  kinds,
  askedBy,
  tags,
  picked,
  highlighted,
  noteOpen,
  showStep,
  tableId,
  onBox,
  onNote,
}: {
  p: Problem;
  e: Entry | undefined;
  due: boolean;
  /** Days until the queued revisit, if there is one. */
  days: number;
  note: string;
  links: Links;
  /** The link columns this table has; a kind none of its sheets offer gets no slot. */
  kinds: LinkKinds;
  askedBy: string | null;
  tags: boolean | string;
  picked: boolean;
  highlighted: boolean;
  noteOpen: boolean;
  showStep: boolean;
  tableId: string;
  onBox: (p: Problem, e: React.MouseEvent) => void;
  /** Opens the note editor on a row (by rowId), or closes it. */
  onNote: (row: string | null) => void;
}) {
  const done = !!entry;
  const editorId = `${tableId}-note-${rowId(p)}`;
  const toggleNote = () => onNote(noteOpen ? null : rowId(p));
  return (
    <>
      <tr
        id={showStep ? `p-${rowId(p)}` : `p-${p.n}`}
        data-done={done || undefined}
        data-hl={highlighted || undefined}
        data-picked={picked || undefined}
        data-noting={noteOpen || undefined}
        onMouseDown={(e) => {
          // stop the browser's own selection: shift+click selects text between rows, and
          // ctrl+click selects table cells in Firefox. Ctrl/⌘ on a link still opens a tab.
          if (!(e.shiftKey || e.metaKey || e.ctrlKey)) return;
          if (!e.shiftKey && (e.target as HTMLElement).closest("a")) return;
          e.preventDefault();
        }}
        onClick={(e) => {
          // a modified click anywhere on the row picks it, except on its links and buttons
          if (!(e.shiftKey || e.metaKey || e.ctrlKey)) return;
          if ((e.target as HTMLElement).closest("a, button")) return;
          onBox(p, e);
        }}
      >
        <td className="c-status">
          <button
            type="button"
            className="tick"
            aria-pressed={done}
            aria-label={`${done ? `Mark ${spoken(p)} as not solved` : `Mark ${spoken(p)} as solved`}${picked ? " (selected)" : ""}`}
            title={picked ? "Selected. Shift or ctrl+click to change the selection" : undefined}
            onClick={(e) => onBox(p, e)}
          >
            {done && <Check size={12} strokeWidth={2.5} aria-hidden />}
          </button>
        </td>
        <td className="c-num">{numberOf(p)}</td>
        <td className="c-name">
          <span className="pnum" aria-hidden>
            {numberOf(p)}{" "}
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
          {(!note || noteOpen) && (
            <button
              type="button"
              className="note-btn"
              aria-expanded={noteOpen}
              aria-controls={noteOpen ? editorId : undefined}
              aria-label={`${note ? "Close the" : "Add a"} note on ${p.name}`}
              title={note ? "Close note" : "Add a note"}
              onClick={toggleNote}
            >
              <NotebookPen size={12} strokeWidth={1.75} aria-hidden />
            </button>
          )}
          {showStep && (
            <span className="psub">
              {onSheet(p)
                ? `${getSheet(p.sheetId).short} · step ${String(p.step).padStart(2, "0")} · ${p.section.toLowerCase()}`
                : "company lists"}
            </span>
          )}
          {tags && <Tags of={p} first={tags} />}
          <AlsoIn p={p} askedBy={askedBy} />
          {note && !noteOpen && (
            <NotePreview text={note} name={p.name} onClick={toggleNote} />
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
          {kinds.article && (
            <LinkSlot
              href={l.article}
              label={`${l.articleRelated ? "Related page" : l.articleKind === "practice" ? "Editorial page" : "Article"} for ${p.name}`}
              title={
                l.articleRelated
                  ? "Related page (the original article is gone)"
                  : l.articleKind === "practice"
                    ? "Editorial / problem page on takeUforward"
                    : "Article"
              }
              text={l.articleKind === "practice" && !l.articleRelated ? "editorial" : "article"}
            >
              <BookOpen size={13} strokeWidth={1.75} aria-hidden />
            </LinkSlot>
          )}
          {kinds.archive && (
            <LinkSlot
              href={l.articleArchive}
              label={`Internet Archive copy of the article for ${p.name}`}
              title={l.article ? "Internet Archive copy of the article" : "Internet Archive copy of the article (gone from the original site)"}
              text="archive"
            >
              <Archive size={13} strokeWidth={1.75} aria-hidden />
            </LinkSlot>
          )}
          {kinds.video && (
            <LinkSlot href={l.video} label={`Video for ${p.name}`} title="Video" text="video">
              <Play size={13} strokeWidth={1.75} aria-hidden />
            </LinkSlot>
          )}
        </td>
        <td className="c-rev">
          <RevisitCell p={p} e={entry} due={due} days={days} />
        </td>
      </tr>
      {noteOpen && (
        <tr className="note-row">
          <td colSpan={6}>
            <NoteEditor id={editorId} p={p} initial={note} onClose={() => onNote(null)} />
          </td>
        </tr>
      )}
    </>
  );
});

/** A note in one line under the problem's name; the whole line opens it. */
export function NotePreview({ text, name, onClick }: { text: string; name: string; onClick: () => void }) {
  return (
    <button type="button" className="pnote" title="Edit note" aria-label={`Edit note on ${name}: ${text}`} onClick={onClick}>
      <NotebookPen size={12} strokeWidth={1.75} aria-hidden />
      <span className="pnote-text">{text}</span>
    </button>
  );
}

/**
 * A problem's note, edited in place under its row. It saves as you type (after a pause) and when it
 * closes; clearing it and closing deletes the note, which the page offers to undo.
 */
function NoteEditor({ id, p, initial, onClose }: { id: string; p: Problem; initial: string; onClose: () => void }) {
  const [text, setText] = useState(initial);
  const latest = useRef(initial);
  const saved = useRef(initial);
  const close = useReturnFocus(onClose);
  const boxRef = useRef<HTMLTextAreaElement>(null);

  // Open with the caret after what's already written.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  }, []);

  // Save a pause after typing stops. An empty box waits for the close, so clearing it to retype
  // doesn't delete the note on the way.
  useEffect(() => {
    if (text === saved.current || !text.trim()) return;
    const t = setTimeout(() => {
      setNote(p.key, text);
      saved.current = text;
    }, 500);
    return () => clearTimeout(t);
  }, [text, p.key]);

  // Whatever is in the box when it closes (or the page changes) is what's kept.
  useEffect(
    () => () => {
      if (latest.current !== saved.current) setNote(p.key, latest.current);
    },
    [p.key],
  );

  const near = text.length > NOTE_MAX * 0.8;
  return (
    <div className="note-edit" id={id} role="group" aria-label={`Note on ${p.name}`}>
      <textarea
        ref={boxRef}
        className="note-text"
        value={text}
        maxLength={NOTE_MAX}
        rows={3}
        placeholder="approach, edge cases, what tripped you up…"
        aria-label={`Note on ${p.name}`}
        onChange={(e) => {
          latest.current = e.target.value;
          setText(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
            e.preventDefault();
            close();
          }
        }}
      />
      <div className="note-foot">
        <span className="note-hint faint">
          saved as you type<span className="hint-kbd"> · esc to close</span>
          {near && (
            <span className="tnum">
              {" "}
              · {text.length}/{NOTE_MAX}
            </span>
          )}
        </span>
        {initial && (
          <button
            type="button"
            className="btn btn-quiet note-del"
            onClick={() => {
              latest.current = "";
              close();
            }}
          >
            delete
          </button>
        )}
        <button type="button" className="btn btn-quiet" onClick={close}>
          done
        </button>
      </div>
    </div>
  );
}

/** How many topics a row names before counting the rest. */
const TAGS_NAMED = 3;

/** A problem's topics, in one line under its name. */
function Tags({ of: p, first }: { of: Problem; first: boolean | string }) {
  if (!p.tags.length) return null;
  const tags = [...p.tags].sort((a, b) => Number(b === first) - Number(a === first));
  const rest = tags.slice(TAGS_NAMED);
  return (
    <span className="psub ptags" title={rest.length ? tags.join(", ").toLowerCase() : undefined}>
      {tags.slice(0, TAGS_NAMED).map((t, i) => (
        <span key={t}>
          {i > 0 && " · "}
          <span data-on={t === first || undefined}>{t.toLowerCase()}</span>
        </span>
      ))}
      {rest.length > 0 && ` +${rest.length}`}
    </span>
  );
}

/** Where else this problem is listed: ticking it here ticks it there too. */
function AlsoIn({ p, askedBy }: { p: Problem; askedBy?: string | null }) {
  const others = (ENTRIES_BY_KEY.get(p.key) ?? []).filter((e) => e !== p);
  const here = others.filter((e) => e.sheetId === p.sheetId).map((e) => `#${e.n}`);
  const sheets = [...new Set(others.filter((e) => e.sheetId !== p.sheetId).map((e) => getSheet(e.sheetId).short))];
  const parts = [...(askedBy ? [askedBy] : []), ...(here.length ? [`same as ${here.join(", ")}`] : []), ...(sheets.length ? [`${askedBy ? "" : "also "}in ${sheets.join(", ")}`] : [])];
  return parts.length ? <span className="psub">{parts.join(" · ")}</span> : null;
}

/**
 * One link in the links column. A link other rows have leaves a dash, so the columns still line up, rather than a dimmed icon that does nothing. On touch screens icons carry a short text label.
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
  if (!href)
    return (
      <span className={`${cls} ilink-none`} aria-hidden>
        —
      </span>
    );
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
