# EXP-002 — Parser argumen command

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-001
- Rencana: Task 2 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menerjemahkan `rawInput` menjadi opsi ekspor yang tervalidasi, dengan pesan error berbahasa Indonesia.

## Lingkup

- Buat `parseExportArgs` dan `ExportUsageError` di `src/command.js`.
- Dukung `--output`, `--title`, `--theme`, `--no-redact`, `--no-open`, `--no-descendants`, `--no-images`, `--include-injected`, `--include-system-prompt`, `--truncate-tool-output`.
- Tokenizer mendukung nilai berkutip ganda.

## Kriteria selesai

- [ ] Tanpa argumen menghasilkan default yang persis sama dengan rencana.
- [ ] Setiap flag mengubah satu field saja; kombinasi flag diuji.
- [ ] `--theme neon`, `--output` tanpa nilai, `--truncate-tool-output 0`, dan flag tak dikenal melempar `ExportUsageError`.
- [ ] `node --test test/command.test.js` hijau (3 tes).

## Verifikasi

```sh
node --test test/command.test.js
```

## Catatan

Jangan memvalidasi path di sini; itu tugas EXP-013.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-002`.
