# EXP-011 — Render bukti (transkrip, tool, diff, gambar, anak)

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-004, EXP-005, EXP-010
- Rencana: Task 11 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menampilkan seluruh bukti sesi, termasuk kerja subagent dan lampiran, tanpa pemotongan.

## Lingkup

- Buat `renderTranscript` dan `renderChildren`; render tool, diff, gambar, file, dan section `attachments`.
- Semua teks di-escape; lipat dengan `<details>`, tetapi isi tetap utuh.
- Gambar di-inline sebagai data URI; `--no-images` menghasilkan placeholder berlabel.

## Kriteria selesai

- [ ] Payload `<script>alert(1)</script>` tampil sebagai teks dan tidak tereksekusi.
- [ ] Gambar menjadi `src="data:image/png;base64,..."`; dengan `--no-images` muncul `gambar tidak disertakan`.
- [ ] Sesi anak punya section sendiri (`id="session-<id>"`).
- [ ] Teks 2 MB tetap utuh di HTML (tidak dipotong).
- [ ] `node --test test/render.test.js` hijau (7 tes).

## Verifikasi

```sh
node --test test/render.test.js
```

## Catatan

Urutan render: akar dulu, lalu anak sesuai urutan lineage.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-011`.
