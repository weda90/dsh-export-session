# EXP-015 — Uji end-to-end, README, verifikasi manual

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-001 … EXP-014
- Rencana: Task 15 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Membuktikan seluruh alur bekerja pada graf sesi nyata (root + anak + gambar + error) dan mendokumentasikan pemakaian.

## Lingkup

- Buat `test/e2e.test.js` dan `test/helpers/fixtures.js`.
- Tulis `README.md` berisi instalasi, pemakaian, tabel flag, catatan ukuran, dan cara uninstall.
- Jalankan seluruh tes dan catat langkah verifikasi manual untuk pemilik mesin.

## Kriteria selesai

- [ ] E2E menghasilkan satu file HTML dengan transkrip akar, section anak, gambar data URI, dan signature.
- [ ] `npm test` hijau seluruh file tes.
- [ ] README memuat `dsh plugin --profile plugin-lab add ./`, restart, dan `/export-html`.
- [ ] Verifikasi manual mencatat path, ukuran, hasil buka, dan invarian sesi (hanya `command/run` + `command/done` yang bertambah).

## Verifikasi

```sh
npm test
```

## Catatan

Pemasangan ke profile dan restart dikerjakan pengguna, bukan agent.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-015`.
