---
name: session-export-design
description: Visual system for the DSH session-export HTML output. Use when generating, editing or reviewing the exported transcript page — tokens, component markup, copy rules, themes, and the diff/terminal anatomy.
---

# session-export design

A session transcript you can read a year later: a navigation rail, a 780px
reading column, event cards in the order they happened.

## Start here

- Tokens: `tokens/colors_and_type.css` (import this, never re-declare colors).
- Working screen: `ui-kit-session-export/index.html`.
- Component markup: `ui-kit-session-export/components/*.js` (plain DOM, no framework).
- Rules in prose: `brand/style-notes.md` and `brand/voice-and-tone.md`.

## Non-negotiables

1. Use `var(--…)` for every color, font, radius and spacing step. No hex in
   component CSS.
2. Newsreader for human prose; JetBrains Mono for machine output, labels,
   counts, commands, paths and status.
3. Event color is semantic: reasoning `--event-reasoning`, tool
   `--event-tool`, diff `--event-diff`, terminal `--event-terminal`.
4. Borders are 1px `--border-subtle`. No shadows except the mobile rail scrim.
5. The terminal block stays dark (`--surface-terminal`) in every theme.
6. UI copy is Indonesian, sentence case, calm. Code stays English.
7. One tick per event in the rail outline: 14×5px, 3px gap, 2px radius.
8. Escape every value from the session before it reaches the DOM. Terminal
   lines are text nodes with a class, never HTML.

## Markup contract

| Element | Class | Notes |
| --- | --- | --- |
| page shell | `.app` | `display:contents`; body is the 290px + 1fr grid |
| rail | `.rail` | sticky; `.open` on mobile; `#rail` id for the toggle |
| outline item | `.ol button` | `aria-current="true"` on the active turn; `.ticks` inside |
| filter | `.filters input[data-f]` | body class `hide-think|tool|diff|term` hides events |
| search | `.search` | `/` focuses, Escape blurs; dims non-matching turns |
| user turn | `.user` + `small` | `Kamu, 14:02`, then the request in 600 serif |
| reasoning | `details.think` | `data-ev="think"`, summary `Reasoning (N dtk)` |
| tool card | `.tool` | `data-ev` = tool / diff / term |
| card status | `.st.ok` / `.st.fail` | pill, 12px mono, border in currentColor |
| diff | `.diffbox` | `.split` toggles; `.dw`, `.r`, `.sp2`, `.pane`, `.c` |
| terminal | `pre.term` | spans `.p .g .r1 .y .d .b .cmd` |
| summary | `.sum` | duration and token totals, mono 13px |

Full anatomy and dimensions: `brand/style-notes.md`.

## Generate an export

1. Read the internal model (`dsh-session-export/1` in `PLAN.md`).
2. Escape text; map events to the cards above; skip empty events (do not emit
   an empty card).
3. Sort files by first appearance; aggregate `+add / -del` per file in the rail.
4. Build the outline from events in DOM order — never hard-code it.
5. Inline `tokens/colors_and_type.css`, `kit.css` and the font files (base64)
   for a single-file export; keep the same custom properties.
6. Keep the shortcut layer: `j k r d t /` and the 1.2s “Disalin” copy reset.

## Before shipping

- [ ] Light and dark both checked; terminal identical in both.
- [ ] 390px width: no horizontal page scroll, rail opens/closes, topbar usable.
- [ ] No raw HTML from tool output; all text escaped.
- [ ] Diff counts match the patch; sticky line numbers still aligned.
- [ ] Keyboard: focus ring visible, search Escape works, `r` toggles reasoning.
- [ ] Copy is Indonesian, sentence case, no exclamation marks.
