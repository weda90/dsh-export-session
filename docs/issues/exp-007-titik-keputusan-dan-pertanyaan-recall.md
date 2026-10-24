# EXP-007 — Titik keputusan dan pertanyaan recall

- Status: `todo`
- Prioritas: P1
- Dependensi: EXP-006
- Rencana: Task 7 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menampilkan alasan yang benar-benar ditulis model sebelum aksi, dan pertanyaan untuk menguji pemahaman.

## Lingkup

- Buat `analyzeDecisions(doc, { max = 8 })` dan `buildQuiz(report, analysis, { count = 4 })`.
- Keputusan hanya berasal dari step yang punya reasoning tidak kosong; kutipan dipotong di batas kalimat tanpa parafrase.
- Kuis menautkan setiap pertanyaan ke anchor bukti.

## Kriteria selesai

- [ ] Step dengan reasoning menghasilkan satu keputusan berisi kutipan asli.
- [ ] Step tanpa reasoning tidak menghasilkan keputusan (bukan tebakan).
- [ ] Kuis tidak melebihi `count` dan semua anchor diawali `#`.
- [ ] `node --test test/analyze.test.js` hijau (7 tes).

## Verifikasi

```sh
node --test test/analyze.test.js
```

## Catatan

Jangan pernah menulis ulang alasan model dengan kata sendiri.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-007`.
