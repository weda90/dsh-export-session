# EXP-014 — Plugin Cordis dan registrasi command

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-013
- Rencana: Task 14 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Memasang kemampuan ekspor sebagai command `/export-html` di DSH.

## Lingkup

- Buat `src/plugin.js` dan `src/index.js` dengan `name`, `inject = ['commands','sessionQuery']`, `apply(ctx)`.
- Ambil service opsional lewat `ctx.get('sessions')` dan `ctx.get('attachments')`.
- Daftarkan command `export-html`; jangan menyentuh nama `export` milik built-in.

## Kriteria selesai

- [ ] `apply` mendaftarkan tepat satu command bernama `export-html`.
- [ ] Nama plugin `export-session-html`; `inject` persis dua service.
- [ ] Tidak ada listener `session/event` dan tidak ada tool.
- [ ] `node --test test/plugin.test.js` hijau (2 tes).

## Verifikasi

```sh
node --test test/plugin.test.js
```

## Catatan

Registrasi global cukup; jangan agent-scoped.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-014`.
