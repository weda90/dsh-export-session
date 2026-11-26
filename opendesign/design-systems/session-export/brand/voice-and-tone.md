# Voice & tone

The export reads like a careful engineer's notebook: factual, quiet, in
Indonesian, with the machine's own words left alone.

## Language split

- **UI copy is Indonesian.** Rail headings, filters, buttons, timestamps,
  counts, summaries.
- **Identifiers stay English.** `turn`, `diff`, `tool`, `token`, `test`,
  `retry`, `backoff`, `split`, `unified`; file paths, commands, model names and
  error text are never translated.
- **Address the reader as “kamu”.** Lowercase, informal, never “Anda”.
  It appears in timestamps (`Kamu, 14:02`) and empty states only; the rest of
  the UI is impersonal.

## Casing

Sentence case everywhere. No Title Case, no ALL CAPS.

| Good | Avoid |
| --- | --- |
| `Alur sesi` | `Alur Sesi` |
| `File berubah` | `FILE BERUBAH` |
| `Split diff` | `Split Diff` |
| `Cari di sesi ( / )` | `Cari Di Sesi` |
| `Model lokal 14B` | `MODEL LOKAL 14B` |

## Numbers and time

| Rule | Example |
| --- | --- |
| Decimal comma | `2,4 dtk`, `0,1 dtk`, `2,88s` (raw tool output keeps its dot) |
| Thousands dot | `5.812 token masuk`, `1.204 token keluar` |
| Duration abbreviation | `dtk` (detik); `ms` stays `ms` |
| Date and time | `23 Nov 2026, 14:02` — 24-hour, three-letter Indonesian month |
| Counts | `2 turn`, `6 aksi`, `1 turn cocok` |
| Diffs | `+14 -2`, `+15 -2` (aggregate per file) |

Terminal output is quoted as-is: `0.61s`, `3 passed`, `exit 101`. Do not
localize numbers inside a `<pre>`.

## Status words

| Context | Copy |
| --- | --- |
| Successful tool card | `selesai` |
| Applied file edit | `diterapkan` |
| Shell success | `exit 0` |
| Shell failure | `exit 101` |
| Test output | untouched (`ok`, `FAILED`, `error[E0425]`) |
| Copy button | `Salin` → `Disalin` for 1.2s, then back |
| Theme toggle | `Tema` |
| Split toggle | `Split diff` ↔ `Unified diff` |
| Mobile menu | `Menu` |

Status is never color alone: the pill always carries a word.

## Tone

- Report, don't celebrate. “Semua test lulus.” — not “Berhasil! 🎉”.
- No exclamation marks, no emoji as decoration, no “Oops”.
- Say what happened, then what changed. One sentence is enough.
- Errors are quotes from the tool, followed by the fix; no apology paragraphs.

## Functional glyphs

Four unicode glyphs, kept as text (never an icon font or an image):

| Glyph | Meaning |
| --- | --- |
| 📖 | read / inspect |
| ✎ | edit / write |
| ▶ | run command |
| ■ | color swatch in the filter list (colored by token) |

Do not add emoji for reasoning, diff or terminal — those are encoded by color
and shape (tick, left rule, dark surface). The arrow `→` may appear only where
the tool itself printed it.

## Microcopy inventory

`Alur sesi` · `Tampilkan` · `Reasoning (N dtk)` · `File berubah` · `Shortcut` ·
`Turn berikut / sebelum` · `Buka semua reasoning` · `Cari` · `Unified / split
diff` · `Ganti tema` · `Cari di sesi ( / )` · `N turn cocok` · `Selesai dalam N
dtk. N token masuk, N token keluar.`

## Do / don't

| Do | Don't |
| --- | --- |
| `Kegagalan sementara biasanya timeout atau 5xx.` | `Kegagalan sementara biasanya Timeout atau 500-an.` |
| `Saya pisahkan logika retry ke send_with_retry.` | `Aku telah berhasil memisahkan logika retry!` |
| `exit 101` | `gagal (kode 101)` |
| `+14 -2` | `14 baris ditambah, 2 dihapus` |
