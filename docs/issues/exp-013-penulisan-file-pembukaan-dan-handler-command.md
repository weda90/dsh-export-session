# EXP-013 — Penulisan file, pembukaan, dan handler command

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-002, EXP-003, EXP-008, EXP-009, EXP-011, EXP-012
- Rencana: Task 13 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menyatukan seluruh pipeline, menulis file secara atomik, dan melaporkan hasil ke UI.

## Lingkup

- Buat `resolveOutputPath`, `writeAtomic`, `openInBrowser`, `sizeWarning`, `hydrateAttachments` di `src/files.js`.
- Buat `createExportHandler(deps)` di `src/command.js`; semua dependensi bisa di-fake.
- Tolak output di dalam `~/.dsh/sessions`; tulis ke `.tmp` lalu rename; kegagalan buka bukan kegagalan ekspor.

## Kriteria selesai

- [ ] Default path `~/.dsh/exports/YYYY-MM-DD/<stamp>-<slug>.html`.
- [ ] Output di folder sesi ditolak dengan `kind: 'error'`.
- [ ] Sukses menghasilkan teks `Laporan tersimpan: <path> (<n> KB)` + status buka manual/browser.
- [ ] Attachment yang hilang ditandai `missing` dan menambah warning, bukan menggagalkan ekspor.
- [ ] `node --test test/files.test.js test/command.test.js` hijau.

## Verifikasi

```sh
node --test test/files.test.js test/command.test.js
```

## Catatan

Handler harus async dan tidak menulis event sesi apa pun.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-013`.
