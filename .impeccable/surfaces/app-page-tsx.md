---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

# Surface: tracker home (map + step detail)

- Scope: the app's main screen (`/`), plus the problems list, revise queue and log views it links to.
- Mode: Operate. Audience and job per PRODUCT.md; first need on open is "where do I stand".
- Data: Striver A2Z, 472 problems parsed from the user's xlsx (steps, sections, difficulty, article/video/practice links). Progress is the user's own, in localStorage; the empty state is real (0/472).
- Constraints: Next.js; binding mood board (black, bone pixel/mono type, single amber accent); standard web controls; spaced revisits at 3 / 7 / 21 days.
- Open decisions: more sheets later (data model supports dedupe by practice URL).

## Direction contract

THESIS: The whole sheet is visible at once as a field of dots, one per problem, one row per step; standing is read from the light, not from a percentage. Refuses the category default of a progress-bar card grid and an endless accordion.

OWN-WORLD: Near-black warm ground #0b0a08, bone ink #e9e3d5, single amber #f2a516 for solved/selected/action, rust #e46a3c for hard only. Pixel display face (Departure Mono, self-hosted) for counts and headings; Geist Mono for data rows. Hairline 1px rules, square 7px dots, zero radius, lowercase labels.

STORY: Opening, the user sees solved count and the dot field; they spot the thin rows, click a step, its problems open below with status, difficulty and links; one click marks solved (dot lights) or revised; due revisions are counted in the nav.

FIRST VIEWPORT: Top bar (brand, map/problems/revise/log, sheet select, log-solve). Standing strip: 72px pixel count n/472 with easy/medium/hard/revise-due. Full-width 18-row dot map. Below: selected step's table with status filters.

FORM: Dot map, dealt position 2 of 3 (grounded list index 4), seed:03939fad857f44bd. Signature move: the dot field; marking a problem lights its dot in the map.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
