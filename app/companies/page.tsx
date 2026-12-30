"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo } from "react";
import { ArrowLeft } from "lucide-react";
import { askedBy, COMPANIES, COMPANY_DATE, COMPANY_SOURCE, type Company } from "@/lib/companies";
import { companyMatches } from "@/lib/companyIndex";
import { useStore, type State } from "@/lib/store";
import type { Problem } from "@/lib/sheet";
import { Padded } from "@/components/Padded";
import { Marks, MarksKey } from "@/components/Marks";
import { pageOf, Pager, paginate, rangeText } from "@/components/Pager";
import { FilterField, ProblemFilters, useProblemFilters, useUrlText, type Params } from "@/components/ProblemFilters";
import { ProblemTable } from "@/components/ProblemTable";
import { TopicFilter, topicsOf } from "@/components/TopicFilter";

const LEVELS = ["easy", "medium", "hard"].map((id) => ({ id, label: id }));
const NO_PARAMS = new URLSearchParams();
const updated = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(COMPANY_DATE);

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
 * Every company, or one company's problems (?c=<id>). ?find=<key>, from search and the log, opens the
 * company that asks that problem most, at its row.
 */
function Companies({ params }: { params: Params }) {
  const s = useStore();
  const find = params.get("find");
  const found = find ? askedBy(find)[0] : undefined;
  const company = found ?? COMPANIES.find((c) => c.id === params.get("c"));
  if (!company) return <CompanyList s={s} params={params} />;
  const highlight = found?.problems.find((p) => p.key === find)?.n ?? null;
  return <CompanyProblems key={company.id} s={s} company={company} params={params} highlight={highlight} />;
}

const levelTotals = (problems: Problem[]) => LEVELS.map(({ id }) => problems.filter((p) => p.band === id).length);

/**
 * The companies, each with its list as marks (how long, how much is solved) and its levels. The text
 * filter lives in the address (?q=); Enter opens the first match.
 */
function CompanyList({ s, params }: { s: State; params: Params }) {
  const router = useRouter();
  const [q, setQState] = useUrlText(params.get("q") ?? "");
  const setQ = (v: string) => {
    setQState(v);
    router.replace(v.trim() ? `/companies?${new URLSearchParams({ q: v })}` : "/companies", { scroll: false });
  };
  const shown = COMPANIES.filter((c) => companyMatches(c.name, q));
  const width = String(Math.max(...COMPANIES.map((c) => c.problems.length))).length;
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">companies</h1>
        <p className="detail-meta">
          what each one asks on leetcode, from{" "}
          <a href={COMPANY_SOURCE} target="_blank" rel="noreferrer">
            liquidslr&apos;s lists
          </a>
          , {updated.toLowerCase()}
        </p>
        <MarksKey />
      </header>
      <div className="filters" role="search">
        <FilterField
          label="Find a company"
          placeholder="find a company"
          value={q}
          onChange={setQ}
          onEnter={() => q.trim() && shown[0] && router.push(`/companies?c=${shown[0].id}`)}
        />
        <p className="detail-meta" role="status">
          {q.trim() && `${shown.length} of ${COMPANIES.length}`}
        </p>
      </div>
      {shown.length === 0 && (
        <p className="co-none">
          No company matches “{q.trim()}”.{" "}
          <button type="button" className="link-btn" onClick={() => setQ("")}>
            show all
          </button>
        </p>
      )}
      <div className="co-row co-head label" aria-hidden hidden={!shown.length}>
        <span>company</span>
        <span>problems</span>
        {LEVELS.map((l) => (
          <span key={l.id} className="co-level">
            {l.label}
          </span>
        ))}
        <span className="co-count">solved</span>
      </div>
      <ul className="co-list" aria-label="Companies">
        {shown.map((c) => {
          const n = c.problems.filter((p) => s.solved[p.key]).length;
          const levels = levelTotals(c.problems);
          return (
            <li key={c.id}>
              <Link
                href={`/companies?c=${c.id}`}
                className="co-row"
                aria-label={`${c.name}: ${n} of ${c.problems.length} solved. ${LEVELS.map((l, i) => `${levels[i]} ${l.label}`).join(", ")}`}
              >
                <span className="co-name">{c.short}</span>
                <Marks solved={n} total={c.problems.length} />
                {LEVELS.map((l, i) => (
                  <span key={l.id} className={`co-level tnum d-${l.id}`}>
                    {levels[i]}
                  </span>
                ))}
                <span className="co-count tnum">
                  <span className={n ? "amber" : "dim"}>
                    <Padded n={n} width={width} />
                  </span>
                  <span className="dim">/{c.problems.length}</span>
                  <span className="co-fill" aria-hidden>
                    {"\u2007".repeat(width - String(c.problems.length).length)}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * One company's problems, most asked first, with the same filters and pages as the problems page, and
 * their topics as tags (?tag=).
 */
function CompanyProblems({
  s,
  company,
  params,
  highlight,
}: {
  s: State;
  company: Company;
  params: Params;
  highlight: number | null;
}) {
  const f = useProblemFilters(params, LEVELS, { c: company.id, find: null });
  const topics = useMemo(() => topicsOf(company.problems), [company]);
  const topic = topics.find((t) => t.id === params.get("tag"));
  const filtered = f.filtered || !!topic;

  useEffect(() => {
    if (highlight === null) return;
    const el = document.getElementById(`p-${highlight}`);
    el?.scrollIntoView({
      block: "center",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    el?.querySelector<HTMLButtonElement>(".tick")?.focus({ preventScroll: true });
  }, [highlight]);

  const now = Date.now();
  const ofAnyTopic = company.problems.filter((p) => f.matches(p, s, now));
  const matching = topic ? ofAnyTopic.filter((p) => p.tags.includes(topic.name)) : ofAnyTopic;
  const at = highlight === null ? -1 : matching.findIndex((p) => p.n === highlight);
  const list = paginate([{ title: "", problems: matching }], at >= 0 ? pageOf(at) : f.page);

  const solved = company.problems.filter((p) => s.solved[p.key]);
  const solvedBy = levelTotals(solved);
  const totals = levelTotals(company.problems);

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
        <h1 className="page-title crumbs">
          <Link href="/companies">
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden /> companies
          </Link>
          <span className="faint">/</span> {company.short}
        </h1>
        <p className="detail-meta tnum">most asked first · {rangeText(list, company.problems.length, filtered)}</p>
      </header>
      <dl className="standing-kv co-standing">
        <div>
          <dt className="label">solved</dt>
          <dd className={`kv-num ${solved.length ? "amber" : "dim"}`}>
            <Padded n={solved.length} width={String(company.problems.length).length} />
            <span className="kv-of">/{company.problems.length}</span>
          </dd>
        </div>
        {LEVELS.map((l, i) => (
          <div key={l.id}>
            <dt className="label">{l.label}</dt>
            <dd className={`kv-num d-${l.id}`}>
              <Padded n={solvedBy[i]} width={String(totals[i]).length} />
              <span className="kv-of">/{totals[i]}</span>
            </dd>
          </div>
        ))}
      </dl>
      <ProblemFilters f={f} filtered={filtered} />
      <TopicFilter topics={topics} problems={ofAnyTopic} open={topic} onOpen={(id) => f.setParam({ tag: id })} />
      <div id="list" className="paged" tabIndex={-1} role="region" aria-label={`Problems ${company.name} asks`}>
        <ProblemTable
          groups={list.groups}
          s={s}
          highlight={highlight}
          askedBy={others}
          tags={topic?.name ?? true}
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
  );
}
