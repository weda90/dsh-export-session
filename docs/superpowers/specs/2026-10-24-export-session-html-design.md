# Export Session → HTML Belajar — Design

Tanggal: 2026-10-24
Status: draft untuk direview

## Intent

Mengubah satu sesi DSH yang sudah selesai menjadi satu file HTML mandiri yang
bukan sekadar transkrip, melainkan **rekonstruksi belajar**: apa yang dicari,
apa yang dicoba, apa yang gagal, apa yang diperbaiki, dan mengapa langkah itu
diambil — sehingga tekniknya bisa dipakai sendiri tanpa agent.

Referensi bentuk output: [opencode-export-html](https://github.com/weda90/opencode-export-html)
(satu file, CSS/JS inline, offline, transkrip + reasoning + tool call + diff).
Referensi itu terikat API OpenCode; yang diwarisi hanya bentuk dan perilaku
output, bukan kodenya.

## Kenapa

Pemilik sesi memakai agent untuk menyelesaikan issue, lalu lupa *caranya*.
Yang hilang bukan hasil akhir, tapi:

- teknik mencari teks/definisi di dalam proyek sebelum mengubah apa pun;
- siklus coba → error → perbaikan → uji ulang lewat terminal;
- cara menguji sesuatu (URL/endpoint) dengan biaya paling murah;
- mengapa issue yang sama bisa diselesaikan berbeda di sesi lain.

Tujuan akhir: ketergantungan pada agent turun karena pembaca bisa meniru dan
menggeneralisasi metode yang terbukti bekerja di sesi itu.

## Goals

1. Satu file `.html` per sesi akar, **termasuk seluruh sesi subagent turunannya**,
   mandiri dan bisa dibuka offline tanpa server.
2. Lapis **bukti**: transkrip lengkap (termasuk riwayat sebelum compaction),
   reasoning, tool call + hasil, perintah terminal + keluaran, diff, URL yang
   diuji + status, gambar/attachment yang direferensikan.
3. Lapis **pelajaran**: peta teknik, titik keputusan (reasoning yang benar-benar
   tertulis + aksi + akibat), siklus error→perbaikan yang dikelompokkan, dan
   daftar "coba ini dulu lain kali" yang setiap butirnya tertaut ke bukti.
4. Metadata sidik masalah ditanam di HTML (JSON) supaya pustaka lintas sesi
   bisa dibangun kemudian tanpa mengekspor ulang.
5. Dipicu dari GUI tanpa menambah turn/model call ke sesi.

## Non-goals

- Indeks/pencarian lintas sesi (v2; desain ini hanya menyiapkan metadatanya).
- Pelajaran yang ditulis model saat ekspor (lihat Keputusan 3).
- Ekspor langsung dari sesi yang sedang berjalan (streaming); hanya sesi yang
  sudah punya settlement.
- PDF, upload cloud, edit sesi, atau menulis ulang sesi.

## Anti-goals

- Mengarang alasan keputusan yang tidak ada di log. Pelajaran harus bisa
  ditelusuri ke event asli.
- Mengirim isi sesi ke pihak ketiga mana pun saat ekspor.
- Menambah `user/message`, `assistant/message`, atau turn baru ke sesi.
- Menyimpan secret apa adanya (redaksi aktif secara default).

## Constraint yang ditemukan

- Sesi adalah log event-sourced append-only (`ctx.sessions`); `assistant/message`
  menyimpan `message` + `stream` terkompresi, `tool/call` menyimpan argumen
  mentah, `tool/result` menyimpan hasil + `meta`. Riwayat sebelum compaction
  tetap ada di log, jadi ekspor tidak boleh memakai "konteks aktif" saja.
- Reasoning yang dilihat model ada di dalam pesan assistant (blok reasoning),
  bukan hanya di stream real-time.
- Diff hasil `write`/`edit` tersedia sebagai `meta` dari tool fs, jadi diff
  bisa dirender tanpa menghitung ulang.
- DSH memakai plugin Cordis per profile; plugin pihak ketiga dipasang ke profile
  lewat `dsh plugin`. Command terdaftar di `ctx.commands` dan dieksekusi
  terhadap agent tanpa model turn; handler menerima `agent`, `rawInput`, dan
  `signal`, dan mengembalikan `{ kind: 'success' | 'error', text }` yang
  ditampilkan UI.
- Karena handler hanya mengembalikan teks, HTML tidak dirender di dalam chat;
  file ditulis ke disk lalu dibuka dengan pembuka native/OS.
- `invocation.agent.session` memberi identitas sesi yang diekspor
  (`agent.session.id`), tetapi pembacaan log memakai `ctx.sessionQuery`
  (lihat di bawah) — bukan `snapshotEvents()` yang sudah deprecated.
- Sesi subagent adalah log terpisah dengan `parentSession` dan
  `origin: "subagent"`; kartu `subagent` di sesi induk hanya memuat teks akhir.
  Untuk ikut mengekspor proses turunan, log anak harus dibaca satu per satu
  dan attachment-nya diambil dari store attachment.
- Plugin adalah kode Host tepercaya yang berjalan dengan izin proses `dsh`,
  di luar sandbox agent (terdokumentasi di panduan plugin pihak ketiga). Jadi
  penulisan file tidak otomatis dibatasi ke workspace — justru itu yang
  memungkinkan folder ekspor terpusat.
- Paket plugin pihak ketiga = paket npm dengan `dsh.bundle.patch` yang menunjuk
  `cordis.patch.yml`; instalasi lokal memakai
  `dsh plugin --profile <name> add ./<dir>`. Yang berubah saat instalasi adalah
  dependensi profile dan daftar `dsh.profile.bundles` di `package.json` profile,
  bukan `cordis.patch.yml` profile — baris `insert` tinggal di patch milik
  bundle. Tersedia jalur `--patch` untuk pengembangan tanpa instalasi.
- Pembacaan sesi yang tahan sesi dingin: `ctx.sessionQuery.readSession(id)`
  mengembalikan log lengkap yang sudah divalidasi replay, termasuk sesi yang
  tidak sedang hidup. Jalur ini yang dipakai, bukan parsing JSONL.
- Tidak ada API plugin terdokumentasi untuk "buka file dengan aplikasi default"
  maupun helper download. `openWorkspacePath` adalah Remote yang dipanggil
  klien dan bergantung pada desktop. Membuka file dari sisi Host harus
  dianggap best-effort (lihat Keputusan 9).

## Approaches

Tiga bentuk yang dipertimbangkan (dipilih bersama pemilik sesi):

1. **Satu sesi, beranotasi** — satu HTML per sesi, bukti + peta teknik.
2. **Pustaka lintas sesi** — banyak sesi dalam satu indeks, dikelompokkan
   berdasarkan sidik masalah (file, teks error, pola perintah).
3. **Latihan aktif** — solusi disembunyikan, pembaca menebak langkah berikutnya.

**Dipilih: 1.** Paling cepat memberi nilai, deterministik, offline, dan tidak
butuh model tambahan. 2 dijawab dengan menanam metadata sidik di setiap ekspor
sehingga indeks nanti hanya membaca file yang sudah ada. 3 ditunda karena
memerlukan desain interaksi dan penilaian jawaban; format bukti di (1) adalah
prasyaratnya.

## Keputusan

1. **Pemicu: command `/export-html` di GUI** (bukan `/export`). Tanpa model
   turn, sesuai pola `ctx.commands`. Nama `export` sudah dipakai command
   bawaan `@deepseek-ai/dsh-session-log-export` (mengunduh log sesi sebagai ZIP
   dan menolak argumen), dan registry menolak nama duplikat — jadi nama kita
   harus berbeda. `export-html` dipilih karena eksplisit dan sejalan dengan
   nama perintah di proyek referensi. Alternatif (tool untuk model) ditolak
   karena menambah turn dan membuat ekspor bergantung pada agent — bertentangan
   dengan tujuan. Command bawaan tidak diubah/dimatikan.
   *Konsekuensi:* pengguna mengetik `/export-html` (opsional dengan argumen),
   hasilnya teks path + file dibuka.
2. **Default output `~/.dsh/exports/<tanggal>/<slug>-<timestamp>.html`**, bisa
   dioverride argumen `--output`. Alasan: ini perpustakaan belajar lintas
   proyek, bukan artefak proyek; satu lokasi memudahkan indeks v2 dan tidak
   mengotori repo. *Call saya; mudah diubah ke `./exports` bila kamu mau.*
3. **Pelajaran v1 deterministik, tanpa memanggil model.** Titik keputusan
   dibentuk dari pasangan reasoning-asli → tool call → hasil, bukan ringkasan
   yang dihasilkan ulang. Alasan: kejujuran bukti, biaya nol, tetap offline.
   *Konsekuensi:* "pelajaran" berupa kutipan + pola, bukan esai; jika nanti
   diinginkan ringkasan model, itu opsi terpisah (`--annotate`) yang tidak
   mengubah format dasar.
4. **Redaksi default aktif** untuk API key/token/`{env:VAR}`; bisa dimatikan
   dengan `--no-redact`. Nilai yang diredaksi tetap ditandai agar pembaca tahu
   ada yang disembunyikan.
5. **Satu file, aset inline.** Tidak ada CDN/font/highlighter eksternal.
   Highlighting memakai tokenizer kecil buatan sendiri untuk shell/JSON/diff;
   kalau tidak cukup, vendor library MIT dan inline saat build.
6. **Metadata sidik ditanam sebagai `<script type="application/json"
   id="session-signature">`** di HTML, plus blok manusiawi di header. Isi:
   session id, judul, cwd, model, preset, waktu, file yang disentuh, teks error
   ternormalisasi, keluarga perintah, hitungan tool.
7. **Ekspor adalah snapshot saat command dipanggil**, dan event milik command
   itu sendiri (`command/run`, `command/done` untuk `export-html`) dikeluarkan
   dari laporan — ekspor tidak boleh memuat dirinya sendiri.
8. **Bahasa antarmuka laporan: Indonesia**, istilah teknis (tool, perintah,
   nama file) dibiarkan apa adanya. *Call saya; mengikuti bahasa percakapanmu.*
9. **Membuka file: best-effort dari sisi Host, bukan fitur yang dijamin.**
   Karena tidak ada API plugin resmi untuk membuka file/aplikasi default, v1
   menulis file lalu mencoba `open` (macOS) / `xdg-open` (Linux) / `start`
   (Windows) dan tetap sukses jika pembukaan gagal — teks hasil selalu memuat
   path absolut. Alternatif resmi (route `ctx.webServer` + setengah klien untuk
   `window.open`) ditunda ke v2 karena menuntut bundel klien. *Call saya.*
10. **Plugin ditulis JavaScript murni tanpa dependensi runtime**, sehingga tidak
    ada instance `@deepseek-ai/*` yang perlu dibagi; karenanya tidak ada
    `peerDependencies` (paket `@deepseek-ai/*` tidak dipublikasikan ke npm).
    Batas versi dinyatakan lewat `engines.dsh = ">=0.2.1-rc.3 <0.3.0"` supaya
    bundle ditolak saat start pada host yang tidak cocok.
11. **Lapis data memakai jalur resmi: `ctx.sessionQuery`** (sumber live-preferred
    yang sudah mengambil snapshot sesi hidup), bukan `snapshotEvents()`.
    `Session.snapshotEvents()` ditandai deprecated ("new calls are prohibited")
    di 0.2.1-rc.3. Konsekuensinya handler menjadi async dan meng-inject
    `sessionQuery`; attachment diambil lewat service `attachments`.
12. **Event wajib yang tak dikenal tidak membatalkan ekspor secara buta.**
    Abort hanya untuk event *surface* tak dikenal (yang bisa mengubah pesan);
    tipe log-only yang dikenal tapi belum dipetakan (mis. `job/*`,
    `session-log-*/delivery-accepted`, `agent/inbox/spliced`,
    `subagent/descriptor`, `command/*`, `session/title`) dilipat sebagai
    penanda struktural. Alasan: sesi normal di mesin ini memuat banyak event
    tersebut tanpa `ignorable`, sehingga aturan "abort pada apa pun yang tak
    dipetakan" akan menggagalkan hampir semua ekspor.
13. **System prompt tidak masuk laporan secara default** (opsional lewat
    `--include-system-prompt`, dilipat). Ia instruksi untuk model, bukan teknik
    yang dipelajari, dan ukurannya besar. Percobaan model yang gagal/retry
    (`assistant/attempt`) tetap ditampilkan sebagai bagian siklus error.
14. **Cakupan ekspor: sesi yang memanggil + seluruh keturunan subagent-nya,
    satu HTML per sesi akar.** Sesi anak dirender sebagai bagian bersarang
    dengan header sendiri (judul, model, preset, rentang waktu), dan siklus
    error/perbaikan dihitung per sesi lalu diagregasi di ringkasan akar.
    `--no-descendants` disediakan untuk membatasi ke satu sesi. Kalau command
    dipanggil dari sesi anak, anak itu menjadi akar laporannya sendiri dan
    keturunannya ikut — induknya tidak ditarik ke atas.
    *Alasan:* kerja delegasi sering memuat jejak teknik yang paling berharga.
15. **Kesetiaan penuh secara default**: tidak ada pemotongan teks, seluruh
    output tool dan gambar/attachment di-inline sebagai data URI. File bisa
    besar; ekspor menulis peringatan bila melewati ±10 MB dan menyediakan
    `--no-images` (placeholder) dan `--truncate-tool-output <byte>` sebagai
    jalan keluar. Yang tidak boleh terjadi: pemotongan diam-diam tanpa penanda.



## Isi HTML

Urutan halaman (satu dokumen, navigasi sticky):

1. **Header**: judul sesi, cwd, model, rentang waktu, jumlah turn/langkah/tool,
   tombol tema light/dark/auto, tombol cetak.
2. **Ringkasan sesi** (dihitung, bukan dikarang): berapa pencarian, berapa kali
   gagal, berapa siklus perbaikan, file yang berubah.
3. **Peta teknik**: tabel per jenis teknik (cari teks, baca file, jalankan
   terminal, uji URL, tulis/edit) — berapa kali, contoh perintah, di file mana.
4. **Siklus error → perbaikan**: kartu per siklus; isinya keluaran gagal,
   perubahan yang dilakukan (diff bila ada), dan hasil uji ulang; status
   "berhasil / tidak terbukti".
5. **Titik keputusan**: reasoning yang benar-benar ditulis sebelum aksi, aksi
   yang diambil, dan akibat yang teramati. Dikelompokkan per turn.
6. **Log pencarian**: pola yang dicari, direktori, jumlah hasil — untuk
   memperlihatkan cara mempersempit pencarian.
7. **Kronologi lengkap**: transkrip penuh tanpa pemotongan, prompt user vs
   konteks injeksi dibedakan, tool call dan output panjang bisa dilipat (isinya
   tetap utuh di HTML), diff side-by-side, blok reasoning dilipat default.
8. **Sesi turunan**: satu blok per subagent, bersarang di bawah langkah
   pemanggilnya, dengan header sendiri dan transkripnya; ditandai jelas sebagai
   kerja delegasi, bukan pekerjaan sesi utama.
9. **Uji dirimu**: 3–5 pertanyaan recall yang setiap jawabannya tertaut ke
   bagian bukti (mis. "Kenapa pencarian dipersempit ke `src/` sebelum mengubah
   `auth.ts`?").

Semua bagian punya anchor dan saling tertaut; tanpa JavaScript tetap terbaca.

## Pemetaan data

| Sumber event | Tampilan |
|---|---|
| `session` header | judul, cwd, model, waktu |
| `user/message` (source user) | prompt manusia |
| `user/message` (injeksi/skill/cron) | dilipat, ditandai "konteks" |
| `assistant/message` `message.content` | teks + blok reasoning |
| `assistant/message` `stream` | cadangan bila blok tidak lengkap |
| `tool/call` + `tool/result` (via `callId`) | kartu tool, status, durasi bila ada |
| `tool/result.error` / `isError` | penanda gagal, awal siklus |
| `meta` diff dari tool fs | diff side-by-side |
| `tool/call` bash | perintah + exit code + keluaran |
| `tool/call` web_fetch/web_search | URL/query + status |
| `request/header` config | model/effort, ditampilkan di header |
| `assistant/attempt` | percobaan gagal/retry, bagian dari siklus error |
| `turn/*`, `step/*` | pengelompokan dan nomor langkah |
| `subagent/descriptor` + sesi anak | blok delegasi bersarang |
| blok gambar/attachment | di-inline data URI (atau placeholder dengan `--no-images`) |
| `command/*`, `session/title`, `job/*`, `agent/inbox/*` | penanda struktural, dilipat |

Event *surface* tak dikenal (yang berpotensi mengubah pesan) membuat ekspor
berhenti dengan pesan jelas. Tipe log-only yang dikenal tetapi belum dipetakan
tidak membatalkan ekspor — ia ditandai di laporan, bukan dihilangkan diam-diam.

## Arsitektur plugin

- Satu paket npm (`dsh-export-session`), isinya `index.js` hasil build +
  `cordis.patch.yml` + manifest dengan `dsh.bundle.patch`; dipasang ke profile
  `desktop` (dan `web`) lewat `dsh plugin --profile desktop add ./`.
- `apply(ctx)`: daftarkan command `export-html`; tidak ada listener yang
  mengubah sesi, tidak ada tool yang dilihat model. Service yang di-inject:
  `commands` dan `sessionQuery`; service opsional diambil lewat
  `ctx.get('sessions')` / `ctx.get('attachments')` agar profil tanpa attachment
  store tetap bisa memuat plugin.
- Alur: command handler (async) → session id dari `invocation.agent.session.id`
  → `ctx.sessionQuery.readSession(id)` (snapshot live-preferred, tervalidasi
  replay) → temukan sesi anak lewat `traceSession(id)` → baca tiap anak → muat
  attachment yang dirujuk → bangun model dokumen (parser murni) → render HTML
  (template murni + escaping) → tulis atomik → kembalikan teks path → coba buka
  file.
- Pemisahan modul: `session-graph` (root + keturunan), `normalize` (event → IR),
  `analyze` (IR → peta teknik, siklus, keputusan, kuis), `signature`, `render`
  (IR → HTML string), `redact`, `slug`, `files` (tulis/buka/path), `plugin`
  (registrasi command). Semua kecuali `plugin` dan `files` murni dan bisa diuji
  tanpa host.
- Karena plugin berjalan sebagai kode Host, penulisan memakai `node:fs` biasa
  dengan direktori `~/.dsh/exports`; jalur `--output` tetap divalidasi
  (absolut, tidak menimpa file sesi).
- Membuka file: coba pembuka host yang tersedia; kalau gagal, kembalikan path
  dan status "buka manual" — kegagalan membuka bukan kegagalan ekspor.
- Kegagalan menulis dilaporkan sebagai `{ kind: 'error', text }`; tidak ada file
  setengah jadi (tulis ke `.tmp` di direktori tujuan lalu rename).

## Instalasi dan pemakaian

```sh
# pengembangan: tanpa instalasi
dsh web --patch ./export-sessions-html/cordis.patch.yml

# pemakaian normal — profile yang menyajikan GUI ini adalah "desktop"
dsh plugin --profile desktop add ./export-sessions-html
dsh --profile desktop --dump-config   # pastikan layer + row plugin muncul
```

Bundle membership baru berlaku setelah proses `dsh` di-restart; jadi langkah
terakhir pemasangan adalah menutup dan membuka kembali aplikasi. `dsh plugin`
menulis ke `~/.dsh/profiles/...`, di luar workspace sesi — perintah ini
dijalankan oleh pemilik mesin (atau dengan persetujuan akses penuh), bukan
diam-diam oleh agent.

Di GUI: `/export-html` → file dibuat dan dibuka. Varian argumen:

| Argumen | Arti |
|---|---|
| `--output <path>` | lokasi file |
| `--title <teks>` | judul laporan |
| `--theme light\|dark\|auto` | tema awal |
| `--no-redact` | matikan redaksi |
| `--no-open` | jangan buka browser |
| `--include-injected` | tampilkan konteks injeksi tanpa dilipat |
| `--include-system-prompt` | sertakan system prompt (dilipat) |
| `--no-descendants` | jangan sertakan sesi subagent |
| `--no-images` | gambar jadi placeholder, bukan data URI |
| `--truncate-tool-output <byte>` | potong output tool di ambang tertentu (default: tidak) |

## Risiko

- **Reasoning hilang** — beberapa model/route tidak mengirim reasoning; bagian
  titik keputusan jadi kosong dan harus jujur menyatakan "tidak tersedia",
  bukan diisi tebakan.
- **Ukuran file** — kesetiaan penuh berarti sesi panjang dengan banyak gambar
  bisa menghasilkan file belasan MB dan lambat dibuka. Mitigasi: peringatan
  ukuran, `--no-images`, dan `--truncate-tool-output`; tanpa pemotongan
  diam-diam.
- **Attachment tidak tersedia** — attachment bisa sudah dibersihkan dari store;
  gambar yang hilang ditampilkan sebagai placeholder berlabel, bukan diabaikan.
- **Sesi turunan besar** — subagent bisa menambah puluhan MB; `--no-descendants`
  adalah jalan keluar, dan ringkasan akar harus menghitung ulang tanpa anak.
- **API belum stabil** — DSH 0.2.1-rc.3; pakai tipe publik dan uji terhadap
  sesi nyata agar perubahan kecil ketahuan.
- **Kode Host tepercaya** — plugin berjalan dengan izin proses `dsh`; hanya
  boleh menulis ke folder ekspor dan tidak boleh mengirim data keluar.

## Pengujian

- Unit: slug, escaping, redaksi, parser event (fixture JSONL), deteksi siklus,
  pemetaan tool, metadata sidik, event tak dikenal (surface vs log-only),
  penggabungan sesi anak.
- Integrasi: render satu sesi fixture + satu anak → cek struktur & anchor,
  tidak ada aset eksternal, HTML valid, gambar ter-inline.
- Uji beban: sesi nyata panjang (satu dengan error berulang, satu dengan
  compaction, satu dengan subagent) — waktu render dan ukuran file tercatat.
- Instalasi: **dijalankan pemilik mesin** dengan profile percobaan
  (`plugin-lab`) supaya profile `desktop` tidak tersentuh sampai lolos:
  `dsh plugin add`, `--dump-config` menunjukkan layer dan row, `/export-html`
  berjalan, lalu `remove` bersih.
- Invarian sesi: setelah `/export-html`, tidak boleh ada event baru bertipe
  `turn/start`, `user/message`, `assistant/message`, atau `tool/*`; yang
  bertambah hanya `command/run` dan `command/done` milik command itu sendiri.
  (Jumlah event total tidak identik — command selalu mencatat dua event.)
- Verifikasi akhir: bukti perintah, path file, ukuran, dan file yang benar-benar
  dibuka di browser. Langkah instalasi/restart yang butuh izin di luar
  workspace dikerjakan pengguna, bukan diklaim agent.

## Yang diserahkan ke builder

- Pemilihan library test dan struktur build (TypeScript, ESM, bundling).
- Heuristik pemilihan "titik keputusan" (batas jumlah, cara memotong reasoning).
- Tokenizer highlighting dan desain visual final.
- Nama final paket dan folder kerja.

