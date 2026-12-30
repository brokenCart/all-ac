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

<!-- impeccable:design-map -->
Name: all-AC
Colors: primary: verdict-amber #f2a516; secondary: easy-green #8f9e6a; secondary: medium-rust #ea7043; secondary: hard-red #d6505a; neutral: night-ground #0b0a08; secondary: error-flare #ff7a59; neutral: ember-panel #12100c; neutral: ember-tint #1b170f (+10 more in the sidecar)
Fonts: Departure Mono (display, stat, headline, title, label); Geist Mono (body, body-strong, small)
Type sizes: display 77px (55px under 760px), stat 33px (22px under 760px), headline 22px, title 14px, body 13px, body-strong 13px, ui 12px, small 11px, label 11px
Spacing: hair 3px, xs 6px, sm 8px, md 12px, lg 18px, xl 22px, 2xl 40px, gutter 40px, gutter-mobile 16px
Radius: none 0px
North Star: "The Lit Field"
Rules:
- The One Lamp Rule. Amber means solved, selected or "act here".
- The Difficulty Color Rule. Easy Green, Medium Rust and Hard Red mark easy, medium and hard problems, nothing else.
- The Pixel For Counts Rule. Departure Mono sets counts, headings and labels; rows of problems are always Geist Mono.
- The Tabular Rule. Any number that changes or sits in a column uses tabular figures, and counts that sit side by side are zero-padded to the same width (05, 18).
- The Flat Page Rule. Anything that sits in the page is flat; only things that float over it lift.
Elevation:
- Popover lift: 0 16px 40px rgb(0 0 0 / 0.55)
Don't:
- Don't build a grid of rounded cards with progress bars, percentage rings or sparklines; that is the category default this product rejects.
- Don't add a second accent color, gradient text or decorative amber.
- Don't use Easy Green (#8f9e6a), Medium Rust (#ea7043) or Hard Red (#d6505a) for anything except difficulty.
- Don't round corners or put a colored bar down one side of a box.
- Don't use emoji or unicode glyphs as icons; icons are Lucide at 12 to 14px with a 1.75 stroke.
- Don't animate for decoration; motion happens only when the user changes something (a mark lighting up, a chevron turning, a loader filling).
Do:
- Do keep Verdict Amber (#f2a516) for solved, selected and "act here" only.
- Do use square corners everywhere (0 radius) and 1px hairlines (#26221c, #3a352c) for structure; edges of controls you act on (tick, inputs) use Control Edge (#6b6458, 3:1).
- Do set counts and headings in Departure Mono and data rows in Geist Mono 13px, with tabular figures on every number in a column.
- Do write labels lowercase and terse; the only uppercase is the 11px tracked Label style.
- Do keep readable text at Bone Faint (#837c6f) or brighter, and use Ash Off (#5f594e) only for disabled controls.
- Do show standing as counting marks (square 100, bar 10, dot 1), lit where solved; a new view that summarizes progress should use them, not a progress bar or percentage.
- (+1 more)
Components (18): Step Map (signature), Buttons, Chips, Segmented Filters, Tick, Inputs, Navigation, Popovers, Footer, Problem Table, Dot Map Row, Button, Danger Button, Due Chip, Revisit Offer, Segmented Filter, Finder Input, Top Nav
Full: .impeccable/design-full.md (read a section when you need its detail)
