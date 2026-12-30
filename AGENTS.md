# AGENTS.md

**all-AC** is a Next.js (App Router) DSA problem tracker built around one rule: problems are the unit, sheets are views — tick a problem once and it counts in every sheet that lists it.

Before making product or UI changes, read:
- `PRODUCT.md` — product scope, users, positioning, and principles
- `DESIGN.md` — visual tokens and hard UI rules (see `.impeccable/design-full.md` for component detail)
- `README.md` — local setup, Supabase configuration, and sheet rebuild commands

## Commands & Verification

There is no test suite or linter configured. Verify changes with:

```sh
npx tsc --noEmit
node scripts/split-sheets.mjs --check
npm run build
```

- `npm run dev` and `npm run build` both run `node scripts/split-sheets.mjs` before Next.js.
- Data rebuild scripts in `scripts/` use Python in isolated mode (`python3 -I ...`; see `README.md`).

## Architecture & Invariants

### Sheet Data Pipeline
- Source sheets live in `data/sheets/*.json` and are **not** imported directly by the app.
- `node scripts/split-sheets.mjs` turns them and `data/companies/lists.json` into:
  - `data/problems.json` — every problem once: practice link, name, level, tags (bundled on every page)
  - `data/sheets/core/<id>.json` — each sheet's steps as positions in `problems.json`, plus any name, level or tags the sheet gives differently (bundled on every page)
  - `data/sheets/links/<id>.json` — article, archive, and video links (lazy-loaded per sheet by `lib/links.ts`)
  - `data/companies/core.json` — each company's problems as positions in `problems.json`
  - `data/companies/index.json` — each company's name and problem count, for search (bundled on every page)
- Whenever you add or edit a sheet JSON or the company lists, run `node scripts/split-sheets.mjs` and **commit all of its updated output** along with the source JSON.
- Keep the formats it writes aligned with `ProblemRow`, `RawSheet` and `Links` in `lib/sheet.ts`.
- Companies (`lib/companies.ts`) are a view, not sheets. Import that module from `app/companies/` only, so other pages don't load the lists; elsewhere use `lib/companyIndex.ts` (names and counts only). Problems only companies list have `sheetId: ""`: check `onSheet(p)` before using a problem's sheet, step or number, and link to it with `problemHref(p)`.
- To add a sheet: place `data/sheets/<file>.json`, run `node scripts/split-sheets.mjs`, import its `core/` file in `lib/sheet.ts`, and register it in `SHEETS` with a dynamic `import()` for its `links/` file.

### Persisted Keys (Do Not Break User Data)
- Never rename `STORAGE_KEY` (`"dsa-tracker:v1"` in `lib/storageKey.ts`) or existing sheet `id`s in `lib/sheet.ts` (`a2z`, `nc150`, `babbar450`, `cses`, `cp31`, `atcoder-dp`, `cf-edu-itmo`, `a2oj`, `cf-edu-community`, `a2oj-extra`).
- Progress is keyed by canonical problem key (`<platform>:<slug>` from `lib/platforms.ts`, with intra-sheet duplicate-link disambiguation in `assignKeys` in `lib/sheet.ts`, falling back to `<sheetId>:<n>`). Do not change key derivation without preserving migration support (`LEGACY_KEYS` in `lib/store.ts`).

### Client State, Undo & Sync
- Progress lives in `lib/store.ts` (`useSyncExternalStore` backed by `localStorage`). Do not add Redux, Zustand, or React Context state layers.
- Cross-device sync (`lib/sync.ts`) merges problem by problem via `mergeStates` (last-write-wins using `changedAt`, `removed`, `cut`, and `clearedAt`). Any new state mutation must stamp `changedAt` / removal markers through the existing helpers (`withEntry`, `withoutEntry`, `restamp`) and keep `fingerprint()` accurate.
- Destructive changes use `setUndoable` (`UNDO_MS = 8000`); sync intentionally holds pushes until the undo window lapses so undone removals are never uploaded.
- **Keep `@supabase/supabase-js` dynamically imported** inside `lib/sync.ts`. Never add a static top-level import — visitors without accounts must not download it.
- Accounts are optional: when `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset (`accountsEnabled === false`), the app must run cleanly browser-only with no sign-in UI.
- Database tables, RLS policies, and RPCs (such as `delete_my_account`) live in `supabase/schema.sql`.

### Routing & Hydration Gate
- `app/layout.tsx` sets `data-booting` inline and `FirstRunGate` (`components/FirstSheet.tsx`) hides progress-dependent views until client hydration reads `localStorage` (showing `Welcome` on first run unless a `?sheet=<id>` param is present).
- If you add a new route under `app/`, check whether it belongs in `SHEETLESS_PATHS` (accessible before picking a sheet) or `STATIC_PATHS` (statically rendered for crawlers without reading progress, like `/privacy` and `/terms`).

## UI & Styling Conventions

- Styling is plain CSS in `app/globals.css` using `:root` custom properties (`--bg`, `--ink`, `--amber`, `--hard`, etc.). Do **not** add Tailwind, CSS modules, or a UI component library.
- Enforce `DESIGN.md` strictly:
  - Dark terminal aesthetic ("The Lit Field"): `0px` border radius everywhere, 1px hairlines, flat page surfaces (only floating popovers lift).
  - Typography: `Departure Mono` (`--font-pixel`) for counts, headings, and labels; `Geist Mono` (`--font-mono`, 13px) for problem rows and body copy. Use tabular figures (`tnum`) and zero-padded side-by-side counts (`components/Padded.tsx`).
  - Copy: lowercase and terse; uppercase is reserved for the 11px tracked label style.
  - Color roles: Verdict Amber (`--amber`, `#f2a516`) only for solved, selected, or active action; Easy Green (`--easy`, `#8f9e6a`), Medium Rust (`--medium`, `#ea7043`) and Hard Red (`--hard`, `#d6505a`) only for difficulty; readable text at `--faint` (`#837c6f`) or brighter (`--off` is for disabled controls only).
  - Icons & visuals: Lucide icons at 12–14px with `strokeWidth={1.75}` (no emoji or unicode glyphs as icons). Show progress as counting marks (`components/Marks.tsx`: square 100, bar 10, dot 1, lit where solved), never progress bars, percentage rings, or rounded card grids. No decorative animations.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
