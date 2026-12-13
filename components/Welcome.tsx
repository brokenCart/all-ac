"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import { ENTRIES_BY_KEY, SHEETS, SHEETS_BY_KEY, UNIQUE_PROBLEMS, getSheet, levelLabel, pad, type Problem } from "@/lib/sheet";
import { REVISIT_DAYS } from "@/lib/store";
import { accountsEnabled } from "@/lib/sync";
import { SheetShape } from "./SheetShape";

/**
 * The first-run tutorial: what all-AC is, two hands-on sandboxes (tick once, revisit), a map of the
 * views, then the sheet list. The sandboxes keep their own state and never touch saved progress.
 * Shown on a first visit (FirstRunGate) and replayable at /welcome.
 */

const STEPS = ["what it is", "tick once", "revisit", "getting around", "pick a sheet"] as const;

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
const PLATFORMS = [...new Set(SHEETS.flatMap((s) => s.platforms))];

/** Days on which each revisit comes due, counted from the solve: 3, 3+7, 3+7+21. */
const DUE_DAYS = REVISIT_DAYS.reduce<number[]>((acc, d) => [...acc, (acc.at(-1) ?? 0) + d], []);

export function Welcome({ onPick }: { onPick: (id: string) => void }) {
  const [step, setStep] = useState(0);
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
              all-AC tracks the DSA problems you solve across curated sheets and the platforms they live on. Solve a
              problem, tick it here, and see where you stand in every sheet at once.
            </p>
            <p className="wel-aside">
              AC is the judge&apos;s verdict for an accepted solution. The goal is all of them.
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
                The {SHEETS.length} sheets, drawn the way the map draws them: one row per step, one dot per problem.
                Problems come from {PLATFORMS.join(", ")}.
              </figcaption>
            </figure>
          </>
        )}

        {step === 1 && <TickOnce head={head} />}
        {step === 2 && <Revisit head={head} />}

        {step === 3 && (
          <>
            {head("four views and a search box")}
            <p className="wel-lede">
              Everything sits in the top bar<span className="wel-phone">; on a phone the views move to the bottom</span>.
            </p>
            <dl className="wel-tour">
              <div>
                <dt>map</dt>
                <dd>Your sheet as dots, one row per step. Click a row to open its problems and tick them.</dd>
              </div>
              <div>
                <dt>problems</dt>
                <dd>The whole sheet as one list. Filter by level, status, name, topic or number.</dd>
              </div>
              <div>
                <dt>revise</dt>
                <dd>Revisits due today and coming up. The tab shows a count when something is due.</dd>
              </div>
              <div>
                <dt>log</dt>
                <dd>What you did, day by day. Export your progress as a backup, or import one.</dd>
              </div>
              <div>
                <dt>
                  <kbd>/</kbd> search
                </dt>
                <dd>
                  Find any problem by name or number. Paste a problem link to log a solve that isn&apos;t on any
                  sheet.
                </dd>
              </div>
              <div>
                <dt>sheet</dt>
                <dd>Switch sheets any time. Solves carry over to every sheet that has the problem.</dd>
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
            <p className="wel-lede">You can switch any time from the sheet menu. A problem in two sheets counts in both.</p>
            <SheetChoice onPick={onPick} />
          </>
        )}
      </div>

      {step < last && (
        <div className="wel-nav">
          {step > 0 && (
            <button type="button" className="btn" onClick={() => go(step - 1)}>
              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden /> back
            </button>
          )}
          <button type="button" className="btn wel-next" onClick={() => go(step + 1)}>
            {step === last - 1 ? "pick a sheet" : "next"}
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      )}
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
          ? `Lit in ${DEDUPE.length === 2 ? "both" : `all ${DEDUPE.length}`}. ${SHARED_KEYS.length} problems appear in more than one sheet, and each is ticked once.`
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
          ? `Due on day ${DUE_DAYS.join(", ")}. Mark it revised each time; after the ${DUE_DAYS.length === 3 ? "third" : "last"}, it leaves the queue.`
          : "Each dot is a day, starting from today. Queue the revisit to see when it comes back."}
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
