# Style notes

Derived from `docs/designs/template.html`; every value below exists in
`tokens/colors_and_type.css`.

## Idea

A transcript is an editorial document with machine evidence embedded in it.
The reading column is set like an article (serif, 780px, generous leading);
every tool artifact is framed as a quiet card with a mono header. Color is
used as a legend, never as decoration.

## Color

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--surface-page` | `#f2f4f7` | `#0e141b` | page, card interior, diff gutter |
| `--surface-panel` | `#e8ecf1` | `#131b24` | rail, topbar input, user bubble, card header |
| `--surface-code` | `#e3e8ee` | `#17212c` | hunk band, empty split cell |
| `--text-primary` | `#1c2430` | `#dbe3ee` | prose, file names |
| `--text-secondary` | `#5d6b7c` | `#8696aa` | meta, line numbers, captions |
| `--border-subtle` | `#d3dae4` | `#233040` | every 1px rule |
| `--accent-action` | `#2f54d6` | `#86a2ff` | focus ring, active outline item, pressed toggle |
| `--event-reasoning` | `#6a45e0` | `#a894ff` | reasoning rule, summary, tick |
| `--event-tool` | `#4a6a8a` | `#8fb0d0` | tool name, tick, spacing spec |
| `--event-diff` | `#1f8a4c` | `#6fd69a` | diff tick, non-text success |
| `--event-terminal` | `#b7791f` | `#f0b44c` | terminal tick |
| `--status-ok-text` | `#17703d` | `#6fd69a` | success text (“selesai”, counts) |
| `--surface-add` / `--text-add` | `#dcf2e3` / `#12502a` | `#12301f` / `#8ee3a6` | added lines |
| `--surface-delete` / `--text-delete` | `#fadfdf` / `#7a1b1b` | `#3a1618` / `#f2a0a0` | removed lines |
| `--status-fail` | `#7a1b1b` | `#f2a0a0` | failing status, `-n` counts |

Terminal palette is theme-independent: `#0b1118` background, `#cfd8e3` text,
`#6fd69a` prompt/success, `#ff7b7b` error, `#f0c060` warning, `#6f7f93` dim,
`#7fb2ff` info, `#ffffff` command.

Measured contrast (light): primary/page **14.18**, secondary/panel **4.59**,
reasoning/panel **5.00**, tool/panel **4.76**, success text/panel **5.17**,
add text/surface **8.09**, delete text/surface **8.34**. The source success
green `#1f8a4c` is 3.97:1 on paper, so it is kept for ticks only and text uses
`#17703d`. Dark values all pass (6.1–14.3:1).

## Type

| Token | Spec | Where |
| --- | --- | --- |
| `--type-title` | Newsreader 600 · 1.1rem/1.3 | rail title |
| `--type-body` | Newsreader 400 · 17px/1.6 | requests, prose, reasoning body |
| `--type-body-strong` | Newsreader 600 · 17px/1.6 | user bubble, request |
| `--type-ui` | Newsreader 400 · 14px/1.45 | rail outline, labels |
| `--type-ui-mono` | JetBrains Mono 400 · 14px/1.2 | search field |
| `--type-meta` | JetBrains Mono 400 · 13px/1.2 | card headers, file list, footer, topbar buttons |
| `--type-heading` | JetBrains Mono 600 · 13px/1 | rail section headings |
| `--type-code` | JetBrains Mono 400 · 13px/1.55 | diffs, terminal |
| `--type-micro` | JetBrains Mono 400 · 12px/1.2 | timestamps, `kbd` |
| `--type-micro-strong` | JetBrains Mono 600 · 12px/1 | status pill, stat |

Newsreader optical sizing is left on. Reasoning is italic; the mockup never
loads an italic file, so the browser synthesizes it — keep that unless a real
italic subset is approved. The pair is deliberately high-contrast: book serif
for reading, mechanical mono for evidence.

## Layout

```
body:  grid 290px | minmax(0,1fr)
rail:  sticky, 100vh, padding 20px 16px, border-right 1px
doc:   max-width 780px, centered, padding 24px 20px 64px
turn:  padding 22.4px 0, border-bottom 1px
topbar: sticky, z 5, padding 9.6px 20px, 1px bottom rule
scroll-padding-top: 72px   (sticky topbar)
```

Spacing is a 2.4px-derived scale (`--space-1` … `--space-17`). Use the nearest
step; do not introduce 7px or 18px. Common pairs: 8px inside cards, 16px
between blocks, 22.4px between turns, 64px at the page end.

Radii: 4 (kbd, file hover), 6 (outline item right side), 8 (buttons, input),
10 (tool card), 12 (user bubble), 99 (status pill). Borders are always 1px
`--border-subtle`; there is no elevation shadow except the mobile scrim.

## Components

**Rail.** Title, meta line, four sections. Outline items are full-width
buttons with a 3px transparent left border; active gets accent border + line
background. Each item ends with the tick strip: 14×5px, 3px gap, 2px radius,
one bar per event in order. Filter rows are checkbox + colored `■` + label.
File rows link to the first diff for that file and show aggregate `+n -n`.

**Topbar.** Menu (mobile only), search, count, split toggle, theme. Search
dims non-matching turns to `opacity:.25` and reports `N turn cocok`; it does
not remove them. Split and theme are `aria-pressed` toggles for split only.

**Turn.** User bubble first (panel, radius 12, 600 serif, 12px mono
`Kamu, 14:02` caption), then events. The last turn carries the summary line.

**Reasoning.** `details` open/closed; 3px violet left rule, 14.4px padding,
muted italic body, 13px mono violet summary. Collapsed for past decisions,
open for the reasoning that explains the answer.

**Tool card.** Header on `--surface-panel`: glyph, action name (tool color),
target path, spacer, optional `+n -n`, optional copy button, status pill,
duration. Body is a diff or a terminal; the card clips them at radius 10.

**Diff.** Unified is a 4-column grid: old number `3.2em`, new number `3.2em`,
sign `1.6em`, code `1fr`. Line height 1.55, row min-height 1.55em. Gutter
numbers are `position:sticky; left:0`, sign at `6.4em`; row backgrounds match
add/delete/context. Hunk rows are a full-bleed `--surface-code` band whose
label sticks at the visible left edge (`max-width:100cqw`). Split mode is two
`.pane`s with a divider, each scrolling horizontally, scrollLeft mirrored.
`--w` equalizes the scroll width. Empty side cells use `.c.e`.

**Terminal.** Always dark, no radius of its own. Classes: `.p` prompt, `.g`
success, `.r1` error, `.y` warning, `.d` dim, `.b` info, `.cmd` command in 600
white. Output is plain text split into these semantic spans at render time.

**Summary.** 13px mono, muted, 32px above: duration plus input/output tokens.

## States & motion

- Hover exists only on rail outline items and file links (line background).
- Focus is `outline:2px solid var(--accent-action); outline-offset:2px`,
  `:focus-visible` only.
- Active nav is `aria-current="true"`; pressed toggles use `aria-pressed` and
  accent border/text.
- Search mismatch: `.turn.dim { opacity:.25 }`.
- No transitions or animations. Smooth scrolling only when
  `prefers-reduced-motion: no-preference`. The copy button label resets after
  1.2s; theme changes are instant.

## Responsive

Single breakpoint: 860px.

- Body becomes one column; rail becomes `position:fixed`, width
  `min(86vw,320px)`, translated off-canvas, slides in with `.open` and a
  `0 0 0 100vmax rgba(0,0,0,.4)` scrim. Menu button appears.
- The drawer closes on scrim click, on `Escape`, and after following an
  outline/file link; while closed it is `inert` so it leaves the tab order.
- Rail top padding adds `env(safe-area-inset-top)`.
- Topbar wraps: menu + search stay on row one, action group right-aligns on
  row two. This is the one layout change from the mockup (see README).
- Diffs keep horizontal scroll; the page itself must not scroll sideways.

## Accessibility

Keyboard: `j`/`k` next/previous turn, `r` expand/collapse all reasoning, `d`
unified/split, `t` theme, `/` focus search, `Escape` blur search. Focus ring is
never removed. The rail has `aria-label="Navigasi sesi"`; search and menu have
labels; line numbers are `user-select:none`.

Known gaps carried over from the mockup, to fix only with approval:

- the search result count is visual only (needs `aria-live`);
- diffs are divs, not a table, so no row/column semantics for screen readers;
- success/fail counts are distinguished by color and sign, which is sufficient
  for `+`/`-` but not for the `selesai`/`exit` pills (they carry text, so OK).

## Iconography

No icon font, no SVG set. Four unicode glyphs only: 📖 read, ✎ edit, ▶ run,
■ swatch. They are text, sized by the card header (13px mono), and must not be
replaced with emoji variants. No logo or imagery is part of the system.
