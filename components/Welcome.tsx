"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, NotebookPen, RotateCcw } from "lucide-react";
import { ENTRIES_BY_KEY, SHEETS, SHEETS_BY_KEY, UNIQUE_PROBLEMS, getSheet, levelLabel, pad, type Problem } from "@/lib/sheet";
import { NOTE_MAX, REVISIT_DAYS } from "@/lib/store";
import { accountsEnabled } from "@/lib/sync";
import { NotePreview } from "./ProblemTable";
import { SheetShape } from "./SheetShape";

/**
 * The first-run tutorial: what all-AC is, three hands-on sandboxes (tick once, revisit, notes), a map of the
 * views, then the sheet list. The sandboxes keep their own state and never touch saved progress.
 * Shown on a first visit (FirstRunGate) and replayable at /welcome.
 */

const STEPS = ["what it is", "tick once", "revisit", "notes", "getting around", "pick a sheet"] as const;

const PICK_SHEET_EVENT = "all-ac:pick-sheet";
let sheetListWanted = false;

/**
 * Someone tapped a view that needs a sheet first: open the tutorial at its sheet list, whether it's
 * already on screen (the event) or about to mount after a navigation (the flag).
 */
export function askForSheetList() {
  sheetListWanted = true;
  window.dispatchEvent(new CustomEvent(PICK_SHEET_EVENT));
}

/** Problems that sit in more than one sheet; ticking one lights it in each. */
const SHARED_KEYS = [...SHEETS_BY_KEY].filter(([, ids]) => ids.length > 1).map(([k]) => k);

function entriesOf(preferred: string): Problem[] {
  const key = SHEETS_BY_KEY.get(preferred)?.length ? preferred : SHARED_KEYS[0];
  const seen = new Set<string>();
  // one entry per sheet: a sheet can list the same problem twice
  return (ENTRIES_BY_KEY.get(key) ?? []).filter((p) => !seen.has(p.sheetId) && seen.add(p.sheetId));
}

const DEDUPE = entriesOf("leetcode:two-sum");
const REVISIT = (ENTRIES_BY_KEY.get("leetcode:maximum-subarray") ?? [UNIQUE_PROBLEMS[0]])[0];
const NOTED = (ENTRIES_BY_KEY.get("leetcode:longest-substring-without-repeating-characters") ?? [UNIQUE_PROBLEMS[1]])[0];
const PLATFORMS = [...new Set(SHEETS.flatMap((s) => s.platforms))];

/** Days on which each revisit comes due, counted from the solve: 3, 3+7, 3+7+21. */
const DUE_DAYS = REVISIT_DAYS.reduce<number[]>((acc, d) => [...acc, (acc.at(-1) ?? 0) + d], []);

export function Welcome({ onPick }: { onPick: (id: string) => void }) {
  const [step, setStep] = useState(() => {
    const wanted = sheetListWanted;
    sheetListWanted = false;
    return wanted ? STEPS.length - 1 : 0;
  });
  const headRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const last = STEPS.length - 1;

  // After a step change, move focus to the new heading so screen readers announce it.
  useEffect(() => {
    if (!moved.current) return;
    headRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  function go(n: number) {
    moved.current = true;
    setStep(Math.max(0, Math.min(last, n)));
  }

  useEffect(() => {
    const toSheets = () => {
      sheetListWanted = false;
      moved.current = true;
      setStep(last);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (/input|textarea|select/i.test(t.tagName) || t.isContentEditable)) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        moved.current = true;
        setStep((cur) => Math.min(last, cur + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        moved.current = true;
        setStep((cur) => Math.max(0, cur - 1));
      }
    };
    window.addEventListener(PICK_SHEET_EVENT, toSheets);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(PICK_SHEET_EVENT, toSheets);
      window.removeEventListener("keydown", onKey);
    };
  }, [last]);

  const head = (title: string) => (
    <h1 ref={headRef} tabIndex={-1} className="wel-title">
      {title}
    </h1>
  );

  return (
    <section className="page wel" aria-label="Getting started with all-AC">
      <nav className="wel-bar" aria-label="Tutorial steps">
        <ol className="wel-steps">
          {STEPS.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                className="wel-step"
                data-on={i <= step || undefined}
                aria-current={i === step ? "step" : undefined}
                aria-label={`Step ${i + 1} of ${STEPS.length}: ${label}`}
                onClick={() => go(i)}
              >
                <span className="dot" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
        <span className="label tnum wel-count" aria-hidden>
          {pad(step + 1, 2)}/{pad(STEPS.length, 2)}
          <span className="wel-count-name"> · {STEPS[step]}</span>
        </span>
        {step < last && (
          <button type="button" className="wel-skip" onClick={() => go(last)}>
            skip to sheets
          </button>
        )}
      </nav>

      <div className="wel-body" key={step}>
        {step === 0 && (
          <>
            {head("every problem you've solved, in one place")}
            <p className="wel-lede">
              Track the DSA problems you solve across sheets and platforms. Tick a problem once and see where you
              stand in every sheet.
            </p>
            <p className="wel-aside">
              AC is the judge&apos;s verdict for an accepted solution.
            </p>
            <figure className="wel-shapes">
              <ul>
                {SHEETS.map((sh) => (
                  <li key={sh.id}>
                    <SheetShape sheet={sh} />
                    <span className="wel-shape-name">{sh.short}</span>
                    <span className="faint tnum">{sh.total}</span>
                  </li>
                ))}
              </ul>
              <figcaption className="faint">
                Each sheet as the map draws it: a row per step, a dot per problem. Problems link to{" "}
                {PLATFORMS.slice(0, -1).join(", ")} and {PLATFORMS.at(-1)}.
              </figcaption>
            </figure>
          </>
        )}

        {step === 1 && <TickOnce head={head} />}
        {step === 2 && <Revisit head={head} />}
        {step === 3 && <Notes head={head} />}

        {step === 4 && (
          <>
            {head("five views and a search box")}
            <p className="wel-lede">
              Everything sits in the top bar<span className="wel-phone">; on a phone the views move to the bottom</span>.
            </p>
            <dl className="wel-tour">
              <div>
                <dt>map</dt>
                <dd>Your sheet as dots, a row per step. Open a row to tick its problems.</dd>
              </div>
              <div>
                <dt>problems</dt>
                <dd>The whole sheet as a list. Filter by level, status, name, topic, note or number.</dd>
              </div>
              <div>
                <dt>companies</dt>
                <dd>What each company asks, most asked first. A tick there counts in your sheets too.</dd>
              </div>
              <div>
                <dt>revise</dt>
                <dd>Revisits due today and coming up. The tab shows a count when any are due.</dd>
              </div>
              <div>
                <dt>log</dt>
                <dd>What you did, by day. Export a backup or import one.</dd>
              </div>
              <div>
                <dt>
                  <kbd>/</kbd> search
                </dt>
                <dd>
                  Find a problem by name or number, or paste a problem link to log a solve from outside your
                  sheets.
                </dd>
              </div>
              <div>
                <dt>sheet</dt>
                <dd>Switch sheets any time. Your solves carry over.</dd>
              </div>
            </dl>
            <p className="wel-aside">
              Progress is saved in this browser.
              {accountsEnabled && " Sign in from the top bar to keep it in sync across devices."}
            </p>
          </>
        )}

        {step === last && (
          <>
            {head("which sheet are you working through?")}
            <p className="wel-lede">
              You can switch later from the sheet menu, and replay this tutorial from the link in the footer.
            </p>
            <SheetChoice onPick={onPick} />
          </>
        )}
      </div>

      {step > 0 || step < last ? (
        <div className="wel-nav">
          {step > 0 && (
            <button type="button" className="btn" onClick={() => go(step - 1)}>
              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden /> back
            </button>
          )}
          {step < last && (
            <button type="button" className="btn wel-next" onClick={() => go(step + 1)}>
              {step === last - 1 ? "pick a sheet" : "next"}
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden />
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}

type Head = (title: string) => React.ReactNode;

/** Sandbox: one tick on a problem that two sheets share lights its dot in both. */
function TickOnce({ head }: { head: Head }) {
  const [done, setDone] = useState(false);
  const p = DEDUPE[0];
  const names = DEDUPE.map((e) => getSheet(e.sheetId).name);

  return (
    <>
      {head("tick once. it counts in every sheet.")}
      <p className="wel-lede">
        {p.name} is in {names.join(" and ")}. Tick it below.
      </p>
      <div className="wel-sandbox">
        <div className="wel-row" data-done={done || undefined}>
          <button
            type="button"
            className="tick"
            aria-pressed={done}
            aria-label={done ? `Untick ${p.name}` : `Tick ${p.name} as solved`}
            onClick={() => setDone((d) => !d)}
          >
            {done && <Check size={12} strokeWidth={2.5} aria-hidden />}
          </button>
          <span className="wel-row-name">{p.name}</span>
          <span className="faint">
            {p.platform} · {levelLabel(p)}
          </span>
          {!done && <span className="wel-hint amber">tick it</span>}
        </div>
        <div className="wel-maps" aria-label="The problem's row in each sheet's map">
          {DEDUPE.map((e) => {
            const sh = getSheet(e.sheetId);
            const st = sh.steps[e.step - 1];
            const lit = done ? st.problems.filter((q) => q.key === e.key).length : 0;
            return (
              <div key={sh.id} className="wel-map-row">
                <span className="wel-map-sheet">{sh.short}</span>
                <span className="wel-map-step">
                  <span className="faint tnum">{pad(st.n, 2)}</span> {st.short}
                </span>
                <span className="map-dots" aria-hidden>
                  {st.problems.map((q) => (
                    <span
                      key={q.n}
                      className="dot"
                      data-s={done && q.key === e.key ? "solved" : undefined}
                      data-new={done && q.key === e.key ? true : undefined}
                    />
                  ))}
                </span>
                <span className="map-count tnum">
                  {lit}/{st.problems.length}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="wel-aside" role="status">
        {done
          ? `Lit in ${DEDUPE.length === 2 ? "both" : `all ${DEDUPE.length}`}. ${SHARED_KEYS.length} problems are in more than one sheet, and each takes one tick.`
          : "Watch the two map rows."}
      </p>
    </>
  );
}

/** Sandbox: queue a revisit on a solved problem and see when it comes back. */
function Revisit({ head }: { head: Head }) {
  const [queued, setQueued] = useState(false);
  const p = REVISIT;
  const span = DUE_DAYS.at(-1)!;

  return (
    <>
      {head("come back to the ones that didn't stick")}
      <p className="wel-lede">
        On a solved problem, press revisit. It comes back after {REVISIT_DAYS.join(", then ")} days, and the revise
        tab counts what&apos;s due.
      </p>
      <div className="wel-sandbox">
        <div className="wel-row" data-done>
          <span className="tick" aria-hidden data-static>
            <Check size={12} strokeWidth={2.5} />
          </span>
          <span className="wel-row-name">{p.name}</span>
          <span className="faint">solved today</span>
          {queued ? (
            <button
              type="button"
              className="chip chip-quiet wel-chip"
              onClick={() => setQueued(false)}
              aria-label={`Revisit 1/${REVISIT_DAYS.length} due in ${REVISIT_DAYS[0]} days. Click to cancel.`}
            >
              in {REVISIT_DAYS[0]}d <span className="chip-meta">1/{REVISIT_DAYS.length}</span>
            </button>
          ) : (
            <button type="button" className="chip chip-due wel-chip" onClick={() => setQueued(true)}>
              <RotateCcw size={12} strokeWidth={1.75} aria-hidden />
              revisit
            </button>
          )}
        </div>
        <div className="wel-days" aria-hidden>
          <span className="wel-days-track">
            {Array.from({ length: span + 1 }, (_, d) => (
              <span
                key={d}
                className="dot"
                data-s={d === 0 ? "solved" : queued && DUE_DAYS.includes(d) ? "due" : undefined}
                data-new={queued && DUE_DAYS.includes(d) ? true : undefined}
                style={{ "--d": DUE_DAYS.indexOf(d) } as React.CSSProperties}
              />
            ))}
          </span>
          <span className="wel-days-axis faint tnum">
            {[0, ...(queued ? DUE_DAYS : [span])].map((d) => (
              <span key={d} data-due={(queued && d > 0) || undefined} style={{ "--d": d } as React.CSSProperties}>
                {d}
              </span>
            ))}
          </span>
        </div>
      </div>
      <p className="wel-aside" role="status">
        {queued
          ? `Due on days ${DUE_DAYS.slice(0, -1).join(", ")} and ${DUE_DAYS.at(-1)}. Mark it revised each time; after the last, it leaves the queue.`
          : "Each dot is a day, starting today. Press revisit to see when it comes back."}
      </p>
    </>
  );
}

/** Sandbox: write a note on a problem and see it sit under the name. */
function Notes({ head }: { head: Head }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const p = NOTED;
  const note = text.trim();

  return (
    <>
      {head("keep a note with the problem")}
      <p className="wel-lede">
        Press the pen after a problem&apos;s name to write down the approach, the edge case that caught you, or the
        trick to remember. It shows under the name in every sheet, so it&apos;s there when the revisit comes round.
      </p>
      <div className="wel-sandbox">
        <div className="wel-row" data-done>
          <span className="tick" aria-hidden data-static>
            <Check size={12} strokeWidth={2.5} />
          </span>
          <span className="wel-row-name">
            {p.name}
            {(!note || open) && (
              <button
                type="button"
                className="note-btn"
                aria-expanded={open}
                aria-label={`${note ? "Close the" : "Add a"} note on ${p.name}`}
                title={note ? "Close note" : "Add a note"}
                onClick={() => setOpen((o) => !o)}
              >
                <NotebookPen size={12} strokeWidth={1.75} aria-hidden />
              </button>
            )}
            {note && !open && <NotePreview text={note} name={p.name} onClick={() => setOpen(true)} />}
          </span>
          {!open && !note && <span className="wel-hint amber">add a note</span>}
        </div>
        {open ? (
          <div className="wel-note">
            <textarea
              className="note-text"
              value={text}
              maxLength={NOTE_MAX}
              rows={3}
              autoFocus
              placeholder="sliding window: move the left edge past the repeat"
              aria-label={`Note on ${p.name}`}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpen(false);
                }
              }}
            />
            <div className="note-foot">
              <span className="note-hint faint">
                saved as you type<span className="hint-kbd"> · esc to close</span>
              </span>
              <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>
                done
              </button>
            </div>
          </div>
        ) : null}
      </div>
      <p className="wel-aside" role="status">
        {note && !open
          ? "Kept under the name. On the problems page, the “noted” filter lists every problem with a note, and the filter box searches what you wrote."
          : "Notes stay when you untick a problem or reset a sheet, and go into backups with the rest of your progress."}
      </p>
    </>
  );
}

/** The sheet list that ends the tutorial: each sheet's shape, what it is, and its size. */
export function SheetChoice({ onPick }: { onPick: (id: string) => void }) {
  return (
    <ul className="first-list">
      {SHEETS.map((sh) => (
        <li key={sh.id}>
          <button type="button" className="first-row" onClick={() => onPick(sh.id)}>
            <SheetShape sheet={sh} />
            <span className="first-text">
              <span className="first-name">{sh.short}</span>
              <span className="first-about">{sh.about}</span>
              <span className="first-meta tnum">
                {sh.total} problems · {sh.steps.length} {sh.steps.length === 1 ? "step" : "steps"}
                {sh.platforms.length > 0 && <> · {sh.platforms.slice(0, 3).join(", ")}</>}
              </span>
            </span>
            <span className="first-go">
              open
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
