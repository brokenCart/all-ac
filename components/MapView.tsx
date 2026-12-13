"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ArrowUp } from "lucide-react";
import { getSheet } from "@/lib/sheet";
import { isDue, setActiveSheet, useHydrated, useStore } from "@/lib/store";
import { useActiveSheet } from "@/lib/useSheet";
import { DotMap } from "./DotMap";
import { JUMP_EVENT } from "./Finder";
import { ResetConfirm } from "./ResetProgress";
import { ProblemTable } from "./ProblemTable";
import { Standing } from "./Standing";

type Filter = "all" | "todo" | "solved" | "due";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "all" },
  { id: "todo", label: "to do" },
  { id: "solved", label: "solved" },
  { id: "due", label: "revise due" },
];

const NO_PARAMS = new URLSearchParams();

/** Static HTML renders the map with default params; the client swaps in the real URL params. */
export function MapView() {
  return (
    <Suspense fallback={<MapViewInner params={NO_PARAMS} />}>
      <MapViewWithParams />
    </Suspense>
  );
}

function MapViewWithParams() {
  return <MapViewInner params={useSearchParams()} />;
}

function MapViewInner({ params }: { params: Pick<URLSearchParams, "get"> }) {
  const s = useStore();
  const hydrated = useHydrated();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [highlight, setHighlight] = useState<number | null>(null);
  const [resetting, setResetting] = useState(false);
  const [said, setSaid] = useState("");

  // Default to the first step with work left: that's where the user is in the sheet.
  // A ?sheet= link (from search) switches the active sheet.
  const urlSheet = params.get("sheet");
  const validUrlSheet = urlSheet && getSheet(urlSheet).id === urlSheet ? urlSheet : null;
  useEffect(() => {
    if (validUrlSheet) setActiveSheet(validUrlSheet);
  }, [validUrlSheet]);
  const active = useActiveSheet();
  const sheet = validUrlSheet ? getSheet(validUrlSheet) : active;

  const [prevSheetId, setPrevSheetId] = useState(sheet.id);
  if (prevSheetId !== sheet.id) {
    setPrevSheetId(sheet.id);
    setFilter("all");
    setHighlight(null);
    setResetting(false);
    setSaid("");
  }

  const nextStep = sheet.steps.find((st) => st.problems.some((p) => !s.solved[p.key]))?.n ?? 1;
  const fromUrl = Number(params.get("step"));
  const selected = fromUrl >= 1 && fromUrl <= sheet.steps.length ? fromUrl : nextStep;
  const step = sheet.steps[selected - 1];

  // #p-<n> in the URL (or a jump from search) highlights that problem and scrolls to it once it renders.
  useEffect(() => {
    const go = (n: number) => {
      setFilter("all");
      setHighlight(n);
      let tries = 0;
      const tick = () => {
        const el = document.getElementById(`p-${n}`);
        if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
        else if (tries++ < 30) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const m = window.location.hash.match(/^#p-(\d+)$/);
    if (m) go(Number(m[1]));
    const onJump = (e: Event) => go((e as CustomEvent<number>).detail);
    window.addEventListener(JUMP_EVENT, onJump);
    return () => window.removeEventListener(JUMP_EVENT, onJump);
  }, [params]);

  const motion = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

  function select(n: number, problem?: number) {
    setFilter("all");
    setHighlight(problem ?? null);
    router.replace(problem ? `/?step=${n}#p-${problem}` : `/?step=${n}`, { scroll: false });
    if (problem) {
      requestAnimationFrame(() =>
        document.getElementById(`p-${problem}`)?.scrollIntoView({ block: "center", behavior: motion() }),
      );
      return;
    }
    // On a phone the step's table sits below the whole map: bring it up so the tap visibly did something.
    requestAnimationFrame(() => {
      const detail = document.querySelector<HTMLElement>(".detail");
      if (detail && detail.getBoundingClientRect().top > window.innerHeight - 160) {
        detail.scrollIntoView({ block: "start", behavior: motion() });
      }
    });
  }

  function backToMap() {
    document.querySelector<HTMLElement>(".map")?.scrollIntoView({ block: "start", behavior: motion() });
    document.querySelector<HTMLElement>(`.map-row[aria-pressed="true"]`)?.focus({ preventScroll: true });
  }

  const now = Date.now();
  const groups = useMemo(() => {
    const singleRedundant =
      step.sections.length === 1 &&
      (step.sections[0].title.toLowerCase() === step.short ||
        step.sections[0].title.toLowerCase() === step.title.toLowerCase());
    return step.sections.map((sec) => ({
      title: singleRedundant ? "" : sec.title,
      problems: sec.problems.filter((p) => {
        const e = s.solved[p.key];
        if (filter === "todo") return !e;
        if (filter === "solved") return !!e;
        if (filter === "due") return isDue(e, now);
        return true;
      }),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, s, filter]);

  const solvedHere = step.problems.filter((p) => s.solved[p.key]).length;
  const next = step.problems.find((p) => !s.solved[p.key]);
  const anySolved = Object.keys(s.solved).length > 0;

  return (
    <div className="mapview">
      <Standing
        s={s}
        sheet={sheet}
        onReset={() => {
          setSaid("");
          setResetting(true);
        }}
      />
      {resetting && (
        <div className="reset-wrap">
          <ResetConfirm sheet={sheet} onDone={setSaid} onClose={() => setResetting(false)} />
        </div>
      )}
      {said && (
        <p className="note reset-said" role="status">
          {said}
        </p>
      )}
      {hydrated && !anySolved && !said && (
        <p className="onboard">
          Each dot is one problem. Tick it in the table below when you solve it, or press <kbd>/</kbd> to search.
        </p>
      )}
      <DotMap sheet={sheet} s={s} hydrated={hydrated} selected={selected} onSelect={select} />

      <section className="detail" aria-labelledby="step-title">
        <div className="detail-head">
          <h2 id="step-title" className="detail-title">
            <span className="dim tnum">{String(step.n).padStart(2, "0")}</span> {step.short}
          </h2>
          <button type="button" className="to-map" onClick={backToMap}>
            <ArrowUp size={13} strokeWidth={1.75} aria-hidden /> map
          </button>
          <p className="detail-meta">
            <span className="tnum">
              {solvedHere} / {step.problems.length} solved
            </span>
            {next ? (
              <>
                {" · next up: "}
                <a
                  href={`#p-${next.n}`}
                  onClick={(e) => {
                    e.preventDefault();
                    select(step.n, next.n);
                  }}
                >
                  #{next.n} {next.name.toLowerCase()}
                </a>
              </>
            ) : (
              " · step complete"
            )}
          </p>
          <div className="seg" role="group" aria-label="Filter problems">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
        {step.title.toLowerCase() !== step.short && <p className="detail-full">{step.title}</p>}
        <ProblemTable
          groups={groups}
          s={s}
          highlight={highlight}
          emptyText={
            filter === "due"
              ? "No revisions due in this step."
              : filter === "solved"
                ? "Nothing solved in this step yet."
                : "Every problem in this step is solved."
          }
        />
      </section>
    </div>
  );
}
