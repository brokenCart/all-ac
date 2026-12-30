/**
 * Every company's name and how many problems it asks, for search. Small enough for every page; the
 * lists themselves are in lib/companies.ts, which only the companies page loads.
 */
import index from "@/data/companies/index.json";

export interface CompanyEntry {
  id: string;
  name: string;
  count: number;
}

const COMPANY_INDEX: CompanyEntry[] = index;

/** Letters and digits only, so "d.e. shaw", "de shaw" and "deshaw" are one name. */
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** What people call a company when it isn't part of its name. */
const NICKNAMES: Record<string, string> = { "American Express": "amex" };
const namesOf = (name: string) => [name, NICKNAMES[name]].filter(Boolean);

/** Whether a company answers to what was typed: any part of its name, for filtering the list of them. */
export function companyMatches(name: string, query: string): boolean {
  const q = squash(query);
  return q ? namesOf(name).some((n) => squash(n).includes(q)) : !query.trim();
}

export interface CompanyHit {
  company: CompanyEntry;
  /** What was typed after the company's name: "google graphs" looks for graphs in google's list. */
  rest: string;
  /** The company was named in full, not guessed from its first letters. */
  exact: boolean;
}

/** The companies a search names, by the start of any word in the name ("sachs", "gold"). */
export function findCompanies(query: string, limit = 3): CompanyHit[] {
  const q = squash(query);
  if (q.length < 2) return [];
  const starts = (name: string) => squash(name).startsWith(q) || words(name).some((w) => w.startsWith(q));
  const hits = COMPANY_INDEX.filter((c) => namesOf(c.name).some(starts))
    .map((company) => ({ company, rest: "", exact: namesOf(company.name).some((n) => squash(n) === q) }))
    .sort((a, b) => Number(b.exact) - Number(a.exact));
  if (hits.length) return hits.slice(0, limit);

  // A company, then what to look for in its list. The longest name that fits wins.
  const typed = query.trim().split(/\s+/);
  for (let n = typed.length - 1; n > 0; n--) {
    const named = squash(typed.slice(0, n).join(" "));
    const company = COMPANY_INDEX.find((c) => namesOf(c.name).some((n) => squash(n) === named) || (named.length > 3 && words(c.name)[0] === named));
    if (company) return [{ company, rest: typed.slice(n).join(" "), exact: true }];
  }
  return [];
}
