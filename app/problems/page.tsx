"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useActiveSheet } from "@/lib/useSheet";
import { isDue, noteOf, useStore } from "@/lib/store";
import { ProblemTable } from "@/components/ProblemTable";

type Status = "all" | "todo" | "solved" | "due" | "noted";
const STATUSES: [Status, string][] = [
  ["all", "any status"],
  ["todo", "to do"],
  ["solved", "solved"],
  ["due", "revise due"],
  ["noted", "noted"],
];

const NO_PARAMS = new URLSearchParams();

/** Only ever rendered in the browser (FirstRunGate), where the params are there at once. */
export default function ProblemsPage() {
  return (
    <Suspense fallback={<Problems params={NO_PARAMS} />}>
      <ProblemsWithParams />
    </Suspense>
  );
}

function ProblemsWithParams() {
  return <Problems params={useSearchParams()} />;
}

/**
 * Filters live in the address (?q=&level=&status=&linked=1), so leaving the page and coming back,
 * reloading or sharing the link keeps them.
 */
function Problems({ params }: { params: Pick<URLSearchParams, "get" | "toString"> }) {
  const s = useStore();
  const sheet = useActiveSheet();
  const router = useRouter();
  const path = usePathname();
  // The text filter updates on every keystroke, so it is held here and mirrored to the URL.
  const urlQ = params.get("q") ?? "";
  const [q, setQState] = useState(urlQ);
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ);
    if (urlQ !== q && urlQ !== q.trim()) setQState(urlQ);
  }
  const inputRef = useRef<HTMLInputElement>(null);

  const band = params.get("level") ?? "all";
  const statusParam = params.get("status");
  const status: Status = STATUSES.some(([id]) => id === statusParam) ? (statusParam as Status) : "all";
  const hasUnlinked = sheet.problems.some((p) => !p.practice);
  const activeBand = sheet.bands.some((b) => b.id === band) ? band : "all";
  const activeHasPractice = hasUnlinked && params.get("linked") === "1";
  const filtered = !!q.trim() || activeBand !== "all" || status !== "all" || activeHasPractice;

  function setParam(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
  }

  function setQ(v: string) {
    setQState(v);
    setParam({ q: v.trim() ? v : null });
  }

  function clearFilters() {
    setQState("");
    router.replace(path, { scroll: false });
  }

  const now = Date.now();
  const groups = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return sheet.steps.map((st) => ({
      title: `step ${String(st.n).padStart(2, "0")} · ${st.short}`,
      problems: st.problems.filter((p) => {
        const e = s.solved[p.key];
        if (activeBand !== "all" && p.band !== activeBand) return false;
        if (status === "todo" && e) return false;
        if (status === "solved" && !e) return false;
        if (status === "due" && !isDue(e, now)) return false;
        if (status === "noted" && !noteOf(s, p.key)) return false;
        if (activeHasPractice && !p.practice) return false;
        if (terms.length) {
          const hay = `#${p.n} ${p.name} ${p.section} ${p.tags.join(" ")} ${noteOf(s, p.key)}`.toLowerCase();
          if (!terms.every((t) => hay.includes(t))) return false;
        }
        return true;
      }),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, activeBand, status, activeHasPractice, s, sheet]);

  const shown = groups.reduce((n, g) => n + g.problems.length, 0);

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">problems · {sheet.short}</h1>
        <p className="detail-meta tnum">
          showing {shown} of {sheet.total}
          <span className="hint-kbd"> · ctrl/⌘ or shift+click to select several, then mark them at once</span>
        </p>
      </header>
      <div className="filters" role="search">
        <label className="field">
          <span className="sr-only">Filter by name or number</span>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                if (q) setQ("");
                else inputRef.current?.blur();
              }
            }}
            placeholder="filter by name, topic, note or #number"
          />
          {q && (
            <button
              type="button"
              className="input-clear"
              aria-label="Clear filter text"
              onClick={() => {
                setQ("");
                inputRef.current?.focus();
              }}
            >
              <X size={13} strokeWidth={1.75} aria-hidden />
            </button>
          )}
        </label>
        {sheet.bands.length > 0 && (
          <div className="seg" role="group" aria-label="Level">
            {[{ id: "all", label: "all" }, ...sheet.bands].map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={activeBand === b.id}
                onClick={() => setParam({ level: b.id === "all" ? null : b.id })}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}
        <div className="seg" role="group" aria-label="Status">
          {STATUSES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={status === id}
              onClick={() => setParam({ status: id === "all" ? null : id })}
            >
              {label}
            </button>
          ))}
        </div>
        {hasUnlinked && (
          <label className="check">
            <input
              type="checkbox"
              checked={activeHasPractice}
              onChange={(e) => setParam({ linked: e.target.checked ? "1" : null })}
            />
            has practice link
          </label>
        )}
        {filtered && (
          <button type="button" className="btn btn-quiet" onClick={clearFilters}>
            <X size={13} strokeWidth={1.75} aria-hidden /> clear filters
          </button>
        )}
      </div>
      <ProblemTable
        groups={groups}
        s={s}
        showStep={false}
        emptyText={
          <>
            No problems match these filters.{" "}
            <button type="button" className="link-btn" onClick={clearFilters}>
              clear filters
            </button>
          </>
        }
      />
    </div>
  );
}
