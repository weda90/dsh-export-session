# Plan: DSH Session Export Plugin

Plugin DeepSeek Harness (DSH) untuk **mengekspor session/percakapan aktif** ke **HTML, Markdown, dan JSON**, dipicu lewat **tombol di UI** (bukan command), seperti tab/tombol di `Sal7one/DSH-Design-Studio`.

> Nama paket sementara: `@<username>/dsh-session-export` (ganti sesuai keinginan).

---

## 1. Tujuan & Non-Tujuan

**Tujuan**
- Satu klik di UI → export session yang sedang dibuka.
- Tiga format: `.html` (enak dibaca/dibagikan), `.md` (portabel), `.json` (data mentah, bisa diproses ulang).
- Persisten: install sekali, tombol selalu muncul setiap launch.
- Zero runtime dependency, plain JavaScript (ESM), tanpa build step saat install.

**Non-tujuan (v1)**
- Import balik dari JSON ke session.
- Export banyak session sekaligus (masuk v2).
- Cloud sync / upload ke server luar.

---

## 2. Yang Dipelajari dari DSH-Design-Studio

Dari README repo referensi, pola yang akan ditiru:

| Aspek | Pola di referensi | Dipakai di plugin ini |
|---|---|---|
| Manifest | `package.json` *dual-face*: `dsh.bundle` (host) + `dsh.client` (web UI) | Sama |
| Komposisi | `cordis.patch.yml` mendaftarkan bundle | Sama |
| Host | `lib/index.js` (orkestrator) + `lib/host/*` per domain | `lib/index.js` + `lib/host/*` |
| Client | `lib/client/src/*` di-bundle ke `lib/client.js` (**di-commit**) | Sama, dengan `scripts/bundle-client.mjs` |
| UI | Tab/tombol di conversation view, `immediately: true` agar muncul saat boot | Tombol Export di conversation view |
| Akses session | `sessions.binding(id).session`, `props.sessionId`, `exec.agent.id` | Dipakai untuk tahu session mana yang aktif |
| Endpoint | Route HTTP loopback lewat `webServer` | Route export (opsional, lihat §4) |
| Test | `node --test` dengan fake `fs` & fake host ctx | Sama |
| Gotcha penting | `lib/` harus di-commit; hard-inject host services; jangan asumsi shell | Dipatuhi |

---

## 3. Arsitektur

```
┌────────────────────────── DSH Web UI (client) ──────────────────────────┐
│  [⬇ Export ▾]  →  HTML | Markdown | JSON                                │
│        │ klik                                                           │
│        ▼                                                                │
│  api.js: minta data export untuk props.sessionId                        │
└────────┬────────────────────────────────────────────────────────────────┘
         │ HTTP loopback (atau API client DSH)
┌────────▼────────────────── Host (lib/index.js) ─────────────────────────┐
│  route /session-export/...                                              │
│   1. ambil transcript session  (host/transcript.js)                     │
│   2. normalisasi ke model internal (host/normalize.js)                  │
│   3. redaksi opsional (host/redact.js)                                  │
│   4. serialize: json.js | markdown.js | html.js                         │
│   5. kirim sebagai download  ATAU  tulis ke workspace                   │
└─────────────────────────────────────────────────────────────────────────┘
```

**Prinsip:** satu *model internal* yang netral → tiga *serializer* murni (pure function, mudah dites).

### Model internal (draf)

```jsonc
{
  "schema": "dsh-session-export/1",
  "exportedAt": "ISO-8601",
  "session": { "id": "...", "title": "...", "model": "...", "workspace": "..." },
  "messages": [
    {
      "id": "...",
      "role": "user | assistant | system | tool",
      "timestamp": "ISO-8601",
      "blocks": [
        { "type": "text", "text": "..." },
        { "type": "reasoning", "text": "..." },
        { "type": "tool_call", "name": "...", "input": {}, "output": "...", "status": "ok|error" },
        { "type": "image", "mime": "...", "ref": "..." }
      ]
    }
  ]
}
```

> Bentuk asli data session di DSH **belum diverifikasi**. Field di atas adalah target model internal; lapisan `normalize.js` yang menerjemahkan format asli DSH ke sini (lihat Fase 0).

---

## 4. Keputusan Desain

### 4.1 Cara tombol bekerja (tanpa command)
Plugin harus jalan di **DSH Desktop** maupun **mode web** (`npx @deepseek-ai/dsh web`). Referensi menyebut DSH punya in-app browser yang berbeda dari browser OS, jadi perilaku download Blob di Desktop belum pasti.

- **Pilihan B — Host menulis file ke disk (DEFAULT di Desktop):** host menulis ke `<workspace>/session-exports/<slug>-<timestamp>.<ext>` lewat Node write seam (tanpa asumsi shell, aman di Windows). UI menampilkan path + tombol *Show in folder* (aksi reveal OS: `open -R` / Explorer / `xdg-open`, seperti di referensi).
- **Pilihan A — Download di browser (fallback / mode web):** client memanggil host, host mengembalikan isi file, client membuat `Blob` + `<a download>`.
- **Keputusan:** B jadi default; A tersedia sebagai cadangan. Pengaturan di Settings: `saveTo: workspace | download | both`. Mode `auto`: pakai B di Desktop, A di web, atau jatuh ke yang lain bila salah satu gagal.
- Fase 1 menguji kedua mode di kedua lingkungan sebelum keputusan ini dikunci.

### 4.2 Lokasi tombol
- Tombol/dropdown **Export** di conversation view (header atau sidebar), sejajar dengan cara Design Studio menempatkan tab-nya.
- Pilihan: dropdown 3 format + opsi "Export semua format (ZIP)" (v2; Design Studio sudah punya pola store-only ZIP writer yang bisa ditiru).

### 4.3 Opsi export (muncul di popover kecil)
- Sertakan: reasoning/thinking ☐, tool calls ☑, tool output ☑ (dipotong jika > N KB), timestamps ☑, gambar/attachment ☐.
- Redaksi secret ☑ (default aktif).

---

## 5. Spesifikasi per Format

### JSON
- Dump model internal apa adanya + `schema` versi.
- Pretty-print 2 spasi; `--compact` via opsi.
- Stabil: urutan key deterministik agar diff-friendly.

### Markdown
- Header metadata (judul, tanggal, model).
- `## 👤 User` / `## 🤖 Assistant` per pesan, urut kronologis.
- Tool call → blok `<details><summary>tool: nama</summary>` berisi code fence JSON/teks.
- Escape code fence (gunakan fence lebih panjang bila konten mengandung ```).
- Reasoning dibungkus `<details>` agar bisa dilipat.

### HTML
- **Satu file mandiri**: CSS & JS inline, tanpa request jaringan.
- Tema terang/gelap otomatis (`prefers-color-scheme`).
- Pesan sebagai "bubble", tool call & reasoning bisa di-collapse (`<details>`), tombol *copy* di code block, daftar isi/anchor per pesan.
- **Wajib escape HTML** untuk semua konten session (cegah XSS dari isi percakapan/tool output). Tidak ada `innerHTML` dengan data mentah.
- Markdown di dalam pesan: v1 tampilkan sebagai teks + code block sederhana (renderer markdown mini buatan sendiri, atau simpan sebagai `<pre>`); jangan tambah dependency.

---

## 6. Struktur Repo

```
dsh-session-export/
├── package.json            # dsh.bundle + dsh.client + engines.dsh + files
├── cordis.patch.yml        # daftarkan bundle
├── README.md
├── CHANGELOG.md
├── LICENSE
├── icon.svg
├── locale/                 # nama/deskripsi plugin (en/id)
├── lib/
│   ├── index.js            # host orchestrator: route + (opsional) tool
│   ├── host/
│   │   ├── constants.js    # limit ukuran, versi schema
│   │   ├── transcript.js   # ambil data session dari host
│   │   ├── normalize.js    # format DSH → model internal
│   │   ├── redact.js       # masking secret
│   │   ├── filename.js     # slug + sanitasi nama file
│   │   └── serializers/
│   │       ├── json.js
│   │       ├── markdown.js
│   │       └── html.js
│   ├── client.js           # GENERATED, di-commit
│   └── client/src/
│       ├── index.js        # registrasi slot UI
│       ├── export-button.js
│       ├── options-popover.js
│       ├── api.js
│       └── download.js
├── scripts/
│   ├── bundle-client.mjs
│   └── check.mjs           # gagal jika lib/client.js basi
└── tests/
    ├── fixtures/           # sample session (sanitized)
    ├── serializers.test.js
    ├── normalize.test.js
    ├── redact.test.js
    └── client.smoke.test.js
```

---

## 7. Fase & Milestone

### Fase 0 — Riset / Spike (wajib sebelum coding)
Tujuan: menutup ketidakpastian terbesar.
- [ ] Baca dokumentasi / source DSH 0.2.x: **bagaimana host membaca riwayat pesan session** (service apa, bentuk datanya, apakah tool call & reasoning tersimpan).
- [ ] Cari **slot UI** yang tepat untuk tombol di conversation view (apakah ada slot toolbar/header selain tab seperti di Design Studio).
- [ ] Baca `lib/client/src/index.js`, `lib/client/src/runtime.js`, dan `package.json` di repo referensi untuk meniru registrasi `dsh.client`.
- [ ] Tentukan cara client → host: route `webServer` (seperti referensi) vs API client DSH.
- [ ] Output: catatan temuan 1 halaman + keputusan §4.1.

### Fase 1 — Skeleton plugin
- [ ] `package.json` dual-face, `cordis.patch.yml`, `lib/index.js` kosong yang ter-load.
- [ ] Install via `link:/path/ke/dsh-session-export`, pastikan plugin terdeteksi setelah restart.
- [ ] Tombol dummy muncul di UI (bukti slot UI benar).
- [ ] **Checklist uji lingkungan** (jalankan di DSH Desktop **dan** mode web):
  - [ ] Plugin terdeteksi setelah restart, tombol muncul.
  - [ ] Download Blob (`<a download>`) berfungsi atau tidak di in-app browser Desktop.
  - [ ] Host bisa menulis file dummy ke `<workspace>/session-exports/`.
  - [ ] Aksi *Show in folder* membuka file manager OS.
  - [ ] Catat hasil di catatan Fase 0/1 dan kunci default `saveTo`.
- ✅ Selesai bila: tombol tampil di setiap launch di Desktop dan web.

### Fase 2 — Ambil & normalisasi session
- [ ] `transcript.js` + `normalize.js` menghasilkan model internal dari session aktif.
- [ ] Fixture dari session nyata (disanitasi) untuk test.
- ✅ Selesai bila: endpoint mengembalikan JSON model internal yang benar.

### Fase 3 — Serializer
- [ ] `json.js` → `markdown.js` → `html.js` (urutan dari yang termudah).
- [ ] Golden-file test per format.
- [ ] Review manual HTML di browser (terang/gelap, mobile, session panjang).
- ✅ Selesai bila: 3 format ter-generate dari fixture dan lolos test.

### Fase 4 — UI & download
- [ ] Dropdown format + popover opsi.
- [ ] Simpan via host ke workspace (default Desktop) + tombol *Show in folder*; nama file `<judul-slug>-<yyyymmdd-hhmm>.<ext>`.
- [ ] Fallback download Blob untuk mode web; mode `auto` memilih sesuai lingkungan.
- [ ] State loading/error di tombol; toast sukses menampilkan path file.
- ✅ Selesai bila: klik tombol → file tersimpan/terunduh di Desktop dan web, tanpa menyentuh command.

### Fase 5 — Hardening
- [ ] Redaksi secret (API key, token, `Authorization`, pola `sk-...`, env var umum).
- [ ] Batas ukuran tool output + penanda `[truncated N bytes]`.
- [ ] Sanitasi nama file & path (anti path traversal bila fitur simpan ke workspace aktif).
- [ ] Route hanya loopback; tolak request lintas-situs (CSRF) seperti catatan keamanan referensi.
- [ ] Session sangat besar: uji 5k+ pesan, pastikan UI tidak freeze.

### Fase 6 — Rilis
- [ ] `README.md` + screenshot, `CHANGELOG.md`, `LICENSE`.
- [ ] `npm run build:client && npm run check && npm test && npm pack --dry-run`.
- [ ] Publish ke npm (`npm publish --access public`) atau tag + workflow CI.
- [ ] Tambahkan topic `dsh-plugin` di GitHub agar mudah ditemukan.

### v2 (opsional)
- Export semua format sekaligus (ZIP), export banyak session, filter rentang pesan, template HTML kustom, simpan ke workspace dengan tombol *Show in folder*, import JSON.

---

## 8. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| API untuk membaca history session ternyata terbatas | Tinggi | Fase 0 sebelum apa pun; fallback: ambil dari DOM client sebagai plan B |
| Tidak ada slot UI untuk toolbar | Sedang | Pakai pola tab seperti Design Studio; atau floating button |
| Kebocoran secret di file export | Tinggi | Redaksi default-on + peringatan di UI |
| XSS dari konten session di HTML export | Tinggi | Escape semua; tanpa `innerHTML` data mentah; tanpa inline event handler dari data |
| Session besar membuat host/UI lambat | Sedang | Streaming/chunking, batas ukuran, indikator progres |
| Download Blob tidak jalan di in-app browser Desktop | Sedang | Default simpan-lewat-host + *Show in folder*; Blob hanya fallback; uji di Fase 1 |
| Perubahan kontrak harness (0.2.x → berikutnya) | Sedang | Kunci `engines.dsh`; catat gotcha seperti §"Compatibility notes" di referensi |

---

## 9. Definition of Done (v1)

- [ ] Install sekali → tombol Export ada di setiap launch.
- [ ] Klik tombol → pilih HTML / MD / JSON → file tersimpan/terunduh, di DSH Desktop dan mode web.
- [ ] Ketiga format konsisten isinya (jumlah pesan, urutan, tool call).
- [ ] HTML berdiri sendiri (buka offline), aman dari XSS.
- [ ] Secret ter-redaksi secara default.
- [ ] Test hijau, `npm run check` lolos, tanpa dependency runtime.
- [ ] README menjelaskan install, penggunaan, dan batasan.

---

## 10. Pertanyaan Terbuka

1. Slot UI mana yang dipakai: tab baru, tombol di header percakapan, atau keduanya?
2. ~~Default download atau simpan ke workspace?~~ **Diputuskan:** simpan lewat host (workspace) sebagai default Desktop, download Blob sebagai fallback web.
3. Apakah reasoning/thinking ikut diekspor secara default?
4. Perlu support bahasa UI (en/id) sejak v1?
5. Target publish: npm publik atau cukup `link:`/git untuk pemakaian pribadi?
