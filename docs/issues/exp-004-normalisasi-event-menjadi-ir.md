# EXP-004 — Normalisasi event menjadi IR

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-003
- Rencana: Task 4 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Mengubah log event menjadi dokumen yang stabil dipakai analisis dan render.

## Lingkup

- Buat `normalizeSession(raw, options)` dan `UnknownSurfaceEventError` di `src/normalize.js`.
- Petakan turn/step/user/injected/assistant/reasoning/tool call/result/attempt/system prompt.
- Kumpulkan referensi attachment (`image`, `file`) ke `doc.attachments`.
- Terapkan self-exclusion untuk `command/run`/`command/done` milik `export-html`.

## Kriteria selesai

- [ ] Turn, step, reasoning, teks, dan hasil tool terpetakan sesuai IR di rencana.
- [ ] Konteks injeksi terpisah dari prompt manusia.
- [ ] Event log-only tak dikenal masuk `notes`; event dengan `surfaceOp` tak dikenal melempar `UnknownSurfaceEventError`.
- [ ] Sesi kosong valid; command `export-html` tidak muncul di laporan.
- [ ] System prompt hanya masuk bila `includeSystemPrompt`.
- [ ] `node --test test/normalize.test.js` hijau (8 tes).

## Verifikasi

```sh
node --test test/normalize.test.js
```

## Catatan

Jangan memanggil model atau membaca file sesi di modul ini; inputnya sudah event.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-004`.
