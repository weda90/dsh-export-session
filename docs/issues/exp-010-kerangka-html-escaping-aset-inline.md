# EXP-010 — Kerangka HTML, escaping, aset inline

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-001
- Rencana: Task 10 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menghasilkan dokumen HTML mandiri dengan tema, navigasi, dan blok signature yang aman.

## Lingkup

- Buat `escapeHtml`, `escapeJsonForScript` di `src/templates.js` dan kerangka `renderReport` di `src/render.js`.
- Semua CSS/JS inline; tidak ada URL eksternal, font, atau CDN.
- Sertakan toggle tema dan gaya cetak.

## Kriteria selesai

- [ ] `</script>` dan `<style>` dalam data tidak merusak dokumen.
- [ ] HTML diawali `<!doctype html>`, `lang=id`, dan tidak memuat `src=`/`href=` eksternal.
- [ ] Section `techniques`, `cycles`, `decisions`, `quiz`, `transcript`, `session-signature` ada.
- [ ] Sesi kosong menampilkan `Belum ada aktivitas`.
- [ ] `node --test test/render.test.js` hijau (3 tes).

## Verifikasi

```sh
node --test test/render.test.js
```

## Catatan

Jangan menambah dependency untuk highlighting; tokenizer menyusul bila perlu.

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-010`.
