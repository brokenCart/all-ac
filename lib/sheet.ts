/**
 * Sheet registry.
 *
 * Problems are the unit, sheets are views. A problem's `key` is canonical (`leetcode:<slug>`,
 * `codeforces:<contest><index>`, … from its practice link), so the same problem in two sheets, or
 * logged by pasting its link, shares one progress entry: tick it once, it counts everywhere.
 *
 * To add a sheet: drop a JSON file in data/sheets/ (scripts/parse-striver.py produces one from an
 * xlsx), run `node scripts/split-sheets.mjs` (dev and build run it too), import its core/ file here
 * and add one `buildSheet` call to SHEETS, with a loader for its links/ file.
 *
 * Every page bundles data/problems.json, which holds each problem's name, level, tags and practice
 * link once, and the core of every sheet, which is references into it: keys, search, standing and the
 * log need them all. It also holds the problems only company lists ask (lib/companies.ts), so those
 * are searchable and trackable everywhere too. The article, archive and video links are most of the
 * bytes and only the problem tables show them, so they load per sheet when a table needs them
 * (lib/links.ts).
 */
import problemRows from "@/data/problems.json";
import striverA2Z from "@/data/sheets/core/striver-a2z.json";
import neetcode150 from "@/data/sheets/core/neetcode-150.json";
import loveBabbar450 from "@/data/sheets/core/love-babbar-450.json";
import cses from "@/data/sheets/core/cses.json";
import cp31 from "@/data/sheets/core/cp-31.json";
import atcoderDp from "@/data/sheets/core/atcoder-dp.json";
import cfEduItmo from "@/data/sheets/core/cf-edu-itmo.json";
import a2ojLadders from "@/data/sheets/core/a2oj-ladders.json";
import cfEduCommunity from "@/data/sheets/core/cf-edu-community.json";
import a2ojExtra from "@/data/sheets/core/a2oj-extra.json";
import { parseProblemLink } from "./platforms";

export { leetcodeSlug } from "./platforms";

export type Difficulty = "Easy" | "Medium" | "Hard";
export type Tone = "easy" | "medium" | "hard";

/** A slice of a sheet for the standing strip and filters: a difficulty, or a rating range. */
export interface Band {
  id: string;
  label: string;
  tone: Tone;
  total: number;
}

export interface Problem {
  /** Canonical identity across sheets. */
  key: string;
  /** "" for a problem reached through a company list instead of a sheet (see onSheet). */
  sheetId: string;
  /** Position in its sheet or company list; 0 for a problem that is on no sheet. */
  n: number;
  name: string;
  /** Easy/Medium/Hard for interview sheets; null on rating-based and unlevelled sheets (CSES). */
  difficulty: Difficulty | null;
  /** Codeforces-style rating on rating-based sheets (CP-31), else null. */
  rating: number | null;
  /** Id of the sheet band this problem counts toward; "" on unlevelled sheets. */
  band: string;
  tags: string[];
  step: number;
  section: string;
  /** Platform of the practice link ("leetcode", "codeforces", …), or null when there is none. */
  platform: string | null;
  practice: string | null;
}

/** A problem's reading and watching links, loaded per sheet (lib/links.ts). */
export interface Links {
  /** A working URL for the write-up (checked by scripts/check-articles.py), or null. */
  article: string | null;
  /** "practice" when the only live page is takeUforward's problem page rather than a write-up. */
  articleKind: "article" | "practice" | null;
  /** Internet Archive snapshot of the sheet's original article; survives the source moving. */
  articleArchive: string | null;
  /** The original article is gone; `article` is the closest current page. */
  articleRelated: boolean;
  video: string | null;
}

export const NO_LINKS: Links = { article: null, articleKind: null, articleArchive: null, articleRelated: false, video: null };

/** data/sheets/links/<file>.json: each problem's links by number, null and false fields left out. */
export type RawLinks = Record<string, Partial<Links>>;

export interface Step {
  n: number;
  title: string;
  short: string;
  problems: Problem[];
  sections: { title: string; problems: Problem[] }[];
}

export interface Sheet {
  id: string;
  name: string;
  /** Lowercase label for dense UI ("striver a2z"). */
  short: string;
  /** One lowercase line on what the sheet is, for the sheet picker. */
  about: string;
  /** Practice platforms in the sheet, most-used first ("leetcode", "gfg", …). */
  platforms: string[];
  steps: Step[];
  problems: Problem[];
  total: number;
  byNumber: Map<number, Problem>;
  /** Empty for unlevelled sheets (no difficulty or rating in the source). */
  bands: Band[];
  /** Fetches this sheet's article, archive and video links (data/sheets/links/, a RawLinks). */
  loadLinks: () => Promise<{ default: unknown }>;
}

/** data/problems.json: practice link, name, level (a difficulty, a rating or null) and tags. */
type ProblemRow = [practice: string, name: string, level: string | number | null, tags: string[]];
const ROWS = problemRows as unknown as ProblemRow[];

/** What a sheet says differently about a problem, or all there is to one without a practice link. */
interface OwnFields {
  name?: string;
  level?: string | number | null;
  tags?: string[];
}
/** A problem in a sheet: its position in ROWS, with the sheet's own fields if any, or the problem itself. */
type ProblemRef = number | [number, OwnFields] | OwnFields;

/** Bundled sheet format (data/sheets/core/*.json, made by scripts/split-sheets.mjs). */
export interface RawSheet {
  /** False when the sheet gives no levels (or tags) at all, whatever ROWS says about its problems. */
  levels: boolean;
  tags: boolean;
  steps: {
    n: number;
    title: string;
    sections: { title: string; problems: ProblemRef[] }[];
  }[];
}

interface RawProblem {
  n: number;
  name: string;
  difficulty: Difficulty | null;
  rating: number | null;
  tags: string[];
  practice: string | null;
}

/** A reference with its shared row filled in. */
function resolve(ref: ProblemRef, n: number, { levels, tags }: Pick<RawSheet, "levels" | "tags">): RawProblem {
  const [at, own] = typeof ref === "number" ? [ref, {}] : Array.isArray(ref) ? ref : [null, ref];
  const [practice, name, rowLevel, rowTags]: ProblemRow | [null, string, null, string[]] = at === null ? [null, "", null, []] : ROWS[at];
  const level = !levels ? null : own.level !== undefined ? own.level : rowLevel;
  return {
    n,
    name: own.name ?? name,
    difficulty: typeof level === "string" ? (level as Difficulty) : null,
    rating: typeof level === "number" ? level : null,
    tags: tags ? (own.tags ?? rowTags) : [],
    practice,
  };
}

const DIFFICULTY_BANDS: Omit<Band, "total">[] = [
  { id: "easy", label: "easy", tone: "easy" },
  { id: "medium", label: "medium", tone: "medium" },
  { id: "hard", label: "hard", tone: "hard" },
];
const RATING_BANDS: (Omit<Band, "total"> & { max: number })[] = [
  { id: "r-low", label: "800–1100", tone: "easy", max: 1100 },
  { id: "r-mid", label: "1200–1500", tone: "medium", max: 1500 },
  { id: "r-high", label: "1600+", tone: "hard", max: Infinity },
];

function bandOf(difficulty: Difficulty | null, rating: number | null, levelled: boolean): string {
  if (!levelled) return "";
  if (rating != null) return RATING_BANDS.find((b) => rating <= b.max)!.id;
  return (difficulty ?? "Easy").toLowerCase();
}

/** "medium", or "1400" on rating sheets; "" on unlevelled sheets. */
export function levelLabel(p: Problem): string {
  return p.rating != null ? String(p.rating) : (p.difficulty ?? "").toLowerCase();
}

/** Colour tone for a problem's level: the tone of its band. */
export function levelTone(p: Problem): Tone {
  return (RATING_BANDS.find((b) => b.id === p.band) ?? DIFFICULTY_BANDS.find((b) => b.id === p.band))?.tone ?? "easy";
}

const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
const sameName = (a: string, b: string) => a.toLowerCase().replace(/[^a-z0-9]/g, "") === b.toLowerCase().replace(/[^a-z0-9]/g, "");
const VARIANT_WORDS = ["iterative", "recursive", "morris"];

/** How well a problem's name matches its link's slug (Jaccard over words, penalising technique variants). */
function slugMatch(name: string, slug: string): number {
  const a = words(name);
  const b = words(slug);
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  let score = shared / (a.size + b.size - shared || 1);
  if (VARIANT_WORDS.some((v) => a.has(v) && !b.has(v))) score -= 0.5;
  return score;
}

/**
 * Canonical keys for a sheet's problems. Sheets sometimes point different problems at one practice
 * page (A2Z links iterative, recursive and Morris inorder traversal all to LeetCode's inorder
 * problem). Within a sheet, the entry whose name best matches the link keeps the shared key, and so
 * matches other sheets; entries with the same name share it too. The rest get their own key, so
 * ticking one technique doesn't tick the others. With `repeats`, entries sharing a link are the same
 * problem listed again under another name, and all share the key.
 */
function assignKeys(id: string, problems: RawProblem[], repeats: boolean): Map<number, string> {
  const byLink = new Map<string, { n: number; name: string; slug: string }[]>();
  const keys = new Map<number, string>();
  for (const p of problems) {
    const link = p.practice ? parseProblemLink(p.practice) : null;
    if (!link) {
      keys.set(p.n, `${id}:${p.n}`);
      continue;
    }
    const slug = link.key.slice(link.key.indexOf(":") + 1);
    byLink.set(link.key, [...(byLink.get(link.key) ?? []), { n: p.n, name: p.name, slug }]);
  }
  for (const [key, entries] of byLink) {
    let best = entries[0];
    for (const e of entries) if (slugMatch(e.name, e.slug) > slugMatch(best.name, best.slug)) best = e;
    for (const e of entries) keys.set(e.n, repeats || e === best || sameName(e.name, best.name) ? key : `${id}:${e.n}`);
  }
  return keys;
}

function buildSheet(opts: {
  id: string;
  name: string;
  about: string;
  raw: RawSheet;
  loadLinks: Sheet["loadLinks"];
  stepNames?: Record<number, string>;
  /** Entries sharing a practice link are one problem listed again, not variants of it (see assignKeys). */
  repeats?: boolean;
}): Sheet {
  const { id, name, about, raw, loadLinks, stepNames = {}, repeats = false } = opts;
  // Problems number 1, 2, 3, … through the sheet.
  const rawProblems = raw.steps
    .flatMap((st) => st.sections.flatMap((sec) => sec.problems))
    .map((ref, i) => resolve(ref, i + 1, raw));
  const levelled = rawProblems.some((p) => p.rating != null || p.difficulty != null);
  const keys = assignKeys(id, rawProblems, repeats);
  let next = 0;
  const steps = raw.steps.map<Step>((st) => {
    const sections = st.sections.map((sec) => ({
      title: sec.title,
      problems: sec.problems.map<Problem>(() => {
        const { n, name, difficulty, rating, tags, practice } = rawProblems[next++];
        const link = practice ? parseProblemLink(practice) : null;
        return {
          key: keys.get(n)!,
          sheetId: id,
          n,
          name,
          difficulty,
          rating,
          band: bandOf(difficulty, rating, levelled),
          tags,
          step: st.n,
          section: sec.title,
          platform: link ? link.platform : null,
          practice,
        };
      }),
    }));
    return {
      n: st.n,
      title: st.title,
      short: stepNames[st.n] ?? st.title.replace(/\s*\[.*\]\s*/, "").toLowerCase(),
      sections,
      problems: sections.flatMap((s) => s.problems),
    };
  });
  const problems = steps.flatMap((s) => s.problems);
  const byRating = problems.some((p) => p.rating != null);
  const bands = (!levelled ? [] : byRating ? RATING_BANDS : DIFFICULTY_BANDS).map(({ id, label, tone }) => ({
    id,
    label,
    tone,
    total: problems.filter((p) => p.band === id).length,
  }));
  const platformCount = new Map<string, number>();
  for (const p of problems) if (p.platform) platformCount.set(p.platform, (platformCount.get(p.platform) ?? 0) + 1);
  const platforms = [...platformCount.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  return {
    id,
    name,
    short: name.toLowerCase(),
    about,
    platforms,
    steps,
    problems,
    total: problems.length,
    byNumber: new Map(problems.map((p) => [p.n, p])),
    bands,
    loadLinks,
  };
}

/** A2OJ ladders' step names: the Codeforces rating of the users each ladder is for. */
const A2OJ_RANGES: Record<number, string> = {
  1: "below 1300",
  2: "1300–1399",
  3: "1400–1499",
  4: "1500–1599",
  5: "1600–1699",
  6: "1700–1799",
  7: "1800–1899",
  8: "1900–1999",
  9: "2000–2099",
  10: "2100–2199",
  11: "2200+",
};

/** Ordered from most popular & broadly useful to most niche. */
export const SHEETS: Sheet[] = [
  buildSheet({
    id: "a2z", // short id keeps pre-existing progress keys (`a2z:<n>`) valid
    name: "Striver A2Z",
    about: "interview dsa from the basics up, by striver (takeuforward)",
    raw: striverA2Z as RawSheet,
    loadLinks: () => import("@/data/sheets/links/striver-a2z.json"),
    stepNames: {
      1: "learn the basics",
      2: "sorting",
      3: "arrays",
      4: "binary search",
      5: "strings · basic & medium",
      6: "linked list",
      7: "recursion",
      8: "bit manipulation",
      9: "stacks & queues",
      10: "sliding window & two pointer",
      11: "heaps",
      12: "greedy",
      13: "binary trees",
      14: "binary search trees",
      15: "graphs",
      16: "dynamic programming",
      17: "tries",
      18: "strings · hard",
    },
  }),
  buildSheet({
    id: "nc150",
    name: "NeetCode 150",
    about: "the leetcode problems behind neetcode's interview patterns",
    raw: neetcode150 as RawSheet,
    loadLinks: () => import("@/data/sheets/links/neetcode-150.json"),
  }),
  buildSheet({
    id: "babbar450",
    name: "Love Babbar 450",
    about: "love babbar's dsa cracker sheet for placements, by topic",
    raw: loveBabbar450 as RawSheet,
    loadLinks: () => import("@/data/sheets/links/love-babbar-450.json"),
    stepNames: { 1: "arrays", 3: "strings", 5: "linked list", 12: "graphs", 13: "tries" },
    repeats: true, // it lists Kadane's algorithm three times, edit distance twice, …
  }),
  buildSheet({
    id: "cses",
    name: "CSES",
    about: "the classic competitive programming problem set, by technique",
    raw: cses as RawSheet,
    loadLinks: () => import("@/data/sheets/links/cses.json"),
    stepNames: {
      1: "introductory",
      2: "sorting & searching",
      3: "dynamic programming",
      4: "graphs",
      5: "range queries",
      6: "trees",
      7: "mathematics",
      8: "strings",
      9: "geometry",
      10: "advanced techniques",
      11: "sliding window",
      12: "interactive",
      13: "bitwise",
      14: "construction",
      15: "advanced graphs",
      16: "counting",
      17: "additional i",
      18: "additional ii",
    },
  }),
  buildSheet({
    id: "cp31",
    name: "CP-31",
    about: "tle eliminators' codeforces ladder, 31 problems per rating",
    raw: cp31 as RawSheet,
    loadLinks: () => import("@/data/sheets/links/cp-31.json"),
  }),
  buildSheet({
    id: "atcoder-dp",
    name: "AtCoder DP",
    about: "atcoder's educational dp contest, tasks a to z",
    raw: atcoderDp as RawSheet,
    loadLinks: () => import("@/data/sheets/links/atcoder-dp.json"),
    stepNames: { 1: "tasks a–z" },
  }),
  buildSheet({
    id: "cf-edu-itmo",
    name: "CF EDU · ITMO",
    about: "codeforces edu's itmo academy course: lessons with theory, then practice",
    raw: cfEduItmo as RawSheet,
    loadLinks: () => import("@/data/sheets/links/cf-edu-itmo.json"),
    stepNames: {
      1: "z-function",
      2: "suffix array",
      3: "segment tree i",
      4: "segment tree ii",
      5: "binary search",
      6: "disjoint sets union",
      7: "graph theory intro",
      8: "two pointers",
    },
  }),
  buildSheet({
    id: "a2oj",
    name: "A2OJ Ladders",
    about: "a2oj's codeforces ladders, 100 problems for each rating range",
    raw: a2ojLadders as RawSheet,
    loadLinks: () => import("@/data/sheets/links/a2oj-ladders.json"),
    stepNames: A2OJ_RANGES,
  }),
  buildSheet({
    id: "cf-edu-community",
    name: "CF EDU · Community",
    about: "codeforces edu's community course: lessons by community authors",
    raw: cfEduCommunity as RawSheet,
    loadLinks: () => import("@/data/sheets/links/cf-edu-community.json"),
    stepNames: { 1: "prefix sums & difference arrays", 2: "sparse tables", 3: "dynamic programming" },
  }),
  buildSheet({
    id: "a2oj-extra",
    name: "A2OJ Extra",
    about: "a2oj's extra ladders: 200 more codeforces problems for each rating range",
    raw: a2ojExtra as RawSheet,
    loadLinks: () => import("@/data/sheets/links/a2oj-extra.json"),
    stepNames: A2OJ_RANGES,
  }),
];

export const DEFAULT_SHEET = SHEETS[0];

export function getSheet(id: string | undefined | null): Sheet {
  return SHEETS.find((s) => s.id === id) ?? DEFAULT_SHEET;
}

/** Every sheet entry, across sheets (a problem may appear more than once, once per sheet). */
export const ALL_ENTRIES: Problem[] = SHEETS.flatMap((s) => s.problems);

/** The problem at a position in data/problems.json, on its own rather than as a sheet's entry. */
export function sharedProblem(at: number, n = 0): Problem {
  const { name, difficulty, rating, tags, practice } = resolve(at, n, { levels: true, tags: true });
  const link = parseProblemLink(practice!)!;
  const band = difficulty || rating != null ? bandOf(difficulty, rating, true) : "";
  return { key: link.key, sheetId: "", n, name, difficulty, rating, band, tags, step: 0, section: "", platform: link.platform, practice };
}

/** False for a problem that only company lists hold: it has no sheet, step or number to show. */
export const onSheet = (p: Problem) => p.sheetId !== "";

/** Where a problem lives in the app: its row on its sheet's map, or in the company list that asks it most. */
export function problemHref(p: Problem): string {
  return onSheet(p) ? `/?sheet=${p.sheetId}&step=${p.step}#p-${p.n}` : `/companies?find=${encodeURIComponent(p.key)}`;
}

/**
 * One entry per canonical problem: the first sheet that lists it represents it. Problems only company
 * lists hold come after every sheet's.
 */
export const PROBLEMS_BY_KEY = new Map<string, Problem>();
for (const p of ALL_ENTRIES) if (!PROBLEMS_BY_KEY.has(p.key)) PROBLEMS_BY_KEY.set(p.key, p);
ROWS.forEach(([practice], at) => {
  const key = parseProblemLink(practice)?.key;
  if (key && !PROBLEMS_BY_KEY.has(key)) PROBLEMS_BY_KEY.set(key, sharedProblem(at));
});
export const UNIQUE_PROBLEMS: Problem[] = [...PROBLEMS_BY_KEY.values()];

/** Every sheet entry for each canonical problem (a sheet can list the same problem twice). */
export const ENTRIES_BY_KEY = new Map<string, Problem[]>();
for (const p of ALL_ENTRIES) ENTRIES_BY_KEY.set(p.key, [...(ENTRIES_BY_KEY.get(p.key) ?? []), p]);

/** Sheets each canonical problem appears in (deduplicated). */
export const SHEETS_BY_KEY = new Map<string, string[]>();
for (const p of ALL_ENTRIES) {
  const list = SHEETS_BY_KEY.get(p.key);
  if (!list) SHEETS_BY_KEY.set(p.key, [p.sheetId]);
  else if (!list.includes(p.sheetId)) list.push(p.sheetId);
}

/** Where a problem's name links when it has no practice page: the live article, else its Internet Archive copy. */
export function articleHref(l: Links): string | null {
  return l.article ?? l.articleArchive;
}

export function pad(n: number, width = 3) {
  return String(n).padStart(width, "0");
}
