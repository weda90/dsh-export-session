import { patchRetry, patchImport } from './patches.js';
import { terminalFailed, terminalOk } from './terminal-lines.js';

/* The sample is the transcript from docs/designs/template.html: a retry fix
   that fails to compile once, then passes. Keep it realistic — the kit is
   judged on how it renders real tool output. */
export const session = {
  title: 'Tambah retry di http client',
  meta: '23 Nov 2026, 14:02. Model lokal 14B, 2 turn, 6 aksi.',
  footer: 'Selesai dalam 41 dtk. 5.812 token masuk, 1.204 token keluar.',
  shortcuts: [
    { label: 'Turn berikut / sebelum', keys: ['j', 'k'] },
    { label: 'Buka semua reasoning', keys: ['r'] },
    { label: 'Cari', keys: ['/'] },
    { label: 'Unified / split diff', keys: ['d'] },
    { label: 'Ganti tema', keys: ['t'] },
  ],
  turns: [
    {
      id: 't1',
      label: 'Tambah retry dengan backoff',
      time: '14:02',
      request:
        'Request ke API sering gagal sementara. Tambahkan retry dengan backoff di http client.',
      events: [
        {
          type: 'reasoning',
          seconds: 6,
          open: true,
          text: 'Kegagalan sementara biasanya timeout atau 5xx. Error 4xx tidak boleh di-retry karena hasilnya akan sama. Saya pakai backoff eksponensial mulai 200 ms dengan batas 3 percobaan, dan membungkusnya di fungsi terpisah supaya `fetch` tetap pendek dan mudah dites.',
        },
        {
          type: 'tool',
          glyph: '📖',
          name: 'read',
          target: 'src/http.rs',
          status: 'selesai',
          seconds: '0,1 dtk',
        },
        {
          type: 'say',
          text: 'Saya pisahkan logika retry ke `send_with_retry`. Hanya error jaringan dan respons 5xx yang diulang.',
        },
        {
          type: 'diff',
          file: 'src/http.rs',
          patch: patchRetry,
          status: 'diterapkan',
        },
      ],
    },
    {
      id: 't2',
      label: 'Jalankan test',
      time: '14:04',
      request: 'Jalankan test-nya.',
      events: [
        {
          type: 'terminal',
          command: 'cargo test http::',
          exit: 'exit 101',
          tone: 'fail',
          seconds: '2,4 dtk',
          lines: terminalFailed,
        },
        {
          type: 'reasoning',
          seconds: 3,
          open: false,
          text: 'Compiler sudah memberi petunjuk: `sleep` belum di-import. Saya tambahkan `sleep` dan `Duration` dari `tokio::time`, lalu jalankan ulang test yang sama.',
        },
        {
          type: 'diff',
          file: 'src/http.rs',
          patch: patchImport,
          status: 'diterapkan',
        },
        {
          type: 'terminal',
          command: 'cargo test http::',
          exit: 'exit 0',
          tone: 'ok',
          seconds: '3,1 dtk',
          lines: terminalOk,
        },
        {
          type: 'say',
          text: 'Semua test lulus. Request yang gagal sementara kini diulang hingga 3 kali dengan jeda 200 ms, 400 ms, lalu menyerah.',
        },
      ],
    },
  ],
};
