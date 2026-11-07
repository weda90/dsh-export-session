# export-sessions-html

Ekspor sesi DeepSeek Harness menjadi satu file HTML mandiri (offline, tanpa
CSS/JS eksternal, bisa dicetak ke PDF).

Repo ini punya dua bagian:

- `scripts/export-html.mjs` — skrip yang sudah berjalan sekarang (zero
  dependency, membaca log sesi kanonik `.jsonl.zstd`).
- `docs/issues/` — rencana plugin `dsh-export-session` (EXP-001…EXP-015) beserta
  desain dan spec di `docs/superpowers/`.

## Pakai

Jalankan dari direktori proyek yang sesinya mau diekspor; pemilihan sesi memakai
cwd, sedangkan output default ke root repo ini:

```bash
cd ~/Documents/deepseek-harness/NTFS-Mac
node ../export-sessions-html/scripts/export-html.mjs            # sesi terbaru cwd ini
node ../export-sessions-html/scripts/export-html.mjs --session <id>
node ../export-sessions-html/scripts/export-html.mjs --log <path.jsonl.zstd>
node ../export-sessions-html/scripts/export-html.mjs --out /tmp/laporan.html
```

Hasil: `transcript-<id8>-<timestamp>.html` di root repo ini.

Isi laporan: KPI (turn, pesan, tool call, error, token, durasi), timeline per
turn, reasoning yang bisa dibuka-tutup, argumen + keluaran tool, konteks
injeksi yang diciutkan, dan penanda compaction.

## Catatan

Skrip ini ada karena command `/transcript` dari plugin `dsh-session-export`
1.9.1 gagal pada harness ini (`Cannot read properties of undefined (reading
'map')`): renderer Markdown-nya mengharapkan blok tool-result bersarang,
sedangkan harness menulis blok datar `{type:"text", text}`. Skrip membaca log
kanonik yang sama, jadi tidak terikat versi plugin.
