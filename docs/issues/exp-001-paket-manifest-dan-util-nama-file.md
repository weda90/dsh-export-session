# EXP-001 — Paket, manifest, dan util nama file

- Status: `todo`
- Prioritas: P0
- Dependensi: —
- Rencana: Task 1 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menyiapkan paket plugin yang bisa dipasang dan util nama file yang dipakai seluruh ekspor.

## Lingkup

- Buat `package.json` (nama `dsh-export-session`, `main: src/index.js`, `dsh.bundle.patch`, `engines.dsh`), `cordis.patch.yml`, `.gitignore`.
- Buat `src/slug.js` dengan `slugify`, `dateFolder`, `stamp`, `exportFileName`.
- Buat `test/slug.test.js` lebih dulu dan pastikan gagal sebelum implementasi.

## Kriteria selesai

- [ ] `slugify('Perbaiki Auth.ts di src/')` menghasilkan `perbaiki-auth-ts-di-src`; input kosong menghasilkan `session`; panjang maksimal 60.
- [ ] `dateFolder`/`stamp` memakai waktu lokal dan formatnya persis sesuai rencana.
- [ ] `node --test test/slug.test.js` hijau (2 tes).
- [ ] Commit menyebut `EXP-001`.

## Verifikasi

```sh
node --test test/slug.test.js
```

## Catatan

Repo sudah diinisialisasi; jangan jalankan `git init` lagi.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-001`.
