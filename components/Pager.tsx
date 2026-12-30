"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Group } from "./ProblemTable";

const PAGE_SIZE = 50;

/** The page a problem falls on, given its place (from 0) in the list. */
export const pageOf = (at: number) => Math.floor(at / PAGE_SIZE) + 1;

/**
 * One page of a grouped list. A group can run over several pages, so each keeps all of its problems
 * for its solved count. A page past the end (an old link, or a list that got shorter) gives the last.
 */
export function paginate(groups: Group[], wanted: number) {
  const total = groups.reduce((n, g) => n + g.problems.length, 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(wanted, pages);
  const from = (page - 1) * PAGE_SIZE;
  let start = 0; // where the group begins in the whole list
  const shown = groups.map((g) => {
    const problems = g.problems.slice(Math.max(0, from - start), Math.max(0, from + PAGE_SIZE - start));
    start += g.problems.length;
    return { ...g, problems, all: g.problems };
  });
  return { groups: shown, total, page, pages, from: from + 1, to: Math.min(from + PAGE_SIZE, total) };
}

/** "51–100 of 326 problems", or "41 of 326 match" when a filter leaves one page. */
export function rangeText(p: ReturnType<typeof paginate>, all: number, filtered: boolean): string {
  if (p.pages > 1) return `${p.from}–${p.to} of ${p.total} ${filtered ? "matches" : "problems"}`;
  return filtered ? `${p.total} of ${all} match` : `${all} problems`;
}

/** The first and last page, and those around this one. Always seven places when there are more, so buttons stay put. */
function places(page: number, pages: number): (number | "gap")[] {
  const run = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  if (pages <= 7) return run(1, pages);
  if (page <= 4) return [...run(1, 5), "gap", pages];
  if (page >= pages - 3) return [1, "gap", ...run(pages - 4, pages)];
  return [1, "gap", ...run(page - 1, page + 1), "gap", pages];
}

/** After a page link: bring the top of the list (the element with id `listId`) into view, unless it is already. */
function goToList(e: React.MouseEvent, listId: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // opens elsewhere: this page stays as it is
  const list = document.getElementById(listId);
  if (!list) return;
  const { top } = list.getBoundingClientRect();
  if (top < 0 || top > window.innerHeight - 160) list.scrollIntoView({ block: "start" });
  list.focus({ preventScroll: true });
}

/** Links to a list's other pages. Following one goes to the top of the list, the element with id `listId`. */
export function Pager({
  page,
  pages,
  href,
  listId,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
  listId: string;
}) {
  if (pages <= 1) return null;

  const toTop = (e: React.MouseEvent) => goToList(e, listId);
  const step = (to: number, label: string, icon: React.ReactNode) =>
    to < 1 || to > pages ? (
      <span className="pager-link pager-step" aria-disabled="true">
        {icon}
        <span className="pager-word">{label}</span>
      </span>
    ) : (
      <Link className="pager-link pager-step" href={href(to)} scroll={false} onClick={toTop} aria-label={`${label} page`}>
        {icon}
        <span className="pager-word">{label}</span>
      </Link>
    );

  return (
    <nav className="pager tnum" aria-label="Pages">
      {step(page - 1, "previous", <ArrowLeft size={13} strokeWidth={1.75} aria-hidden />)}
      {places(page, pages).map((n, i) =>
        n === "gap" ? (
          <span key={`gap-${i}`} className="pager-gap" aria-hidden>
            …
          </span>
        ) : (
          <Link
            key={n}
            className="pager-link"
            href={href(n)}
            scroll={false}
            onClick={toTop}
            aria-label={`Page ${n}`}
            aria-current={n === page ? "page" : undefined}
          >
            {n}
          </Link>
        ),
      )}
      {step(page + 1, "next", <ArrowRight size={13} strokeWidth={1.75} aria-hidden />)}
    </nav>
  );
}
