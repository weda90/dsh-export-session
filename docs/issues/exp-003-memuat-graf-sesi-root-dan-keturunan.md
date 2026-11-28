# EXP-003 — Memuat graf sesi (root + keturunan)

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-001
- Rencana: Task 3 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Mengumpulkan root dan seluruh subagent turunannya lewat `sessionQuery`, tanpa menggagalkan ekspor karena satu anak hilang.

## Lingkup

- Buat `collectSessionGraph(deps, rootId, options)` di `src/session-graph.js`.
- Gunakan `readSession` untuk membaca dan `traceSession` untuk menelusuri keturunan; sediakan fallback `listSessions` + `parentSession`.
- Kumpulkan kegagalan per anak sebagai `warnings`, bukan error.

## Kriteria selesai

- [ ] Root + anak + cucu termuat berurutan dan tanpa duplikat.
- [ ] `includeDescendants: false` menghasilkan nol anak.
- [ ] Anak yang lognya hilang tercatat di `warnings` dan ekspor lanjut.
- [ ] Root yang tidak ada melempar `Sesi tidak ditemukan: <id>`.
- [ ] `node --test test/session-graph.test.js` hijau (4 tes).

## Verifikasi

```sh
node --test test/session-graph.test.js
```

## Catatan

Bentuk node `traceSession` adalah `{ session: { header }, descendants: [] }`.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-003`.
