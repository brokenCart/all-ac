#!/usr/bin/env node
/**
 * Turn the source lists (data/sheets/*.json, data/companies/lists.json) into the files the app imports:
 *
 *   data/problems.json           every problem once: [practice link, name, level, tags]. The level is
 *                                "Easy" | "Medium" | "Hard", a rating, or null. Bundled with the app.
 *   data/sheets/core/<id>.json   a sheet's steps and sections, each problem a reference into
 *                                problems.json (its position there). Bundled with the app.
 *   data/sheets/links/<id>.json  the article, archive and video links, by problem number. Only the
 *                                problem tables show them, so each sheet's file loads on demand.
 *   data/companies/core.json     each company's problems, most asked first, as references into
 *                                problems.json. Loaded by the companies page only.
 *   data/companies/index.json    each company's name and how many problems it asks, for search.
 *                                Bundled with the app.
 *
 * Sheets overlap, so storing a problem per sheet repeated its name, tags and link in each. A problem
 * two sheets name or level differently is a reference with the differences: [position, {name, …}].
 * One without a practice link belongs to its sheet alone and is written out in place.
 *
 * Runs before `next dev` and `next build`; the output is committed so a fresh checkout type-checks
 * without running it. Keep the formats in step with RawSheet, ProblemRow and Links in lib/sheet.ts.
 *
 * usage: node scripts/split-sheets.mjs [--check]   (--check: fail if the output is out of date)
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const data = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const dir = join(data, "sheets");
const check = process.argv.includes("--check");

const LINK_FIELDS = ["article", "articleKind", "articleArchive", "articleRelated", "video"];

const stale = [];
function put(path, text) {
  if (existsSync(path) && readFileSync(path, "utf8") === text) return;
  if (check) return stale.push(path);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
const putJson = (path, value) => put(path, JSON.stringify(value) + "\n");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const sheets = readdirSync(dir)
  .filter((file) => /^[a-z0-9-]+\.json$/.test(file)) // not striver-a2z.overrides.json etc.
  .sort()
  .map((file) => ({ file, raw: readJson(join(dir, file)) }))
  .filter(({ raw }) => Array.isArray(raw.steps));
const companies = readJson(join(data, "companies", "lists.json"));

const levelOf = (p) => p.rating ?? (p.difficulty || null);
const tagsOf = (p) => p.tags ?? [];
const sameTags = (a, b) => a.length === b.length && a.every((t, i) => t === b[i]);
const problemsOf = (raw) => raw.steps.flatMap((st) => st.sections.flatMap((sec) => sec.problems));

// Each problem's shared row. Company lists come straight from LeetCode's names, levels and topics, so
// they describe a problem best; otherwise the first sheet that lists it does. Positions go to the
// sheets' problems first, so adding a company leaves every sheet's file as it was.
const described = new Map();
for (const c of companies.companies)
  for (const p of c.problems) if (!described.has(p.practice)) described.set(p.practice, p);
const rows = [];
const position = new Map();
for (const p of [...sheets.flatMap(({ raw }) => problemsOf(raw)), ...companies.companies.flatMap((c) => c.problems)]) {
  if (!p.practice || position.has(p.practice)) continue;
  const from = described.get(p.practice) ?? p;
  position.set(p.practice, rows.length);
  rows.push([p.practice, from.name, levelOf(from), tagsOf(from)]);
}
// One problem per line, so a change to one shows as one changed line.
put(join(data, "problems.json"), `[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`);

for (const { file, raw } of sheets) {
  const all = problemsOf(raw);
  all.forEach((p, i) => {
    if (p.n !== i + 1) throw new Error(`${file}: problem numbers must run 1, 2, 3, … (found ${p.n} at place ${i + 1})`);
  });
  // A sheet that gives no levels or tags at all says so once, rather than on every problem.
  const levels = all.some((p) => levelOf(p) !== null);
  const tags = all.some((p) => tagsOf(p).length);

  const reference = (p) => {
    const level = levelOf(p);
    if (!p.practice) return { name: p.name, ...(level !== null && { level }), ...(tagsOf(p).length && { tags: p.tags }) };
    const at = position.get(p.practice);
    const [, name, rowLevel, rowTags] = rows[at];
    const own = {};
    if (p.name !== name) own.name = p.name;
    if (levels && level !== rowLevel) own.level = level;
    if (tags && !sameTags(tagsOf(p), rowTags)) own.tags = tagsOf(p);
    return Object.keys(own).length ? [at, own] : at;
  };

  putJson(join(dir, "core", file), {
    levels,
    tags,
    steps: raw.steps.map((st) => ({
      n: st.n,
      title: st.title,
      sections: st.sections.map((sec) => ({ title: sec.title, problems: sec.problems.map(reference) })),
    })),
  });

  const links = {};
  for (const p of all) {
    const l = {};
    for (const k of LINK_FIELDS) if (p[k] !== undefined && p[k] !== null && p[k] !== false) l[k] = p[k];
    if (Object.keys(l).length) links[p.n] = l;
  }
  putJson(join(dir, "links", file), links);
}

putJson(join(data, "companies", "core.json"), {
  source: companies.source,
  updated: companies.updated,
  companies: companies.companies.map((c) => ({
    id: c.id,
    name: c.name,
    problems: c.problems.map((p) => position.get(p.practice)),
  })),
});
putJson(
  join(data, "companies", "index.json"),
  companies.companies.map((c) => ({ id: c.id, name: c.name, count: c.problems.length })),
);

if (stale.length) {
  console.error(`Out of date (run node scripts/split-sheets.mjs):\n  ${stale.join("\n  ")}`);
  process.exit(1);
}
