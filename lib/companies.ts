/**
 * Company lists: every LeetCode problem each company asks, most asked first.
 *
 * A company list is a view over the same problems as the sheets (data/problems.json), so a tick here
 * counts in every sheet and company that lists the problem. Import this from the companies page only:
 * the lists then load with that page and the rest of the app doesn't carry them.
 *
 * To add a company, see scripts/build-companies.py.
 */
import core from "@/data/companies/core.json";
import { sharedProblem, type Problem } from "./sheet";

export interface Company {
  id: string;
  name: string;
  /** Lowercase label for dense UI. */
  short: string;
  /** Numbered by how often the company asks them: #1 is asked most. */
  problems: Problem[];
}

export const COMPANIES: Company[] = core.companies.map((c) => ({
  id: c.id,
  name: c.name,
  short: c.name.toLowerCase(),
  problems: c.problems.map((at, i) => sharedProblem(at, i + 1)),
}));

export const COMPANY_SOURCE = core.source;
/** When the source last updated its lists. */
export const COMPANY_DATE = new Date(core.updated);

/** Companies that ask each problem, the ones that ask it most (by its place in their lists) first. */
const ASKED_BY = new Map<string, { company: Company; n: number }[]>();
for (const company of COMPANIES)
  for (const p of company.problems) ASKED_BY.set(p.key, [...(ASKED_BY.get(p.key) ?? []), { company, n: p.n }]);
for (const list of ASKED_BY.values()) list.sort((a, b) => a.n - b.n);

export function askedBy(key: string): Company[] {
  return (ASKED_BY.get(key) ?? []).map((a) => a.company);
}
