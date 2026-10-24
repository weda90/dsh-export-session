# EXP-006 — Peta teknik, siklus error, ringkasan

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-004, EXP-005
- Rencana: Task 6 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menghitung pola kerja yang ingin dipelajari: teknik yang dipakai dan siklus gagal→perbaikan→uji.

## Lingkup

- Buat `analyzeTechniques`, `analyzeCycles`, dan `summarize` di `src/analyze.js`.
- Selalu kembalikan enam baris teknik, termasuk yang berjumlah nol.
- Siklus dibuka oleh hasil error dan ditutup oleh bash sukses setelah minimal satu perbaikan.

## Kriteria selesai

- [ ] Peta teknik menghitung search/read/terminal/web/edit/other dengan label Indonesia.
- [ ] Siklus `error → edit → bash sukses` berstatus `fixed` dan menyimpan perintah verifikasi.
- [ ] Edit tanpa uji ulang berstatus `unproven` dengan `verification: null`.
- [ ] `summarize` menghitung turn, step, tool, error, siklus, file, pencarian.
- [ ] `node --test test/analyze.test.js` hijau (4 tes).

## Verifikasi

```sh
node --test test/analyze.test.js
```

## Catatan

Status `fixed` hanya klaim bila ada bukti uji ulang; selain itu `unproven`.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-006`.
