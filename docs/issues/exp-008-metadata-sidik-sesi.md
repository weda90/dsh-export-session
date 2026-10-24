# EXP-008 — Metadata sidik sesi

- Status: `todo`
- Prioritas: P1
- Dependensi: EXP-004, EXP-006
- Rencana: Task 8 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menanam metadata yang nanti dipakai pustaka lintas sesi tanpa mengekspor ulang.

## Lingkup

- Buat `buildSignature(report, { exportedAt })` di `src/signature.js`.
- Normalisasi teks error (path dan angka diganti placeholder) dan urutkan semua daftar.

## Kriteria selesai

- [ ] Memuat id root, id anak, hitungan, file, keluarga perintah, dan teks error ternormalisasi.
- [ ] Path absolut dan angka tidak bocor di `errorSignatures`.
- [ ] `node --test test/signature.test.js` hijau (1 tes).

## Verifikasi

```sh
node --test test/signature.test.js
```

## Catatan

Field `schemaVersion` = 1; jangan menambah field tanpa menaikkannya.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-008`.
