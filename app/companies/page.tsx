"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { askedBy, COMPANIES, COMPANY_DATE, COMPANY_SOURCE, type Company } from "@/lib/companies";
import { useStore, type State } from "@/lib/store";
import type { Problem } from "@/lib/sheet";
import { Padded } from "@/components/Padded";
import { ProblemFilters, useProblemFilters, type Params } from "@/components/ProblemFilters";
import { ProblemTable } from "@/components/ProblemTable";

const LEVELS = ["easy", "medium", "hard"].map((id) => ({ id, label: id }));
const NO_PARAMS = new URLSearchParams();
const updated = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(COMPANY_DATE);

/** A company's strip of dots stands for this many of its most asked problems: its whole list can run to thousands. */
const STRIP = 50;

/** How many other companies a row names before counting the rest. */
const NAMED = 2;

/** Only ever rendered in the browser (FirstRunGate), where the params are there at once. */
export default function CompaniesPage() {
  return (
    <Suspense fallback={<Companies params={NO_PARAMS} />}>
      <CompaniesWithParams />
    </Suspense>
  );
}

function CompaniesWithParams() {
  return <Companies params={useSearchParams()} />;
}

/**
 * One company's problems, most asked first (?c=<id>), with the same filters as the problems page. ?find=<key>,
 * from search and the log, opens the company that asks that problem most, scrolled to its row.
 */
function Companies({ params }: { params: Params }) {
  const s = useStore();
  const find = params.get("find");
  const found = find ? askedBy(find)[0] : undefined;
  const company = found ?? COMPANIES.find((c) => c.id === params.get("c")) ?? COMPANIES[0];
  const highlight = found?.problems.find((p) => p.key === find)?.n ?? null;
  const f = useProblemFilters(params, LEVELS, { c: company.id, find: null });

  useEffect(() => {
    if (highlight === null) return;
    const el = document.getElementById(`p-${highlight}`);
    el?.scrollIntoView({
      block: "center",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    el?.querySelector<HTMLButtonElement>(".tick")?.focus({ preventScroll: true });
  }, [find, highlight]);

  const now = Date.now();
  const shown = company.problems.filter((p) => f.matches(p, s, now));

  const others = (p: Problem) => {
    const names = askedBy(p.key)
      .filter((c) => c !== company)
      .map((c) => c.short);
    if (!names.length) return null;
    const rest = names.length - NAMED;
    return `also asked by ${names.slice(0, NAMED).join(", ")}${rest > 0 ? ` +${rest}` : ""}`;
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">companies · {company.short}</h1>
        <p className="detail-meta tnum">
          showing {shown.length} of {company.problems.length}, most asked first · from{" "}
          <a href={COMPANY_SOURCE} target="_blank" rel="noreferrer">
            liquidslr&apos;s lists
          </a>
          , {updated.toLowerCase()}
        </p>
      </header>
      <CompanyPicker s={s} current={company} />
      <p className="companies-key">each strip is that company&apos;s {STRIP} most asked, lit where you&apos;ve solved them</p>
      <ProblemFilters f={f} />
      <ProblemTable
        key={company.id}
        groups={[{ title: "", problems: shown }]}
        s={s}
        highlight={highlight}
        askedBy={others}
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
  );
}

/** Every company with its count and a strip of dots, one per problem with the most asked first, lit where solved. */
function CompanyPicker({ s, current }: { s: State; current: Company }) {
  const router = useRouter();
  return (
    <ul className="companies" aria-label="Companies">
      {COMPANIES.map((c) => {
        const n = c.problems.filter((p) => s.solved[p.key]).length;
        const isCurrent = c === current;
        return (
          <li key={c.id}>
            <button
              type="button"
              className="overall-sheet"
              data-current={isCurrent || undefined}
              aria-pressed={isCurrent}
              aria-label={`${c.name}: ${n} of ${c.problems.length} solved`}
              onClick={() => router.replace(`/companies?c=${c.id}`, { scroll: false })}
            >
              <span className="companies-name">
                <span className="overall-name">{c.short}</span>
                <span className="tnum">
                  <span className={n ? "amber" : "dim"}>
                    <Padded n={n} width={String(c.problems.length).length} />
                  </span>
                  <span className="dim">/{c.problems.length}</span>
                </span>
              </span>
              <span className="lshape-row" aria-hidden>
                {c.problems.slice(0, STRIP).map((p) => (
                  <span key={p.key} data-on={s.solved[p.key] ? "" : undefined} />
                ))}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
