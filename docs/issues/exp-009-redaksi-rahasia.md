# EXP-009 — Redaksi rahasia

- Status: `todo`
- Prioritas: P0
- Dependensi: EXP-004
- Rencana: Task 9 — `docs/superpowers/plans/2026-10-25-export-session-html.md`
- Spec: `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Tujuan

Menyensor secret yang jelas sebelum konten masuk HTML.

## Lingkup

- Buat `redactText` dan `redactSessionDoc` di `src/redact.js`.
- Tangani setidaknya: OpenAI `sk-`, GitHub `ghp_`/`gho_`, Slack `xox*`, AWS `AKIA`, private key block, `Bearer`, dan pola `api_key`/`token`/`secret`.

## Kriteria selesai

- [ ] Setiap pola diganti `[REDACTED:<kind>]`; jumlah penggantian dilaporkan.
- [ ] Redaksi idempoten (jalan kedua menghasilkan 0).
- [ ] `redact: false` tidak mengubah apa pun.
- [ ] `node --test test/redact.test.js` hijau (3 tes).

## Verifikasi

```sh
node --test test/redact.test.js
```

## Catatan

Jangan menambah pola yang menghasilkan false positive umum (misalnya semua string 20+ karakter).

Tiket ini selesai ketika semua kotak di atas tercentang, tes hijau, dan commit menyebut `EXP-009`.
