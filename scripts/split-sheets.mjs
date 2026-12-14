#!/usr/bin/env node
/**
 * Split each sheet in data/sheets/*.json into the two files the app imports:
 *
 *   data/sheets/core/<id>.json   what every page needs to know about every problem (name, level,
 *                                tags, practice link, place in the sheet). Bundled with the app.
 *   data/sheets/links/<id>.json  the article, archive and video links, by problem number. Only the
 *                                problem tables show them, so each sheet's file loads on demand.
 *
 * Most of a sheet's bytes are links (A2Z: ~70%), and every page used to parse all of them for every
 * sheet. Runs before `next dev` and `next build`; the output is committed so a fresh checkout
 * type-checks without running it. Keep the field lists in step with RawSheet and Links in lib/.
 *
 * usage: node scripts/split-sheets.mjs [--check]   (--check: fail if the output is out of date)
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "sheets");
const check = process.argv.includes("--check");

const CORE_FIELDS = ["n", "name", "difficulty", "rating", "tags", "practice"];
const LINK_FIELDS = ["article", "articleKind", "articleArchive", "articleRelated", "video"];

const stale = [];
function put(path, data) {
  const text = JSON.stringify(data) + "\n";
  if (existsSync(path) && readFileSync(path, "utf8") === text) return;
  if (check) return stale.push(path);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

for (const file of readdirSync(dir)) {
  if (!/^[a-z0-9-]+\.json$/.test(file)) continue; // not striver-a2z.overrides.json etc.
  const raw = JSON.parse(readFileSync(join(dir, file), "utf8"));
  if (!Array.isArray(raw.steps)) continue;
  const links = {};
  const core = {
    steps: raw.steps.map((st) => ({
      n: st.n,
      title: st.title,
      sections: st.sections.map((sec) => ({
        title: sec.title,
        problems: sec.problems.map((p) => {
          const out = {};
          for (const k of CORE_FIELDS) if (p[k] !== undefined && p[k] !== null) out[k] = p[k];
          if (!("practice" in out)) out.practice = null;
          const l = {};
          for (const k of LINK_FIELDS) if (p[k] !== undefined && p[k] !== null && p[k] !== false) l[k] = p[k];
          if (Object.keys(l).length) links[p.n] = l;
          return out;
        }),
      })),
    })),
  };
  put(join(dir, "core", file), core);
  put(join(dir, "links", file), links);
}

if (stale.length) {
  console.error(`Out of date (run node scripts/split-sheets.mjs):\n  ${stale.join("\n  ")}`);
  process.exit(1);
}
