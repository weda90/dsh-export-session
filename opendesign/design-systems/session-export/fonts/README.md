# Fonts

Vendored so an export can be self-contained and offline. Both families are
licensed under the SIL Open Font License 1.1; the license files sit next to
the binaries.

| File | Family | Source | Size |
| --- | --- | --- | --- |
| `Newsreader-latin.woff2` | Newsreader (variable, opsz+wght) | `fonts.gstatic.com/s/newsreader/v26/…` latin subset | 128.8 KB |
| `JetBrainsMono-latin.woff2` | JetBrains Mono (variable, wght) | `fonts.gstatic.com/s/jetbrainsmono/v24/…` latin subset | 30.6 KB |
| `Newsreader-OFL.txt` | license | Google Fonts repo | 4.3 KB |
| `JetBrainsMono-OFL.txt` | license | Google Fonts repo | 4.3 KB |

The exact URLs are in `tokens/colors_and_type.css` history: they are the latin
faces served to Chrome for the `css2` request used by the mockup.

## How they are declared

`tokens/colors_and_type.css` declares each family twice (400 and 600) pointing
at the same file, which mirrors Google's CSS for these variable fonts. The
browser instances the weight from the axis. `font-display: swap` and the latin
`unicode-range` are kept, so a missing glyph falls through to Georgia or the
system mono instead of showing tofu.

Only upright faces are vendored. The mockup loads only 400/600 upright and
renders reasoning in synthetic italic; keeping that preserves the look and
saves ~30 KB.

## Single-file export

For the plugin's one-file HTML output, base64-inline both files in the
`@font-face` `src` (data URI). Budget ~213 KB of CSS after base64. If a future
build wants to trim size, drop Newsreader 600 (use synthesized bold) before
dropping the mono face: line numbers and diffs break faster than headings.
