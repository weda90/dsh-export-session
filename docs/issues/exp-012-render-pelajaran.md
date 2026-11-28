# EXP-012 — Render pelajaran

- Status: `todo`
- Prioritas: P1
- Dependensi: EXP-006, EXP-007, EXP-011
- Rencana: Task 12 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menampilkan peta teknik, siklus, keputusan, dan kuis sebagai bagian yang bisa ditautkan.

## Lingkup

- Render tabel teknik, kartu siklus, daftar keputusan ber-anchor, dan daftar kuis.
- Tampilkan pernyataan jujur bila reasoning tidak tersedia.

## Kriteria selesai

- [ ] Section memuat data analisis (label teknik, keluaran gagal, kutipan reasoning, pertanyaan).
- [ ] Anchor `id="cycle-<id>"` dan tautan `href="#decision-<n>"` ada.
- [ ] Tanpa reasoning muncul `Reasoning tidak tersedia`.
- [ ] `node --test test/render.test.js` hijau (9 tes).

## Verifikasi

```sh
node --test test/render.test.js
```

## Catatan

Jangan menambah teks pelajaran yang tidak berasal dari analisis.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-012`.
