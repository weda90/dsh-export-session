# session-export · design system

The visual system for the HTML export produced by the DSH **session-export**
plugin: one session transcript, readable on desktop and phone, in light or
dark, with no runtime dependencies.

It is derived from the approved mockup at `docs/designs/template.html` — that
file is the visual source of truth. This folder turns it into reusable tokens,
documented rules and a working reference implementation.

## What it covers

- **One screen:** sticky navigation rail, transcript of turns, reasoning,
  tool cards, unified/split diffs, terminal output.
- **Two themes:** light and dark, following the OS unless the document pins
  `data-theme`.
- **Two widths:** desktop (rail + 780px reading column) and phone (off-canvas
  rail, wrapped topbar).
- **One language for UI:** Indonesian copy, English identifiers. See
  `brand/voice-and-tone.md`.

## Sources

| Source | Used for |
| --- | --- |
| `docs/designs/template.html` | colors, type, spacing, component anatomy, interactions |
| `PLAN.md` (repo root) | product constraints: self-contained HTML, zero runtime deps, three serializers |
| `AGENTS.md` | Indonesian UI copy, English code and identifiers |
| Google Fonts | Newsreader + JetBrains Mono, latin subsets vendored into `fonts/` |

## Index

```
session-export/
  SKILL.md                      portable skill marker and rules
  README.md                     this file
  tokens/colors_and_type.css    canonical tokens (raw + semantic)
  fonts/                        vendored woff2 + licensing notes
  assets/                       no logos, icons or imagery (see README)
  brand/voice-and-tone.md       copy rules, casing, numbers, glyphs
  brand/style-notes.md          color, type, layout, motion, a11y
  ui-kit-session-export/
    index.html                  the transcript screen, assembled and interactive
    foundations.html            swatches, type ramp, spacing, contrast
    kit.css                     component styles (tokens only)
    components/                 one component per file, plain ES modules
    data/                       sample session, exact patches and terminal lines
    app.js                      screen state: search, filters, split, keys
```

## Look at it

ES modules need HTTP, not `file://`:

```sh
cd <repo>
python3 -m http.server 8289
# http://localhost:8289/opendesign/design-systems/session-export/ui-kit-session-export/
```

## The five rules

1. **Two voices of type.** Prose the human reads is Newsreader. Anything the
   machine produced (paths, commands, counts, labels, status) is JetBrains Mono.
2. **Color encodes event type, not decoration.** Violet = reasoning, slate =
   tool action, green = diff, amber = terminal. Accent blue is only for focus
   and the active nav item.
3. **Borders, not shadows.** 1px hairlines and flat panels. The only shadow in
   the system is the mobile rail scrim.
4. **The tick strip is the event map.** One 14×5 bar per event, in order. No
   per-event icons.
5. **Terminal stays dark in both themes.** It is a substance, not a card.

## Fidelity notes

Matches the mockup except for four deliberate changes:

| Change | Why |
| --- | --- |
| `--status-ok-text` is `#17703d` in light (source `#1f8a4c`) | source green is 3.97:1 on paper, below AA for the 12px status pill; dark paper uses the source `#6fd69a` |
| Topbar wraps on phones, search keeps a 128px minimum | at 390px the source row cuts off “Tema” and squeezes search to ~20px |
| Mobile rail closes on scrim click / Escape and is `inert` while closed | the source drawer has no close affordance and stays in the tab order |
| Inline `style="color:…"` swatches became `.swatch.is-*`; `#q`, `#mode`, `#theme` ids became classes | same pixels, usable from tokens and multiple instances |

Everything else — colors, sizes, the 290px rail, 780px column, diff gutters,
terminal palette, timings — follows the mockup. Spacing steps are the nearest
value on the 2.4px scale, so a few sub-pixel paddings round slightly.

## Not included

- **No JSX/React kit.** The product must ship a single static HTML file with
  zero runtime dependencies, so components are plain ES modules that build DOM.
  Copy them into the serializer or reuse the markup contract; do not add a
  framework to the export.
- **No logo, icons or imagery.** The four glyphs (📖 read, ✎ edit, ▶ run,
  ■ swatch) are text, as in the source. See `assets/README.md`.
- **No per-card view toggle.** The `.view` styles exist in the mockup but the
  markup never renders them; split mode is the global topbar control.
- **No print styles.** Not defined by the source.

## Open questions for you

1. Should the exported HTML follow the OS theme by default, or always open in
   light? (Current: follows the OS, same as the mockup.)
2. Is the darker AA green acceptable, or do you want exact source parity?
3. Should the phone topbar stay two rows, or collapse “Split diff” into a
   shorter label to keep one row?
4. Do you want the italic reasoning synthesized (current, same as the
   mockup), or a real Newsreader italic subset vendored (+~30KB)?
