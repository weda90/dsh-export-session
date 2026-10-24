# EXP-005 — Diff untuk tool tulis/edit

- Status: `todo`
- Prioritas: P1
- Dependensi: EXP-004
- Rencana: Task 5 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menyajikan perubahan file sebagai diff side-by-side, termasuk patch mentah bila ada.

## Lingkup

- Buat `lineDiff(before, after)` dan `diffForTool(toolRun)` di `src/diff.js`.
- Deteksi dari kunci argumen (`oldString`/`newString`, `content`, `patch`), bukan dari nama tool.
- Batasi LCS dan tandai `degraded` bila matriks terlalu besar.

## Kriteria selesai

- [ ] `lineDiff('a\nb\nc','a\nB\nc')` menghasilkan `ctx, del, add, ctx`.
- [ ] Edit menghasilkan 1 tambah/1 hapus; write menghasilkan semua baris ditambah.
- [ ] Tool lain menghasilkan `null`.
- [ ] `node --test test/diff.test.js` hijau (4 tes).

## Verifikasi

```sh
node --test test/diff.test.js
```

## Catatan

Jangan menghitung ulang diff dari `meta` tool fs di v1; argumen adalah sumbernya.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-005`.
