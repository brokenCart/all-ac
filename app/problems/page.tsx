"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useActiveSheet } from "@/lib/useSheet";
import { useStore } from "@/lib/store";
import { ProblemFilters, useProblemFilters, type Params } from "@/components/ProblemFilters";
import { Pager, paginate, rangeText } from "@/components/Pager";
import { ProblemTable } from "@/components/ProblemTable";
import { SheetBar } from "@/components/SheetBar";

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

/** The sheet's problems with the shared filters, plus ?linked=1 for those with a practice link. */
function Problems({ params }: { params: Params }) {
  const s = useStore();
  const sheet = useActiveSheet();
  const f = useProblemFilters(params, sheet.bands);
  const hasUnlinked = sheet.problems.some((p) => !p.practice);
  const linkedOnly = hasUnlinked && params.get("linked") === "1";

  const now = Date.now();
  const groups = sheet.steps.map((st) => ({
    title: `step ${String(st.n).padStart(2, "0")} · ${st.short}`,
    problems: st.problems.filter((p) => (!linkedOnly || p.practice) && f.matches(p, s, now)),
  }));
  const list = paginate(groups, f.page);

  return (
    <>
      <SheetBar />
      <div className="page">
        <header className="page-head">
          <h1 className="page-title">problems · {sheet.short}</h1>
          <p className="detail-meta tnum">
            {rangeText(list, sheet.total, f.filtered || linkedOnly)}
            <span className="hint-kbd"> · ctrl/⌘ or shift+click to select several</span>
          </p>
        </header>
        <ProblemFilters f={f} filtered={f.filtered || linkedOnly}>
          {hasUnlinked && (
            <label className="check">
              <input
                type="checkbox"
                checked={linkedOnly}
                onChange={(e) => f.setParam({ linked: e.target.checked ? "1" : null })}
              />
              has practice link
            </label>
          )}
        </ProblemFilters>
        <div id="list" className="paged" tabIndex={-1} role="region" aria-label={`Problems in ${sheet.name}`}>
          <ProblemTable
            groups={list.groups}
            s={s}
            showStep={false}
            emptyText={
              <>
                No problems match these filters.{" "}
                <button type="button" className="link-btn" onClick={f.clear}>
                  clear filters
                </button>
              </>
            }
          />
        </div>
        <Pager page={list.page} pages={list.pages} href={f.pageHref} listId="list" />
      </div>
    </>
  );
}
