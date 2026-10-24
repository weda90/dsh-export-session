# Daftar Tiket — Export Session → HTML Belajar

Rencana: [implementation plan](../superpowers/plans/2026-10-25-export-session-html.md)  
Desain: [design doc](../superpowers/specs/2026-10-24-export-session-html-design.md)

Status: `todo` → `in-progress` → `done`. Satu tiket selesai bila kriterianya tercentang, tes hijau, dan commit menyebut ID tiket.

| ID | Judul | Dependensi | Status |
|---|---|---|---|
| [EXP-001](exp-001-paket-manifest-dan-util-nama-file.md) | Paket, manifest, dan util nama file | — | `todo` |
| [EXP-002](exp-002-parser-argumen-command.md) | Parser argumen command | EXP-001 | `todo` |
| [EXP-003](exp-003-memuat-graf-sesi-root-dan-keturunan.md) | Memuat graf sesi (root + keturunan) | EXP-001 | `todo` |
| [EXP-004](exp-004-normalisasi-event-menjadi-ir.md) | Normalisasi event menjadi IR | EXP-003 | `todo` |
| [EXP-005](exp-005-diff-untuk-tool-tulis-edit.md) | Diff untuk tool tulis/edit | EXP-004 | `todo` |
| [EXP-006](exp-006-peta-teknik-siklus-error-ringkasan.md) | Peta teknik, siklus error, ringkasan | EXP-004, EXP-005 | `todo` |
| [EXP-007](exp-007-titik-keputusan-dan-pertanyaan-recall.md) | Titik keputusan dan pertanyaan recall | EXP-006 | `todo` |
| [EXP-008](exp-008-metadata-sidik-sesi.md) | Metadata sidik sesi | EXP-004, EXP-006 | `todo` |
| [EXP-009](exp-009-redaksi-rahasia.md) | Redaksi rahasia | EXP-004 | `todo` |
| [EXP-010](exp-010-kerangka-html-escaping-aset-inline.md) | Kerangka HTML, escaping, aset inline | EXP-001 | `todo` |
| [EXP-011](exp-011-render-bukti-transkrip-tool-diff-gambar-anak.md) | Render bukti (transkrip, tool, diff, gambar, anak) | EXP-004, EXP-005, EXP-010 | `todo` |
| [EXP-012](exp-012-render-pelajaran.md) | Render pelajaran | EXP-006, EXP-007, EXP-011 | `todo` |
| [EXP-013](exp-013-penulisan-file-pembukaan-dan-handler-command.md) | Penulisan file, pembukaan, dan handler command | EXP-002, EXP-003, EXP-008, EXP-009, EXP-011, EXP-012 | `todo` |
| [EXP-014](exp-014-plugin-cordis-dan-registrasi-command.md) | Plugin Cordis dan registrasi command | EXP-013 | `todo` |
| [EXP-015](exp-015-uji-end-to-end-readme-verifikasi-manual.md) | Uji end-to-end, README, verifikasi manual | EXP-001 … EXP-014 | `todo` |

## Urutan pengerjaan

Kerjakan sesuai nomor; dependensi di kolom ketiga harus `done` sebelum tiket dimulai. Tiket 010 boleh dikerjakan paralel dengan 003–009 karena hanya bergantung pada 001.

## Aturan

- Satu tiket = satu cabang/commit utama; sebut ID tiket di pesan commit.
- Jangan menutup tiket dengan alasan "sudah jalan di lokal" tanpa perintah verifikasi yang tercatat.
- Temuan yang mengubah desain: perbarui spec dulu, lalu tiket, baru kode.
- Pemasangan ke profile dan restart aplikasi adalah langkah pemilik mesin (lihat EXP-015).
