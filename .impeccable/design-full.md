---
name: all-AC
description: Every DSA problem you've solved, across every sheet and platform. Tick once, it counts everywhere.
colors:
  night-ground: "#0b0a08"
  ember-panel: "#12100c"
  ember-tint: "#1b170f"
  hairline: "#26221c"
  hairline-strong: "#3a352c"
  bone: "#e9e3d5"
  bone-dim: "#948d80"
  bone-faint: "#837c6f"
  ash-off: "#5f594e"
  dot-off: "#3d3830"
  dot-hover: "#4a443a"
  control-edge: "#6b6458"
  flash: "#fff4d6"
  verdict-amber: "#f2a516"
  easy-green: "#8f9e6a"
  medium-rust: "#ea7043"
  hard-red: "#d6505a"
  error-flare: "#ff7a59"
typography:
  display:
    fontFamily: "Departure Mono, ui-monospace, monospace"
    fontSize: "77px"
    fontWeight: 400
    lineHeight: 0.9
    letterSpacing: "-0.01em"
  stat:
    fontFamily: "Departure Mono, ui-monospace, monospace"
    fontSize: "33px"
    fontWeight: 400
    lineHeight: 1.1
    fontFeature: "\"tnum\""
  headline:
    fontFamily: "Departure Mono, ui-monospace, monospace"
    fontSize: "22px"
    fontWeight: 400
    lineHeight: 1.2
  title:
    fontFamily: "Departure Mono, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.3
  body:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.55
  body-strong:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.55
  small:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.55
  display-narrow:
    fontFamily: "Departure Mono, ui-monospace, monospace"
    fontSize: "55px"
    fontWeight: 400
    lineHeight: 0.9
  headline-narrow:
    fontFamily: "Departure Mono, ui-monospace, monospace"
    fontSize: "28px"
    fontWeight: 400
    lineHeight: 1.15
  brand-narrow:
    fontFamily: "Departure Mono, ui-monospace, monospace"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.2
  ui:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Departure Mono, ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.14em"
rounded:
  none: "0px"
spacing:
  hair: "3px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "22px"
  2xl: "40px"
  gutter: "40px"
  gutter-mobile: "16px"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    rounded: "{rounded.none}"
    padding: "6px 12px"
  button-hover:
    textColor: "{colors.verdict-amber}"
  button-danger:
    textColor: "{colors.error-flare}"
    rounded: "{rounded.none}"
    padding: "6px 12px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.bone-dim}"
    rounded: "{rounded.none}"
    padding: "3px 9px"
  chip-due:
    textColor: "{colors.verdict-amber}"
    rounded: "{rounded.none}"
    padding: "3px 9px"
  chip-due-hover:
    backgroundColor: "{colors.verdict-amber}"
    textColor: "{colors.night-ground}"
  segmented-on:
    backgroundColor: "{colors.ember-tint}"
    textColor: "{colors.verdict-amber}"
    padding: "5px 11px"
  tick:
    backgroundColor: "transparent"
    rounded: "{rounded.none}"
    size: "18px"
  tick-on:
    backgroundColor: "{colors.verdict-amber}"
    textColor: "{colors.night-ground}"
    size: "18px"
  dot:
    backgroundColor: "{colors.dot-off}"
    rounded: "{rounded.none}"
    size: "7px"
  dot-solved:
    backgroundColor: "{colors.verdict-amber}"
    size: "7px"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    rounded: "{rounded.none}"
    padding: "6px 10px"
  popover:
    backgroundColor: "{colors.ember-panel}"
    textColor: "{colors.bone}"
    rounded: "{rounded.none}"
  nav-link:
    textColor: "{colors.bone-dim}"
    padding: "6px 12px"
  nav-link-active:
    textColor: "{colors.verdict-amber}"
  count-badge:
    backgroundColor: "{colors.verdict-amber}"
    textColor: "{colors.night-ground}"
    typography: "{typography.label}"
    padding: "3px 4px 2px"
---

# Design System: all-AC

## Overview

**Creative North Star: "The Lit Field"**

Problems are counted in square marks (a dot is one, a bar ten, a square a hundred), and solving one lights its mark. Standing in a sheet is read from the light in the field, not from a percentage or a progress bar: a step that is done glows as a solid amber row, and a step with gaps shows them as dark holes. The rest of the interface exists to get the user to that field, let them light one more dot, and get out of the way.

The mood is quiet, terse and nocturnal. It is used late, between problems, with LeetCode or Codeforces open in the next window, so the ground is a warm near-black and nothing moves unless the user just did something. Copy is lowercase and clipped like terminal rows; labels say what a control does and stop. One amber lamp carries every meaning that matters (solved, selected, act here), and everything else stays in bone and ash so that the lamp keeps its meaning.

It rejects the category default of a grid of rounded cards with progress bars and percentage rings, the endless accordion of steps, and the bright SaaS dashboard. It also rejects terminal costume for its own sake: monospace is here because the content is data (counts, numbers, problem rows), not to look technical.

**Key Characteristics:**
- Counting marks (square 100, bar 10, dot 1) that light as problems are solved, one row per step, as the signature surface.
- A single accent: Verdict Amber means solved, selected or "act here", and nothing else.
- A pixel display face for counts and headings, and a quiet mono for data rows.
- Zero radius, 1px hairlines, and depth from tone rather than shadow.
- Lowercase, terse labels; numbers use tabular figures and are zero-padded where they count.

## Colors

A warm near-black ground with bone ink and one amber lamp; green, rust and red appear only for easy, medium and hard problems.

### Primary
- **Verdict Amber** (#f2a516): solved dots and ticks, the selected filter, the active view, due counts, the "mark revised" call to action, focus rings, text selection and the caret. Text on an amber fill is always Night Ground.

### Secondary
- **Easy Green** (#8f9e6a, 6.9:1 on Night Ground): the "easy" difficulty label and count, and nothing else.
- **Medium Rust** (#ea7043): the "medium" difficulty label and count, and nothing else.
- **Hard Red** (#d6505a, 4.9:1 on Night Ground): the "hard" difficulty label and count, and nothing else.
- **Error Flare** (#ff7a59): destructive buttons (reset, erase), error notes, the remove-on-hover state and the sync-error dot.

### Neutral
- **Night Ground** (#0b0a08): page background and the ink on amber fills.
- **Ember Panel** (#12100c): popovers, the off-sheet panel, confirm boxes and table-row hover.
- **Ember Tint** (#1b170f): selected rows (map step, highlighted problem, active list option) and the "on" segment.
- **Hairline** (#26221c): row rules and quiet borders.
- **Hairline Strong** (#3a352c): table-header rules, input and button borders, popover borders and the scrollbar thumb.
- **Bone** (#e9e3d5): primary text.
- **Bone Dim** (#948d80): secondary text, labels and inactive nav (6.0:1 on Night Ground).
- **Bone Faint** (#837c6f): the smallest readable text: problem numbers, step indices, subtitles and revisit stages (4.8:1 on Night Ground; never go darker for text).
- **Ash Off** (#5f594e): disabled controls only (dead links, disabled buttons and nav before a sheet is picked). Never for text the user must read.
- **Dot Off / Dot Hover** (#3d3830 / #4a443a): unlit dots, and unlit dots inside a hovered or selected map row. Dot Off also draws the zero padding of counts ("022"), so the column keeps its width while the real number leads.
- **Control Edge** (#6b6458): the border of controls you act on, the unticked tick and text inputs, at 3.4:1 on Night Ground. Hairlines stay for structure only.
- **Flash** (#fff4d6): the first frame of a dot lighting up (700ms), nothing else.

### Named Rules
**The One Lamp Rule.** Amber means solved, selected or "act here". If something is amber, it must be one of those three; decorative amber is forbidden, so that a glance at the field reads true. The brand marks (the logo's lit dots and the footer's pixel heart) are the only exception.

**The Difficulty Color Rule.** Easy Green, Medium Rust and Hard Red mark easy, medium and hard problems, nothing else. Errors use Error Flare; difficulty is never amber, so a glance at amber reads as solved or "act here".

## Typography

**Display Font:** Departure Mono (self-hosted via @fontsource, falling back to ui-monospace), a pixel face whose square glyphs share the dot field's grid.
**Body Font:** Geist Mono (falling back to ui-monospace, SFMono-Regular, Menlo), a calm mono for rows of data where columns of numbers must line up.

### Hierarchy
- **Display** (400, 77px, line-height 0.9, tracking -0.01em; 55px under 760px): the one big solved count on the map.
- **Stat** (400, 33px, line-height 1.1, tabular; 22px under 760px): per-difficulty counts and revise-due in the standing strip.
- **Headline** (400, 22px, line-height 1.2): page titles, the selected step's title and section headings.
- **Title** (400, 14px, line-height 1.3): names in lists, such as sheet names in the picker and the signed-in user.
- **Body** (400, 13px, line-height 1.55): everything else; problem names step up to 500.
- Under 760px the display count drops to 55px, stats to 22px, the brand to 18px and the tutorial title to 28px.
- **UI** (400, 12px): map rows, segmented filters, chips, footers, group rows and other compact controls.
- **Small** (400, 11px): sub-lines under a name ("also in neetcode 150"), finder hints and footers.
- **Label** (Departure Mono 400, 11px, tracking 0.14em, uppercase): table headers, standing labels and log day headers. This is the only uppercase in the product.

### Named Rules
**The Pixel For Counts Rule.** Departure Mono sets counts, headings and labels; rows of problems are always Geist Mono. Never set a paragraph in the pixel face.

**The Tabular Rule.** Any number that changes or sits in a column uses tabular figures, and counts that sit side by side are zero-padded to the same width (05, 18).

## Layout

The layout is full-bleed with a 40px side gutter (16px under 760px) rather than a centered column, because the dot field should use the width it has. The page stacks a sticky top bar, the standing strip, the full-width dot map, and then the selected step's table. Spacing stays tight inside groups (3px between dots, 6 to 8px within controls, 12px between related controls) and opens up between bands (18 to 28px around the standing strip and section heads, 36px between blocks on revise).

Breakpoints: at 1100px the top bar wraps and the log's two columns stack; at 760px the gutter drops to 16px, the views move to a bottom tab bar (four equal 52px tabs, fixed, hidden while an input has focus) and the top bar drops to two rows (brand and search, then sheet and account) and stops sticking, the problem table becomes stacked rows and map rows move their dots to a second line. Paragraphs are capped at 60 to 88ch. Table headers stick under the top bar only above 1100px, where the bar is one row (67px).

## Elevation & Depth

The interface is flat. Depth comes from tone: Night Ground, then Ember Panel, then Ember Tint, separated by 1px hairlines. The only shadow belongs to things that float above the page (the sheet picker, search results and the account panel).

**Shadow Vocabulary**
- **Popover lift** (`0 16px 40px rgb(0 0 0 / 0.55)`): sheet picker, finder results and account panel. Nothing else casts a shadow.

### Named Rules
**The Flat Page Rule.** Anything that sits in the page is flat; only things that float over it lift. A card with a shadow inside the page is wrong.

## Shapes

All corners are square (0 radius), to match the dot field and the pixel type. Edges are 1px hairlines, Hairline for row rules and Hairline Strong for control borders. A full border marks a control or a panel; there are no single-side accent bars.

The square dot is the recurring form: the counting marks (4px dot, 4×16px bar, 16px square), the 7px dot of the tutorial's steps and days, the 4px cells of the 3×3 logo mark (eight lit, the ninth still to do), the 8px cells of the loader that light one at a time, and the 7px sync-status dot. A revise-due dot is an amber outline (1.5px inset) rather than a fill.

## Components

### Step Map (signature)
The whole sheet at once: one button per step showing a zero-padded index, step name, the step's problems as counting marks and a solved/total count. Solved marks come first, then due ones, then what's left. Hovering a row tints it Ember Panel and lifts unlit marks to Dot Hover; the selected row is Ember Tint with an amber `>` before its name; a complete step's count turns amber. When a problem is solved, its row's last lit mark flashes from 2.6× scale and pale gold back to rest (700ms, exponential ease-out).

### Counting Marks
How every list of problems is drawn, from a 7-problem step to Google's 2,289: a 16px square is 100 problems, a 4×16px bar is 10 and a 4px dot is 1 (dots stack three high). Solved marks are Verdict Amber, due ones an amber outline, the rest Dot Off, and together they add up to the exact counts beside them. They say how many are solved, not which. Used by the step map, the companies list, the log's sheets and the tutorial; a key goes with them on the map and companies pages.

### Buttons
Square, transparent and outlined in Hairline Strong, with 6px 12px padding and an optional 13px Lucide icon. On hover the border and text turn amber; pressing fills Ember Tint. Danger buttons use Error Flare text. When disabled they drop to Ash Off with a Hairline border and a not-allowed cursor. Focus shows a 1px amber outline, offset 2px.

### Chips
Smaller outlined buttons (3px 9px, 12px text) for per-row actions. The "revisit" offer is borderless and Bone Faint until its row is hovered on a pointer device (always outlined on touch). "Mark revised" is the due variant: amber outline and text, filling solid amber with Night Ground text on hover. A scheduled revisit shows as borderless "in 3d 1/3".

A company's topics are chips too: name, then a Small count that follows the other filters. The open one has an amber border and text on Ember Tint. Twelve show (six on phones), and "all N topics" opens the rest in a short scrolling box.

### Segmented Filters
Joined, square buttons in a Hairline frame with Hairline dividers. The on segment is Ember Tint with amber text, and the focus ring sits inside the segment.

### Tick
An 18px square with a Control Edge border. When solved it fills amber with a Night Ground check. Its border goes amber on hover, it scales to 0.88 when pressed, and its hit area grows to 40px on touch.

### Inputs
Transparent, square fields with a Control Edge border, Bone Dim placeholder and an amber caret. The border turns amber while focused. The finder input sits inside a bordered box with a search icon and a `/` key hint, which is hidden on touch. It finds companies as well as problems: a company's row says "company" where a problem's has its number.

### Navigation
Lowercase text links in Bone Dim that turn Bone on hover. The top bar holds where problems come from (sheets, companies), then, past a Hairline Strong rule, the views over everything solved (revise, log). There is only ever one bar: what is open within sheets or companies is said by the page's heading. On the sheet pages the heading is the sheet's name with a boxed chevron, which opens the sheet picker, then map and problems as a segmented switch; on a company's page it is "← companies / name". The active view is amber with a `>` prompt drawn in the link's padding, so the other links never shift. The revise link carries an amber count badge (pixel type, zero-padded). Under 760px the top-bar links become a bottom tab bar of four tabs; the active tab is amber with a 2px amber line on the bar's top edge instead of the `>`. Before a sheet is picked, sheet views show Ash Off and are inert.

### Pager
Lists of problems run 50 to a page: previous, page numbers and next, centred under the table in UI text. The open page is amber on Ember Tint with a Hairline Strong border; past seven pages the middle ones fold into "…". Under 760px previous and next are arrows only.


### Popovers
The sheet picker, finder results and account panel: Ember Panel with a Hairline Strong border and the popover lift. Rows are separated by Hairlines, the active option is Ember Tint, and a footer gives the keyboard hints in Small text.

### Footer
A quiet closing line on every page, above a Hairline rule: "made with [pixel heart] by brokenCart" on the left and the GitHub mark with "all-AC on GitHub" on the right, in 12px Bone Dim with Bone links that turn amber on hover. The heart is a 7×6 grid of 2px amber squares with a 1px bone glint, drawn like the logo; it stacks under 760px.

### Problem Table
Uppercase Label headers over a Hairline Strong rule, with rows on Hairline rules. Rows are grouped by section with a solved/total count. Rows tint Ember Panel on hover, and a highlighted (jumped-to) row is Ember Tint. Under 760px each row becomes a stacked grid: tick, name, level and revisit, then links.

## Do's and Don'ts

### Do:
- **Do** keep Verdict Amber (#f2a516) for solved, selected and "act here" only.
- **Do** use square corners everywhere (0 radius) and 1px hairlines (#26221c, #3a352c) for structure.
- **Do** set counts and headings in Departure Mono and data rows in Geist Mono 13px, with tabular figures on every number in a column.
- **Do** write labels lowercase and terse; the only uppercase is the 11px tracked Label style.
- **Do** keep readable text at Bone Faint (#837c6f) or brighter, and use Ash Off (#5f594e) only for disabled controls.
- **Do** show standing as counting marks (square 100, bar 10, dot 1), lit where solved; a new view that summarizes progress should use them, not a progress bar or percentage.
- **Do** give floating panels the one popover shadow (`0 16px 40px rgb(0 0 0 / 0.55)`) and keep everything in the page flat.

### Don't:
- **Don't** build a grid of rounded cards with progress bars, percentage rings or sparklines; that is the category default this product rejects.
- **Don't** add a second accent color, gradient text or decorative amber.
- **Don't** use Easy Green (#8f9e6a), Medium Rust (#ea7043) or Hard Red (#d6505a) for anything except difficulty.
- **Don't** round corners or put a colored bar down one side of a box.
- **Don't** use emoji or unicode glyphs as icons; icons are Lucide at 12 to 14px with a 1.75 stroke.
- **Don't** animate for decoration; motion happens only when the user changes something (a dot lighting up, a chevron turning, a loader filling).
