# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (user's choice). Data persists in the browser (localStorage) first, with optional Supabase accounts for cross-device sync (off when env vars are unset).

## Users

Three overlapping groups, all served by the same app:

- **Students before placements:** grinding curated sheets (Striver A2Z, NeetCode 150, Love Babbar 450, Blind 75) over months, usually at night, logging progress after each session.
- **Engineers switching jobs:** short focused evenings of interview prep, usually LeetCode plus one curated sheet; they want to know what is left and what to revise.
- **Competitive programmers:** Codeforces/AtCoder regulars who also work through sheets; they care about difficulty, topics, and volume.

The job: "I solved something — record it once, and know where I stand across every sheet and platform I'm using."

## Product Purpose

A tracker for DSA problems solved across multiple sheets and multiple platforms (LeetCode, Codeforces, GeeksforGeeks, AtCoder, CodeChef). Success means the user trusts one place to answer: what have I solved, how far am I in each sheet, what is next, and what needs revision.

## Positioning

Problems are the unit, sheets are views. One problem that appears in several sheets is ticked once and counts in every sheet that contains it (smart dedupe). Sheet-specific trackers make you tick the same "Two Sum" in four places; this one does not.

## Operating Context

- Used beside the platform tab (LeetCode/Codeforces open in another window), right after solving.
- Sessions are frequent and short: open, find problem, tick, maybe add a note or revision flag, close.
- Sheets are public curated lists people already know by name; platforms are where the problems live.

## Capabilities and Constraints

- Manual ticking; no platform sync in v1 (auto-sync from platforms is explicitly not built).
- Dedupe across sheets by canonical problem (platform + slug).
- Per-problem state: unsolved / solved / needs revision; optional note; solved date.
- Filter by sheet, platform, topic, difficulty, status; search by name or company.
- Ships ten curated sheets: Striver A2Z (472 problems), NeetCode 150 (150 problems), Love Babbar 450 (448 problems), CSES Problem Set (400 problems), CP-31 (372 problems), AtCoder Educational DP Contest (26 tasks), Codeforces EDU ITMO Academy (143 problems), A2OJ Ladders (11 Codeforces rating ladders of 100, 554 distinct problems), Codeforces EDU Community (58 problems), and A2OJ Extra (11 ladders of 200, 763 distinct problems).
- Companies page: 42 companies (all hire engineers in India), each opening every LeetCode problem it asks, most asked first, from a public list last updated December 2026. Its topics are tags: a row of them filters the list, and each problem names its own. Companies are a view over the same problems, not sheets: a tick there counts in every sheet and company that lists the problem.
- Built to grow (user-confirmed direction, 2026-12-13): more sheets and more trackers will be added over time. Sheets register in `lib/sheet.ts` from JSON files in `data/sheets/`; progress is keyed by canonical problem so new sheets inherit existing solves. What "trackers" covers beyond sheets (e.g. platform profiles, contest ratings, custom lists) is undecided.

## Brand Commitments

- Binding visual reference supplied by the user: a dark terminal-style mood board (black ground, warm off-white pixel/monospace type, single amber accent, terse lowercase terminal rows, dotted particle field). Attachment: `/home/yatharth/.t3/userdata/attachments/c2192df2-16c5-4007-8e5e-99bde4885360-9b25db62-9761-4388-9f0c-e363d03429df.png`.
- Name: **all-AC** (user-chosen 2026-12-13, restyled from "all ac" the same day): lowercase "all", hyphen, capital "AC", set in the pixel face. "AC" is the judge verdict for a fully accepted solution: the name is the goal state.
- Mark: a 3×3 field of square dots, eight lit amber and the last one unlit (`components/LogoMark`, `app/icon.svg`). It sits left of the wordmark; it is not used alone except as the favicon.

## Evidence on Hand

- No real user data, testimonials, or usage numbers. Do not invent them.
- Problem lists are built from public sources via `scripts/` and stored as JSON in `data/sheets/`.

## Product Principles

1. Record once, count everywhere.
2. Logging a solve takes one action from wherever the user is.
3. "Where do I stand" is answerable at a glance, per sheet and overall.
4. Revision is first-class, not an afterthought.
5. Respect focus: the tool is used between problems, it should never be the distraction.
