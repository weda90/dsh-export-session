# Export Session → HTML Belajar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Perintah `/export-html` di DSH menghasilkan satu file HTML mandiri berisi bukti lengkap sebuah sesi (termasuk subagent) plus lapisan pelajaran deterministik.

**Architecture:** Plugin Cordis tanpa dependensi runtime. Handler command membaca log lewat `ctx.sessionQuery`, menormalkannya menjadi IR murni, menganalisis pola (teknik, siklus error, keputusan), lalu merender satu string HTML dengan CSS/JS inline. Semua modul kecuali `src/plugin.js` dan `src/files.js` bebas dari host dan diuji dengan `node:test`.

**Tech Stack:** Node.js ≥ 22, ESM JavaScript murni (tanpa build step, tanpa TypeScript), `node:test` + `node:assert/strict`.

**Spec:** `docs/superpowers/specs/2026-10-24-export-session-html-design.md`

## Global Constraints

- Nama paket `dsh-export-session`; perintah `export-html` (bukan `export` — sudah dipakai built-in).
- Nol dependensi runtime dan nol `peerDependencies`; satu-satunya field versi: `engines.dsh = ">=0.2.1-rc.3 <0.3.0"` dan `engines.node = ">=22"`.
- Tanpa build step: `main` dan `exports` menunjuk `src/index.js` apa adanya.
- Baca log hanya lewat `ctx.sessionQuery`; dilarang mem-parsing JSONL/zstd sendiri.
- Tanpa panggilan model saat ekspor; tidak ada teks pelajaran yang dikarang.
- Kesetiaan penuh: tidak ada pemotongan diam-diam; pemotongan hanya lewat flag dan selalu diberi penanda.
- Bahasa antarmuka laporan: Indonesia. Identifier kode: Inggris.
- Redaksi aktif secara default.
- Default output: `~/.dsh/exports/YYYY-MM-DD/<stamp>-<slug>.html`.
- Setiap tugas berakhir dengan `git commit`; pesan commit memakai prefiks `feat:`/`test:`/`docs:`.
- Perintah tes: `node --test test/` (harus hijau sebelum commit).

## Review Focus

- **Escaping payload berbahaya** — output tool atau reasoning yang memuat `</script>`, `<style>`, atau HTML mentah tidak boleh merusak dokumen atau blok signature JSON. Diharapkan: tampil sebagai teks, dokumen tetap valid.
- **Sesi turunan hilang** — header menyebut `parentSession` yang lognya sudah tidak ada. Diharapkan: laporan tetap dibuat dengan peringatan eksplisit, bukan gagal total.
- **Event surface tak dikenal** — versi DSH lebih baru menambah event dengan `surfaceOp`. Diharapkan: ekspor berhenti dengan pesan jelas dan tidak meninggalkan file setengah jadi.
- **Sesi kosong** — command dipanggil pada sesi tanpa turn. Diharapkan: HTML valid dengan pesan "belum ada aktivitas", bukan crash.
- **Payload sangat besar** — hasil tool puluhan MB. Diharapkan: isi tetap utuh dan peringatan ukuran muncul; tidak ada OOM diam-diam.

---

## File Structure

```
package.json                     manifest + dsh.bundle
cordis.patch.yml                 insert row untuk plugin
README.md                        instalasi, pemakaian, flag
src/
  index.js                       entry paket: re-export apply
  plugin.js                      Cordis plugin: inject + command registration
  command.js                     parseExportArgs + createExportHandler
  session-graph.js               collectSessionGraph (root + descendants)
  normalize.js                   events → SessionDoc IR
  diff.js                        lineDiff + diffForTool
  analyze.js                     techniques, cycles, decisions, quiz, summary
  signature.js                   buildSignature
  redact.js                      redactText + redactDeep
  render.js                      renderReport + section renderers
  templates.js                   escapeHtml, escapeJsonForScript, CSS/JS strings
  slug.js                        slugify, dateFolder, stamp, exportFileName
  files.js                       resolveOutputPath, writeAtomic, openInBrowser, sizeWarning
test/
  slug.test.js
  command.test.js
  session-graph.test.js
  normalize.test.js
  diff.test.js
  analyze.test.js
  signature.test.js
  redact.test.js
  render.test.js
  files.test.js
  plugin.test.js
  e2e.test.js
  helpers/fixtures.js
```

---

### Task 1: Paket, manifest, dan util nama file

**Files:**
- Create: `package.json`, `cordis.patch.yml`, `.gitignore`
- Create: `src/slug.js`
- Test: `test/slug.test.js`

**Interfaces:**
- Produces:
  - `slugify(text: string): string` — lowercase, hanya `[a-z0-9-]`, maksimal 60 karakter, kosong → `'session'`.
  - `dateFolder(date: Date): string` — `YYYY-MM-DD` menurut waktu lokal.
  - `stamp(date: Date): string` — `YYYYMMDD-HHmmss` menurut waktu lokal.
  - `exportFileName(date: Date, title: string | null): string` — `<stamp>-<slug>.html`.

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/slug.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { slugify, dateFolder, stamp, exportFileName } from '../src/slug.js'

test('slugify membersihkan nama', () => {
  assert.equal(slugify('Perbaiki Auth.ts di src/'), 'perbaiki-auth-ts-di-src')
  assert.equal(slugify('  Banyak   spasi  '), 'banyak-spasi')
  assert.equal(slugify(''), 'session')
  assert.equal(slugify('中文 judul'), 'judul')
  assert.equal(slugify('a'.repeat(80)).length, 60)
})

test('tanggal dan nama file memakai waktu lokal', () => {
  const d = new Date(2026, 9, 25, 0, 30, 5)
  assert.equal(dateFolder(d), '2026-10-25')
  assert.equal(stamp(d), '20261025-003005')
  assert.equal(exportFileName(d, 'Perbaiki Auth'), '20261025-003005-perbaiki-auth.html')
  assert.equal(exportFileName(d, null), '20261025-003005-session.html')
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/slug.test.js`
Expected: FAIL — `Cannot find module '../src/slug.js'`.

- [ ] **Step 3: Tulis `package.json`, `cordis.patch.yml`, `.gitignore`, dan `src/slug.js`**

`package.json`:

```json
{
  "name": "dsh-export-session",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "src/index.js",
  "exports": { ".": "./src/index.js" },
  "files": ["src", "cordis.patch.yml", "README.md"],
  "engines": { "dsh": ">=0.2.1-rc.3 <0.3.0", "node": ">=22" },
  "scripts": { "test": "node --test test/" },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
}
```

`cordis.patch.yml`:

```yaml
- insert:
    - id: export-session-html
      name: dsh-export-session
```

`.gitignore`:

```
node_modules/
.DS_Store
coverage/
```

`src/slug.js` memakai normalisasi `NFKD`, buang combining marks, lalu `replace(/[^a-z0-9]+/g, '-')`, trim `-`, dan potong ke 60 karakter dengan trim ulang.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/slug.test.js`
Expected: PASS 2 tests.

- [ ] **Step 5: Inisialisasi repo dan commit**

```bash
git init
git add package.json cordis.patch.yml .gitignore src/slug.js test/slug.test.js
git commit -m "feat: scaffold package and filename utilities"
```

---

### Task 2: Parser argumen command

**Files:**
- Create: `src/command.js` (bagian parser saja)
- Test: `test/command.test.js`

**Interfaces:**
- Produces:
  - `ExportUsageError extends Error` dengan `name = 'ExportUsageError'`.
  - `parseExportArgs(rawInput: string): ExportOptions` dengan bentuk:

```js
{
  output: string | null,
  title: string | null,
  theme: 'auto' | 'light' | 'dark',
  redact: boolean,
  open: boolean,
  includeInjected: boolean,
  includeSystemPrompt: boolean,
  includeDescendants: boolean,
  includeImages: boolean,
  truncateToolOutput: number | null
}
```

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/command.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseExportArgs, ExportUsageError } from '../src/command.js'

test('default saat tanpa argumen', () => {
  assert.deepEqual(parseExportArgs(''), {
    output: null, title: null, theme: 'auto', redact: true, open: true,
    includeInjected: false, includeSystemPrompt: false, includeDescendants: true,
    includeImages: true, truncateToolOutput: null,
  })
})

test('flag nilai dan boolean', () => {
  const o = parseExportArgs(' --output "/tmp/a b.html" --title Belajar --theme dark --no-redact --no-open --no-descendants --no-images --include-injected --include-system-prompt')
  assert.equal(o.output, '/tmp/a b.html')
  assert.equal(o.title, 'Belajar')
  assert.equal(o.theme, 'dark')
  assert.equal(o.redact, false)
  assert.equal(o.open, false)
  assert.equal(o.includeDescendants, false)
  assert.equal(o.includeImages, false)
  assert.equal(o.includeInjected, true)
  assert.equal(o.includeSystemPrompt, true)
})

test('nilai tidak valid ditolak', () => {
  assert.throws(() => parseExportArgs('--theme neon'), ExportUsageError)
  assert.throws(() => parseExportArgs('--output'), ExportUsageError)
  assert.throws(() => parseExportArgs('--truncate-tool-output 0'), ExportUsageError)
  assert.throws(() => parseExportArgs('--apa-ini'), ExportUsageError)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/command.test.js`
Expected: FAIL — `parseExportArgs is not a function`.

- [ ] **Step 3: Implementasi parser**

Tokenizer mendukung kutip ganda: `rawInput.match(/"([^"]*)"|\S+/g)` lalu buang kutip. Flag boolean men-set field; flag bernilai mengambil token berikutnya dan gagal bila tidak ada. `--truncate-tool-output` wajib bilangan bulat > 0 (parse `Number`, tolak `NaN`). Semua pesan error berbahasa Indonesia, mis. `Opsi tidak dikenal: --apa-ini`.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/command.test.js`
Expected: PASS 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/command.js test/command.test.js
git commit -m "feat: parse export-html command arguments"
```

---

### Task 3: Memuat graf sesi (root + keturunan)

**Files:**
- Create: `src/session-graph.js`
- Test: `test/session-graph.test.js`, `test/helpers/fixtures.js`

**Interfaces:**
- Consumes: tidak ada.
- Produces:
  - `collectSessionGraph(deps, rootId, options): Promise<{ root, descendants, warnings }>`
    - `deps = { sessionQuery }`
    - `options = { includeDescendants?: boolean }` (default `true`)
    - `root`, `descendants[]` berbentuk `{ id, header, events, inheritedEventCount }`
    - `warnings: Array<{ sessionId: string, reason: string }>`
  - Melempar `Error` dengan pesan `Sesi tidak ditemukan: <id>` bila root gagal dibaca.

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/session-graph.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { collectSessionGraph } from '../src/session-graph.js'

function fakeQuery(graph) {
  const byId = new Map(graph.map(s => [s.id, s]))
  return {
    async readSession(id) {
      const s = byId.get(id)
      if (!s) throw new Error('not found')
      return { session: s.header, inheritedEventCount: 0, events: s.events }
    },
    async traceSession(id) {
      const node = s => ({
        session: { header: s.header },
        descendants: graph.filter(c => c.header.parentSession === s.id).map(node),
      })
      return node(byId.get(id))
    },
  }
}

const root = { id: 'r', header: { id: 'r', createdAt: 1, cwd: '/p' }, events: [{ type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } }] }
const child = { id: 'c', header: { id: 'c', parentSession: 'r', origin: 'subagent', createdAt: 2 }, events: [] }
const grandchild = { id: 'g', header: { id: 'g', parentSession: 'c', origin: 'subagent', createdAt: 3 }, events: [] }

test('memuat root dan seluruh keturunan berurutan', async () => {
  const g = await collectSessionGraph({ sessionQuery: fakeQuery([root, child, grandchild]) }, 'r')
  assert.equal(g.root.id, 'r')
  assert.deepEqual(g.descendants.map(s => s.id), ['c', 'g'])
  assert.deepEqual(g.warnings, [])
})

test('includeDescendants false hanya root', async () => {
  const g = await collectSessionGraph({ sessionQuery: fakeQuery([root, child]) }, 'r', { includeDescendants: false })
  assert.deepEqual(g.descendants, [])
})

test('anak yang tidak terbaca jadi peringatan, bukan kegagalan', async () => {
  const query = fakeQuery([root, child])
  query.readSession = async (id) => {
    if (id === 'c') throw new Error('log hilang')
    return { session: root.header, inheritedEventCount: 0, events: root.events }
  }
  const g = await collectSessionGraph({ sessionQuery: query }, 'r')
  assert.equal(g.descendants.length, 0)
  assert.equal(g.warnings[0].sessionId, 'c')
})

test('root tidak ada -> error jelas', async () => {
  await assert.rejects(() => collectSessionGraph({ sessionQuery: fakeQuery([]) }, 'x'), /Sesi tidak ditemukan: x/)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/session-graph.test.js`
Expected: FAIL — modul belum ada.

- [ ] **Step 3: Implementasi**

`readSession` dikonversi ke `{ id, header, events, inheritedEventCount }` dengan `id` dari `result.session.id`. Keturunan ditelusuri dari `traceSession(rootId)` → `lineage.descendants`, rekursif, dengan `Set` untuk mencegah duplikat. Setiap anak dibaca lewat `readSession`; kegagalan per anak ditangkap dan dicatat sebagai warning (Review Focus 2). Bila `deps.sessionQuery?.traceSession` tidak ada, turunkan anak dari `listSessions()` dengan `header.parentSession` (fallback).

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/session-graph.test.js`
Expected: PASS 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/session-graph.js test/session-graph.test.js test/helpers/fixtures.js
git commit -m "feat: load session graph including subagent descendants"
```

---

### Task 4: Normalisasi event menjadi IR

**Files:**
- Create: `src/normalize.js`
- Test: `test/normalize.test.js`

**Interfaces:**
- Produces:
  - `normalizeSession(raw, options): SessionDoc`
  - `UnknownSurfaceEventError extends Error`
  - Bentuk IR:

```js
SessionDoc = {
  id, title, cwd, createdAt, model, preset,
  turns: [{ number, steps: [{
    number,
    user: { text } | null,
    injected: Array<{ source, text }>,
    assistant: { text, reasoning, interrupted },
    tools: ToolRun[],
  }] }],
  attempts: [{ turn, step, text }],
  systemPrompts: string[],
  attachments: {
    images: Array<{ attachmentId, mediaType, data?: Uint8Array, missing?: true }>,
    files: Array<{ attachmentId, name, mediaType?, data?: Uint8Array, missing?: true }>,
  },
  notes: [{ type, count }],           // event log-only yang tidak dipetakan
  warnings: string[]
}
ToolRun = { callId, name, args, rawArguments, result: { text, isError, error, meta } | null }
```

  - `options = { includeSystemPrompt?: boolean }` (default false). System prompt masuk `SessionDoc.systemPrompts` hanya bila flag aktif.

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/normalize.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSession, UnknownSurfaceEventError } from '../src/normalize.js'

const ev = (seq, type, data, extra = {}) => ({ seq, type, time: 1000 + seq, data, ...extra })
const raw = (events) => ({ id: 's', header: { id: 's', cwd: '/p', createdAt: 1, agentPreset: 'standard' }, events })

test('mengelompokkan turn, step, reasoning, dan tool', () => {
  const doc = normalizeSession(raw([
    ev(0, 'turn/start', { turn: 1 }),
    ev(1, 'step/start', { turn: 1, step: 1 }),
    ev(2, 'user/message', { role: 'user', content: [{ type: 'text', text: 'cari auth' }], source: { kind: 'user' } }),
    ev(3, 'assistant/message', {
      turn: 1, step: 1,
      message: { role: 'assistant', content: [
        { type: 'reasoning', text: 'Saya akan mencari dulu.' },
        { type: 'text', text: 'Baik.' },
        { type: 'tool-call', id: 't1', name: 'grep', arguments: '{"pattern":"auth"}' },
      ] },
      stream: [],
    }),
    ev(4, 'tool/call', { turn: 1, step: 1, callId: 't1', name: 'grep', arguments: '{"pattern":"auth"}' }),
    ev(5, 'tool/result', { turn: 1, step: 1, message: { role: 'tool', content: [{ type: 'text', text: 'src/auth.ts' }], isError: false } }),
    ev(6, 'step/end', { turn: 1, step: 1 }),
    ev(7, 'turn/end', { turn: 1, reason: { kind: 'completed' } }),
  ]))
  assert.equal(doc.turns.length, 1)
  assert.equal(doc.turns[0].steps[0].assistant.reasoning, 'Saya akan mencari dulu.')
  assert.equal(doc.turns[0].steps[0].tools[0].result.text, 'src/auth.ts')
  assert.equal(doc.turns[0].steps[0].tools[0].args.pattern, 'auth')
})

test('konteks injeksi dibedakan dari prompt manusia', () => {
  const doc = normalizeSession(raw([
    ev(0, 'user/message', { role: 'user', content: [{ type: 'text', text: 'ctx' }], source: { kind: 'skill-catalog' } }),
    ev(1, 'user/message', { role: 'user', content: [{ type: 'text', text: 'halo' }], source: { kind: 'user' } }),
  ]))
  assert.equal(doc.turns[0].steps[0].injected.length, 1)
  assert.equal(doc.turns[0].steps[0].user.text, 'halo')
})

test('event log-only tak dikenal dicatat, tidak menggagalkan', () => {
  const doc = normalizeSession(raw([ev(0, 'job/registered', { id: 'j1' }), ev(1, 'job/settled', { id: 'j1' })]))
  assert.deepEqual(doc.notes, [{ type: 'job/registered', count: 1 }, { type: 'job/settled', count: 1 }])
})

test('event dengan surfaceOp tak dikenal menggagalkan ekspor', () => {
  assert.throws(() => normalizeSession(raw([ev(0, 'future/message', {}, { surfaceOp: 'append' })])), UnknownSurfaceEventError)
})

test('sesi kosong tetap valid', () => {
  const doc = normalizeSession(raw([]))
  assert.deepEqual(doc.turns, [])
  assert.deepEqual(doc.notes, [])
})

test('command export-html itu sendiri tidak masuk laporan', () => {
  const doc = normalizeSession(raw([
    ev(0, 'turn/start', { turn: 1 }),
    ev(1, 'step/start', { turn: 1, step: 1 }),
    ev(2, 'user/message', { role: 'user', content: [{ type: 'text', text: 'halo' }], source: { kind: 'user' } }),
    ev(3, 'step/end', { turn: 1, step: 1 }),
    ev(4, 'turn/end', { turn: 1, reason: { kind: 'completed' } }),
    ev(5, 'command/run', { name: 'export-html', commandId: 'c1' }),
    ev(6, 'command/done', { name: 'export-html', commandId: 'c1' }),
  ]))
  assert.deepEqual(doc.notes, [])
})

test('system prompt hanya bila diminta', () => {
  const events = [ev(0, 'system/message', { turn: 1, step: 1, message: { role: 'system', content: [{ type: 'text', text: 'prompt' }] } })]
  assert.deepEqual(normalizeSession(raw(events)).systemPrompts, [])
  assert.deepEqual(normalizeSession(raw(events), { includeSystemPrompt: true }).systemPrompts, ['prompt'])
})

test('referensi attachment dikumpulkan dari seluruh log', () => {
  const doc = normalizeSession(raw([
    ev(0, 'user/message', { role: 'user', content: [
      { type: 'image', attachment: { attachmentId: 'a1', mediaType: 'image/png' } },
      { type: 'file', attachment: { attachmentId: 'f1', name: 'laporan.pdf' } },
    ], source: { kind: 'user' } }),
  ]))
  assert.deepEqual(doc.attachments.images.map(x => x.attachmentId), ['a1'])
  assert.deepEqual(doc.attachments.files.map(x => x.name), ['laporan.pdf'])
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/normalize.test.js`
Expected: FAIL — modul belum ada.

- [ ] **Step 3: Implementasi**

Iterasi event berurutan. `turn/start` membuat turn; `step/start` membuat step. `user/message` dengan `data.source.kind === 'user'` masuk `step.user`; source lain masuk `step.injected[]`. `assistant/message`: ambil `message.content` blok `reasoning`/`text`; daftar `tool-call` dipakai untuk membuat `ToolRun` sementara, lalu `tool/call` menambahkan yang belum ada (argumen mentah dari `data.arguments`). `tool/result` dipasangkan lewat `callId` (event `tool/call` menyimpan `callId`; hasilnya punya `message.toolCallId`; bila tidak ada, pakai urutan). `assistant/attempt` masuk `attempts` dengan teks gabungan delta yang bisa dibaca dari `message`/`stream`; bila tidak ada teks, tetap dicatat sebagai `'(percobaan tanpa teks)'`. `system/message` hanya diproses bila `includeSystemPrompt`. `command/run` dan `command/done` dengan `data.name === 'export-html'` dibuang sepenuhnya (self-exclusion); command lain dicatat sebagai catatan. Blok konten `type: 'image'`/`type: 'file'` yang punya `attachment` dikumpulkan ke `doc.attachments` dan di-dedupe per `attachmentId` (nama file ikut dalam kunci file). Event dengan `surfaceOp !== undefined` dan tipe tak dikenal → `UnknownSurfaceEventError`. Tipe tak dikenal tanpa `surfaceOp` → tambah/naikkan hitungan di `notes` (Review Focus 3 & 5).

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/normalize.test.js`
Expected: PASS 8 tests.

- [ ] **Step 5: Commit**

```bash
git add src/normalize.js test/normalize.test.js
git commit -m "feat: normalize session events into document IR"
```

---

### Task 5: Diff untuk tool tulis/edit

**Files:**
- Create: `src/diff.js`
- Test: `test/diff.test.js`

**Interfaces:**
- Produces:
  - `lineDiff(before: string, after: string): Array<{ type: 'ctx'|'add'|'del', text: string, oldNo: number|null, newNo: number|null }>`
  - `diffForTool(toolRun): { path: string, lines: ReturnType<typeof lineDiff>, added: number, removed: number } | null`

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/diff.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { lineDiff, diffForTool } from '../src/diff.js'

test('lineDiff menandai baris berubah', () => {
  const d = lineDiff('a\nb\nc', 'a\nB\nc')
  assert.deepEqual(d.map(l => l.type), ['ctx', 'del', 'add', 'ctx'])
})

test('diff dari argumen edit', () => {
  const r = diffForTool({ name: 'edit', args: { path: 'src/a.js', oldString: 'x', newString: 'y' } })
  assert.equal(r.path, 'src/a.js')
  assert.equal(r.added, 1)
  assert.equal(r.removed, 1)
})

test('diff dari write = semua baris ditambah', () => {
  const r = diffForTool({ name: 'write', args: { file_path: 'new.txt', content: 'satu\ndua' } })
  assert.equal(r.path, 'new.txt')
  assert.equal(r.added, 2)
  assert.equal(r.removed, 0)
})

test('tool lain -> null', () => {
  assert.equal(diffForTool({ name: 'grep', args: { pattern: 'x' } }), null)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/diff.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`lineDiff` memakai LCS baris sederhana (tabel O(n·m) dengan batas aman: bila `n*m > 4_000_000`, jatuh ke diff blok "semua dihapus lalu semua ditambah" dan set `degraded: true` pada hasil). `diffForTool` mendeteksi dari kunci argumen: `oldString`/`newString` → edit; `content` → write (before `''`); `patch` → kembalikan `{ path, lines: [], added: 0, removed: 0, patch }` apa adanya untuk dirender `<pre>` (bukan diff baris). `path` diambil dari `args.path ?? args.file_path ?? args.filePath ?? '(tanpa path)'`.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/diff.test.js`
Expected: PASS 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/diff.js test/diff.test.js
git commit -m "feat: compute line diffs for edit and write tools"
```

---

### Task 6: Peta teknik, siklus error, ringkasan

**Files:**
- Create: `src/analyze.js` (bagian teknik + siklus + ringkasan)
- Test: `test/analyze.test.js`

**Interfaces:**
- Produces:
  - `analyzeTechniques(doc): Array<{ key, label, count, examples: string[] }>` dengan key `search|read|terminal|web|edit|other`.
  - `analyzeCycles(doc): Cycle[]`
    `Cycle = { id, sessionId, startSeq, endSeq, failure: { tool, output }, repairs: Array<{ path, added, removed }>, verification: { command, output, ok } | null, status: 'fixed' | 'unproven' }`
  - `summarize(report): { turns, steps, toolCalls, errors, cycles, fixed, filesTouched, searches }`

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/analyze.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeTechniques, analyzeCycles, summarize } from '../src/analyze.js'

const tool = (name, args, result) => ({ callId: name + Math.random(), name, args, result })
const doc = (runs) => ({
  id: 's', turns: [{ number: 1, steps: [{ number: 1, assistant: { text: '', reasoning: '' }, tools: runs }] }],
})

test('peta teknik menghitung jenis tool', () => {
  const rows = analyzeTechniques(doc([
    tool('grep', { pattern: 'a' }, { text: 'x', isError: false }),
    tool('read', { path: 'a' }, { text: 'x', isError: false }),
    tool('bash', { command: 'npm test' }, { text: 'ok', isError: false }),
    tool('web_fetch', { url: 'http://x' }, { text: '200', isError: false }),
  ]))
  const by = Object.fromEntries(rows.map(r => [r.key, r.count]))
  assert.deepEqual(by, { search: 1, read: 1, terminal: 1, web: 1, edit: 0, other: 0 })
})

test('siklus error ditutup oleh bash sukses setelah edit', () => {
  const cycles = analyzeCycles(doc([
    tool('bash', { command: 'npm test' }, { text: 'FAIL', isError: true, error: { reason: 'exit 1' } }),
    tool('edit', { path: 'a.js', oldString: 'x', newString: 'y' }, { text: 'ok', isError: false }),
    tool('bash', { command: 'npm test' }, { text: 'PASS', isError: false }),
  ]))
  assert.equal(cycles.length, 1)
  assert.equal(cycles[0].status, 'fixed')
  assert.equal(cycles[0].verification.command, 'npm test')
})

test('edit tanpa uji ulang -> unproven', () => {
  const cycles = analyzeCycles(doc([
    tool('bash', { command: 'node x.js' }, { text: 'boom', isError: true }),
    tool('edit', { path: 'x.js', oldString: 'a', newString: 'b' }, { text: 'ok', isError: false }),
  ]))
  assert.equal(cycles[0].status, 'unproven')
  assert.equal(cycles[0].verification, null)
})

test('ringkasan menghitung total', () => {
  const report = { root: doc([tool('grep', {}, { isError: false })]), descendants: [] }
  const s = summarize(report)
  assert.equal(s.toolCalls, 1)
  assert.equal(s.searches, 1)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/analyze.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

Pemetaan nama tool: `grep|glob|search` → `search`; `read|ls|view` → `read`; `bash|terminal|shell` → `terminal`; `web_search|web_fetch` → `web`; `edit|write|apply_patch|multi_edit` → `edit`; sisanya `other`. Selalu kembalikan keenam baris (termasuk yang berjumlah 0) dengan label Indonesia: `Cari teks`, `Baca file`, `Terminal`, `Web`, `Tulis/edit`, `Lainnya`.

Siklus: mulai pada `result.isError === true`; kumpulkan `diffForTool` dari run berikutnya; tutup ketika ada `bash` sukses (`isError === false`) setelah minimal satu repair; `status='fixed'`. Bila turn berakhir atau tool habis tanpa itu → `unproven`. `id` = `${sessionId}:${startSeq}`.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/analyze.test.js`
Expected: PASS 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/analyze.js test/analyze.test.js
git commit -m "feat: analyze technique usage and error-fix cycles"
```

---

### Task 7: Titik keputusan dan pertanyaan recall

**Files:**
- Modify: `src/analyze.js`
- Test: `test/analyze.test.js`

**Interfaces:**
- Produces:
  - `analyzeDecisions(doc, { max = 8 }): Decision[]`
    `Decision = { sessionId, turn, step, reasoning: string, action: string, outcome: string, ok: boolean }`
  - `buildQuiz(report, analysis, { count = 4 }): Array<{ question, anchor }>`

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan ke `test/analyze.test.js`:

```js
import { analyzeDecisions, buildQuiz } from '../src/analyze.js'

test('keputusan hanya dari reasoning yang benar-benar ada', () => {
  const d = { id: 's', turns: [{ number: 1, steps: [
    { number: 1, assistant: { text: '', reasoning: 'Saya cari dulu karena belum tahu struktur.' },
      tools: [tool('grep', { pattern: 'auth' }, { text: 'x', isError: false })] },
    { number: 2, assistant: { text: 'tanpa reasoning', reasoning: '' },
      tools: [tool('bash', { command: 'ls' }, { text: 'ok', isError: false })] },
  ] }] }
  const ds = analyzeDecisions(d)
  assert.equal(ds.length, 1)
  assert.match(ds[0].reasoning, /cari dulu/)
  assert.equal(ds[0].action, 'grep')
})

test('tanpa reasoning -> kosong, bukan tebakan', () => {
  const d = { id: 's', turns: [{ number: 1, steps: [{ number: 1, assistant: { text: 'x', reasoning: '' }, tools: [tool('grep', {}, { isError: false })] }] }] }
  assert.deepEqual(analyzeDecisions(d), [])
})

test('quiz dibatasi dan punya anchor', () => {
  const q = buildQuiz({ root: doc([]), descendants: [] }, { cycles: [], decisions: [] }, { count: 4 })
  assert.ok(q.length <= 4)
  for (const item of q) assert.match(item.anchor, /^#/)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/analyze.test.js`
Expected: FAIL — ekspor belum ada.

- [ ] **Step 3: Implementasi**

`analyzeDecisions` mengambil step dengan `assistant.reasoning` tidak kosong dan minimal satu tool. Prioritas: (1) step tepat setelah siklus error, (2) step yang memuat edit pertama, (3) step dengan pencarian yang mempersempit path, (4) sisanya berurutan. `reasoning` dipotong ke 600 karakter pada batas kalimat terdekat, tanpa parafrase; tambahkan `…` bila terpotong. `ok` = semua tool step itu tidak error. `action` = nama tool pertama + ringkasan argumen (untuk bash: perintah; untuk grep: pola).

`buildQuiz` membuat pertanyaan dari: siklus error (`Mengapa perintah X gagal, dan apa yang diubah?`), keputusan (`Apa alasan langkah Y sebelum Z?`), dan pencarian (`Mengapa pencarian dipersempit ke <path>?`). Anchor menunjuk id bagian (`#cycle-<id>`, `#decision-<n>`, `#search-log`). Bila tidak ada bahan, kembalikan `[]`.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/analyze.test.js`
Expected: PASS 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/analyze.js test/analyze.test.js
git commit -m "feat: extract decision points and recall questions"
```

---

### Task 8: Metadata sidik sesi

**Files:**
- Create: `src/signature.js`
- Test: `test/signature.test.js`

**Interfaces:**
- Produces: `buildSignature(report, { exportedAt }): Signature` dengan bentuk:

```js
{
  schemaVersion: 1,
  sessionId, title, cwd, createdAt, model, preset, exportedAt,
  childSessionIds: string[],
  counts: { turns, steps, toolCalls, errors, cycles, fixed },
  filesTouched: string[],
  commandFamilies: string[],
  errorSignatures: string[]
}
```

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/signature.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSignature } from '../src/signature.js'

const doc = {
  id: 'r', title: 'Belajar', cwd: '/p', createdAt: 1, model: 'm', preset: 'standard',
  turns: [{ number: 1, steps: [{ number: 1, assistant: { text: '', reasoning: '' }, tools: [
    { callId: '1', name: 'bash', args: { command: 'npm test' }, result: { text: 'Error: boom at /p/x.js:12', isError: true, error: { reason: 'exit 1' } } },
    { callId: '2', name: 'edit', args: { path: 'src/a.js', oldString: 'a', newString: 'b' }, result: { isError: false, text: '' } },
  ] }] }],
}
const report = { root: doc, descendants: [{ ...doc, id: 'c' }] }

test('sidik memuat anak, file, dan error ternormalisasi', () => {
  const s = buildSignature(report, { exportedAt: 99 })
  assert.equal(s.sessionId, 'r')
  assert.deepEqual(s.childSessionIds, ['c'])
  assert.deepEqual(s.filesTouched.sort(), ['src/a.js'])
  assert.equal(s.commandFamilies[0], 'npm')
  assert.ok(s.errorSignatures.length >= 1)
  assert.ok(!s.errorSignatures[0].includes('/p/x.js'))
  assert.equal(s.exportedAt, 99)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/signature.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`errorSignatures`: ambil `result.error.reason` atau 120 karakter pertama `result.text`; normalisasi dengan mengganti path absolut (`/[^\s:]+\.(js|ts|tsx|jsx|py|go|rs|json|md)/g` → `<file>`), angka (`\d+` → `<n>`), dan whitespace berlebih. `commandFamilies`: token pertama perintah bash, unik, urut abjad. `filesTouched`: union `diffForTool(...).path` dari semua dokumen. Urut abjad agar stabil.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/signature.test.js`
Expected: PASS 1 test.

- [ ] **Step 5: Commit**

```bash
git add src/signature.js test/signature.test.js
git commit -m "feat: build session signature metadata"
```

---

### Task 9: Redaksi

**Files:**
- Create: `src/redact.js`
- Test: `test/redact.test.js`

**Interfaces:**
- Produces:
  - `redactText(text: string): { text: string, count: number }`
  - `redactSessionDoc(doc, { redact }): { doc, count }` — `redact=false` mengembalikan dokumen apa adanya.

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/redact.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { redactText, redactSessionDoc } from '../src/redact.js'

test('menyensor pola rahasia yang jelas', () => {
  const { text, count } = redactText('key sk-abc123XYZ789 dan ghp_aaaa1111bbbb2222cccc')
  assert.ok(!text.includes('sk-abc123XYZ789'))
  assert.ok(text.includes('[REDACTED:openai-key]'))
  assert.ok(text.includes('[REDACTED:github-token]'))
  assert.equal(count, 2)
})

test('idempoten', () => {
  const once = redactText('api_key = "abcd1234"').text
  assert.equal(redactText(once).count, 0)
})

test('redact=false tidak menyentuh apa pun', () => {
  const doc = { turns: [{ steps: [{ assistant: { reasoning: 'sk-abc123XYZ789', text: '' }, tools: [] }] }] }
  const out = redactSessionDoc(doc, { redact: false })
  assert.equal(out.count, 0)
  assert.equal(out.doc.turns[0].steps[0].assistant.reasoning, 'sk-abc123XYZ789')
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/redact.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

Pola: `sk-[A-Za-z0-9_-]{10,}`, `ghp_[A-Za-z0-9]{20,}`, `gho_`, `xox[baprs]-[A-Za-z0-9-]{10,}`, `AKIA[0-9A-Z]{16}`, `-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----`, `Bearer\s+[A-Za-z0-9._-]{20,}`, dan `(api[_-]?key|token|secret)\s*[:=]\s*["']?[A-Za-z0-9._-]{8,}` (pertahankan nama kuncinya). Setiap penggantian menjadi `[REDACTED:<kind>]`. `redactSessionDoc` menelusuri IR dan mengganti semua string (termasuk `args`, `result.text`, `reasoning`, `text`), serta mengembalikan total `count`.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/redact.test.js`
Expected: PASS 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/redact.js test/redact.test.js
git commit -m "feat: redact secrets from exported content"
```

---

### Task 10: Kerangka HTML, escaping, dan aset inline

**Files:**
- Create: `src/templates.js`, `src/render.js` (kerangka)
- Test: `test/render.test.js`

**Interfaces:**
- Produces:
  - `escapeHtml(value: unknown): string`
  - `escapeJsonForScript(value: unknown): string` — `JSON.stringify` lalu `</` → `<\/` dan `\u2028/\u2029` di-escape.
  - `renderReport(report, analysis, signature, options): string` — dokumen HTML lengkap; `options = { theme, includeInjected, includeSystemPrompt, includeImages }`.

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/render.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { escapeHtml, escapeJsonForScript } from '../src/templates.js'
import { renderReport } from '../src/render.js'

const emptyDoc = { id: 's', title: 'Judul <x>', cwd: '/p', createdAt: 1, model: 'm', preset: 'standard', turns: [], attempts: [], notes: [], warnings: [] }
const report = { root: emptyDoc, descendants: [] }
const analysis = { techniques: [], cycles: [], decisions: [], quiz: [], summary: { turns: 0, steps: 0, toolCalls: 0, errors: 0, cycles: 0, fixed: 0, filesTouched: [], searches: 0 } }

test('escaping dan payload script aman', () => {
  assert.equal(escapeHtml('<b>&"'), '&lt;b&gt;&amp;&quot;')
  const s = escapeJsonForScript({ x: '</script><script>alert(1)</script>' })
  assert.ok(!s.includes('</script>'))
  assert.ok(s.includes('<\\/script>'))
})

test('dokumen mandiri tanpa aset eksternal', () => {
  const html = renderReport(report, analysis, { schemaVersion: 1, title: 'x' }, { theme: 'auto', includeInjected: false, includeSystemPrompt: false, includeImages: true })
  assert.match(html, /^<!doctype html>/i)
  assert.match(html, /<html lang="id">/)
  assert.ok(!/<link[^>]+href="https?:/i.test(html))
  assert.ok(!/<script[^>]+src=/i.test(html))
  assert.match(html, /id="session-signature"/)
  assert.match(html, /id="techniques"/)
  assert.match(html, /id="cycles"/)
  assert.match(html, /id="decisions"/)
  assert.match(html, /id="quiz"/)
  assert.match(html, /id="transcript"/)
})

test('sesi kosong tetap menghasilkan laporan valid', () => {
  const html = renderReport(report, analysis, { schemaVersion: 1 }, { theme: 'auto' })
  assert.match(html, /Belum ada aktivitas/)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/render.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`renderReport` menyusun: `<head>` dengan `<style>` inline (CSS variabel untuk tema, `prefers-color-scheme`, aturan cetak), body berisi header, ringkasan, dan placeholder section yang dirender tugas berikutnya (boleh berupa fungsi yang mengembalikan string kosong dulu), lalu `<script type="application/json" id="session-signature">` berisi `escapeJsonForScript(signature)`, dan `<script>` kecil untuk toggle tema + pencarian teks di halaman. Tanpa CDN, tanpa font eksternal, tanpa gambar eksternal.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/render.test.js`
Expected: PASS 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/templates.js src/render.js test/render.test.js
git commit -m "feat: render self-contained html shell"
```

---

### Task 11: Render bukti (transkrip, tool, diff, gambar, anak)

**Files:**
- Modify: `src/render.js`
- Test: `test/render.test.js`

**Interfaces:**
- Consumes: `normalizeSession`, `diffForTool`.
- Produces: `renderTranscript(doc, options): string`, `renderChildren(graph, docs, options): string`.

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan ke `test/render.test.js`:

```js
const docWithTool = {
  ...emptyDoc,
  turns: [{ number: 1, steps: [{ number: 1,
    assistant: { text: 'Baik <script>alert(1)</script>', reasoning: 'cari dulu' },
    user: { text: 'perbaiki auth' }, injected: [],
    tools: [{ callId: 't1', name: 'bash', args: { command: 'npm test' }, result: { text: 'FAIL </script>', isError: true } }],
  }] }],
  systemPrompts: [],
}

test('transkrip meng-escape payload dan menyimpan teks utuh', () => {
  const html = renderReport({ root: docWithTool, descendants: [] }, analysis, {}, { theme: 'auto' })
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.ok(!html.includes('<script>alert(1)</script>'))
  assert.ok(html.includes('FAIL &lt;/script&gt;'))
  assert.match(html, /<details/)
})

test('gambar inline sebagai data URI, dan placeholder saat --no-images', () => {
  const withImage = structuredClone(docWithTool)
  withImage.attachments = { images: [{ attachmentId: 'a1', mediaType: 'image/png', data: new Uint8Array([137, 80, 78, 71]) }], files: [] }
  const a = renderReport({ root: withImage, descendants: [] }, analysis, {}, { theme: 'auto', includeImages: true })
  assert.match(a, /src="data:image\/png;base64,/)
  const b = renderReport({ root: withImage, descendants: [] }, analysis, {}, { theme: 'auto', includeImages: false })
  assert.match(b, /gambar tidak disertakan/)
})

test('sesi anak dirender bersarang', () => {
  const child = { ...docWithTool, id: 'c', title: 'Anak' }
  const html = renderReport({ root: emptyDoc, descendants: [child] }, analysis, {}, { theme: 'auto' })
  assert.match(html, /id="session-c"/)
  assert.match(html, /Anak/)
})

test('payload besar tidak dipotong diam-diam', () => {
  const big = 'x'.repeat(2 * 1024 * 1024)
  const d = structuredClone(docWithTool)
  d.turns[0].steps[0].tools[0].result.text = big
  const html = renderReport({ root: d, descendants: [] }, analysis, {}, { theme: 'auto' })
  assert.ok(html.includes(big))
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/render.test.js`
Expected: FAIL — fungsi/penanda belum ada.

- [ ] **Step 3: Implementasi**

Per turn/step: kartu user (dan `injected` dalam `<details>` hanya bila `includeInjected`), kartu assistant (teks + reasoning dalam `<details>`), per tool: header nama + ringkasan argumen, hasil di `<details>` (kecuali error → terbuka), diff side-by-side untuk `diffForTool`, `<pre>` untuk patch mentah. Gambar: `data:${mediaType};base64,${Buffer.from(data).toString('base64')}` bila `includeImages`, selain itu placeholder. Anak: section `id="session-<id>"` berisi judul + transkripnya, ditempatkan setelah transkrip akar. Lampiran: section `id="attachments"` merender `doc.attachments.images` (data URI, atau teks `gambar tidak disertakan` saat `--no-images`, atau `gambar hilang`) dan `doc.attachments.files` (tautan `<a download>` berisi data URI, atau `file hilang`). Tidak ada pemotongan teks.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/render.test.js`
Expected: PASS 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/render.js test/render.test.js
git commit -m "feat: render transcript evidence with diffs and images"
```

---

### Task 12: Render pelajaran (peta teknik, siklus, keputusan, kuis)

**Files:**
- Modify: `src/render.js`
- Test: `test/render.test.js`

**Interfaces:**
- Consumes: keluaran `analyzeTechniques`, `analyzeCycles`, `analyzeDecisions`, `buildQuiz`, `summarize`.
- Produces: section HTML dengan id `techniques`, `cycles`, `decisions`, `quiz`.

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan:

```js
const richAnalysis = {
  summary: { turns: 1, steps: 1, toolCalls: 2, errors: 1, cycles: 1, fixed: 1, filesTouched: ['a.js'], searches: 1 },
  techniques: [{ key: 'search', label: 'Cari teks', count: 1, examples: ['grep auth'] }],
  cycles: [{ id: 's:3', sessionId: 's', failure: { tool: 'bash', output: 'FAIL' }, repairs: [{ path: 'a.js', added: 1, removed: 1 }], verification: { command: 'npm test', output: 'PASS', ok: true }, status: 'fixed' }],
  decisions: [{ sessionId: 's', turn: 1, step: 1, reasoning: 'Saya cari dulu.', action: 'grep auth', outcome: 'menemukan a.js', ok: true }],
  quiz: [{ question: 'Kenapa grep sebelum edit?', anchor: '#decision-1' }],
}

test('section pelajaran berisi data analisis', () => {
  const html = renderReport({ root: docWithTool, descendants: [] }, richAnalysis, {}, { theme: 'auto' })
  assert.match(html, /Cari teks/)
  assert.match(html, /FAIL/)
  assert.match(html, /Saya cari dulu\./)
  assert.match(html, /Kenapa grep sebelum edit\?/)
  assert.match(html, /href="#decision-1"/)
  assert.match(html, /id="cycle-s:3"/)
})

test('tidak ada reasoning -> pernyataan jujur', () => {
  const a = { ...richAnalysis, decisions: [] }
  const html = renderReport({ root: docWithTool, descendants: [] }, a, {}, { theme: 'auto' })
  assert.match(html, /Reasoning tidak tersedia/)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/render.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

Tabel teknik (label, jumlah, contoh). Kartu siklus: status badge `berhasil`/`belum terbukti`, blok keluaran gagal, daftar perbaikan, blok verifikasi. Daftar keputusan bernomor dengan anchor `id="decision-<n>"`, kutipan reasoning dalam `<blockquote>`, aksi, hasil. Daftar kuis dengan tautan ke anchor. Semua teks di-escape; tidak ada teks analisis yang dihasilkan ulang.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/render.test.js`
Expected: PASS 9 tests.

- [ ] **Step 5: Commit**

```bash
git add src/render.js test/render.test.js
git commit -m "feat: render learning sections from analysis"
```

---

### Task 13: Penulisan file, pembukaan, dan handler command

**Files:**
- Create: `src/files.js`, lanjutkan `src/command.js`
- Test: `test/files.test.js`, `test/command.test.js`

**Interfaces:**
- Produces:
  - `resolveOutputPath({ output, home, now, title }): string` — default `home/.dsh/exports/YYYY-MM-DD/<stamp>-<slug>.html`; menolak path di dalam `home/.dsh/sessions`.
  - `writeAtomic(filePath, content): Promise<{ bytes: number }>`
  - `openInBrowser(filePath, { platform, spawn }): boolean`
  - `sizeWarning(bytes): string | null` — teks peringatan bila `bytes > 10 * 1024 * 1024`.
  - `hydrateAttachments(doc, attachments): Promise<SessionDoc>` — mengisi `data` pada `doc.attachments` lewat `readImage(ref)` / `readFileStream(ref)`; kegagalan per item menjadi `missing: true`, bukan error.
  - `createExportHandler(deps): (invocation) => Promise<CommandResult>` dengan
    `deps = { sessionQuery, sessions, attachments, home, now, openFile, writeFile }` (semua bisa di-fake).

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/files.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs/promises'
import { resolveOutputPath, writeAtomic, sizeWarning, openInBrowser, hydrateAttachments } from '../src/files.js'

test('path default memakai folder tanggal', () => {
  const now = new Date(2026, 9, 25, 1, 2, 3)
  const p = resolveOutputPath({ output: null, home: '/h', now, title: 'Belajar' })
  assert.equal(p, '/h/.dsh/exports/2026-10-25/20261025-010203-belajar.html')
})

test('menolak output di dalam folder sesi', () => {
  assert.throws(() => resolveOutputPath({ output: '/h/.dsh/sessions/x.html', home: '/h', now: new Date(), title: null }), /sessions/)
})

test('writeAtomic menulis dan melaporkan byte', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'exp-'))
  const file = path.join(dir, 'a.html')
  const r = await writeAtomic(file, 'halo')
  assert.equal(r.bytes, 5)
  assert.equal(await fs.readFile(file, 'utf8'), 'halo')
})

test('sizeWarning hanya di atas 10MB', () => {
  assert.equal(sizeWarning(10 * 1024 * 1024), null)
  assert.match(sizeWarning(11 * 1024 * 1024), /10 MB/)
})

test('openInBrowser memakai perintah per platform', () => {
  const calls = []
  openInBrowser('/x/a.html', { platform: 'darwin', spawn: (c, a) => calls.push([c, a]) })
  assert.deepEqual(calls[0][0], 'open')
  openInBrowser('/x/a.html', { platform: 'linux', spawn: (c, a) => calls.push([c, a]) })
  assert.equal(calls[1][0], 'xdg-open')
})

test('hydrateAttachments mengisi data dan menandai yang hilang', async () => {
  const doc = { attachments: { images: [{ attachmentId: 'a1', mediaType: 'image/png' }, { attachmentId: 'a2', mediaType: 'image/png' }], files: [] }, warnings: [] }
  const out = await hydrateAttachments(doc, {
    readImage: async (ref) => { if (ref.attachmentId === 'a1') return { data: new Uint8Array([1]) }; throw new Error('hilang') },
  })
  assert.equal(out.attachments.images[0].data.length, 1)
  assert.equal(out.attachments.images[1].missing, true)
  assert.equal(out.warnings.length, 1)
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/files.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`resolveOutputPath` memakai `path.resolve`; cek `resolved.startsWith(path.join(home, '.dsh', 'sessions') + path.sep)`. `writeAtomic` menulis ke `<file>.tmp-<pid>` lalu `rename`, dan `mkdir -p` direktorinya. `openInBrowser` memakai `spawn(cmd, [filePath], { detached: true, stdio: 'ignore' }).unref()` di dalam `try/catch`; mengembalikan `false` saat gagal. `sizeWarning` memformat MB dengan satu desimal dan menyebut nama file.

`createExportHandler` menjalankan: parse → `collectSessionGraph` → `normalizeSession` per dokumen → `hydrateAttachments` per dokumen (bila `deps.attachments` ada) → `redactSessionDoc` → analisis + signature → `renderReport` → `resolveOutputPath` → `writeAtomic` → `openFile` bila `open`. Setelah menulis, `sizeWarning(bytes)` ditambahkan ke teks hasil bila tidak `null`. Hasil sukses: `{ kind: 'success', text: 'Laporan tersimpan: <path> (<n> KB)' }` + suffix ` — dibuka di browser` atau ` — buka manual`. Semua error ditangkap → `{ kind: 'error', text: 'Ekspor gagal: <pesan>' }`.

`hydrateAttachments` menyalin ref, memanggil `attachments.readImage(ref)` untuk gambar (hasil `{ data, mediaType? }`) dan mengumpulkan `readFileStream(ref)` untuk file; kegagalan satu item → `missing: true` + `warnings.push(...)` (Review Focus 4).

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/files.test.js`
Expected: PASS 6 tests.

- [ ] **Step 5: Tambahkan tes handler dan jalankan**

Tambahkan ke `test/command.test.js` tes: handler sukses menulis file di tmp dan teks memuat path; `openFile` melempar → tetap `success`; `--output` ke folder sesi → `error`; sesi kosong → `success` dan file dibuat.

Run: `node --test test/command.test.js`
Expected: PASS semua.

- [ ] **Step 6: Commit**

```bash
git add src/files.js src/command.js test/files.test.js test/command.test.js
git commit -m "feat: write reports atomically and wire export handler"
```

---

### Task 14: Plugin Cordis dan registrasi command

**Files:**
- Create: `src/plugin.js`, `src/index.js`
- Test: `test/plugin.test.js`

**Interfaces:**
- Produces:
  - `apply(ctx): void` — `inject = ['commands', 'sessionQuery']`; mengambil service opsional lewat `ctx.get('sessions')`, `ctx.get('attachments')`.
  - `src/index.js` me-re-export `{ name, inject, apply }` dari `plugin.js` dan `parseExportArgs` dari `command.js`.
  - Nama plugin: `export-session-html`.

- [ ] **Step 1: Tulis tes yang gagal**

```js
// test/plugin.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, name, inject } from '../src/plugin.js'

test('plugin mendaftarkan command export-html', () => {
  const registered = []
  const ctx = {
    commands: { register: (def) => { registered.push(def); return () => {} } },
    get: () => undefined,
  }
  apply(ctx)
  assert.equal(name, 'export-session-html')
  assert.deepEqual(inject, ['commands', 'sessionQuery'])
  assert.equal(registered.length, 1)
  assert.equal(registered[0].name, 'export-html')
  assert.match(registered[0].description, /HTML/)
  assert.equal(typeof registered[0].handler, 'function')
})

test('nama command berbeda dari command bawaan', () => {
  const registered = []
  apply({ commands: { register: (d) => registered.push(d) }, get: () => undefined })
  assert.notEqual(registered[0].name, 'export')
})
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/plugin.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`apply` membuat handler via `createExportHandler({ sessionQuery: ctx.sessionQuery, sessions: ctx.get('sessions'), attachments: ctx.get('attachments'), home: os.homedir(), now: () => new Date(), openFile: openInBrowser, writeFile: writeAtomic })` lalu `ctx.commands.register({ name: 'export-html', description: 'Ekspor sesi ini menjadi laporan HTML untuk dipelajari ulang', input: { hint: '[--output path] [--theme dark|light|auto]' }, handler })`. Tidak ada listener `session/event`, tidak ada tool.

- [ ] **Step 4: Jalankan tes**

Run: `node --test test/plugin.test.js`
Expected: PASS 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/plugin.js src/index.js test/plugin.test.js
git commit -m "feat: register export-html command plugin"
```

---

### Task 15: Uji end-to-end, README, verifikasi manual

**Files:**
- Create: `test/e2e.test.js`, `test/helpers/fixtures.js` (final), `README.md`
- Modify: tidak ada

**Interfaces:**
- Consumes: seluruh modul.
- Produces: bukti bahwa satu graf sesi (root + anak + gambar + error) menghasilkan file HTML yang lolos semua pemeriksaan.

- [ ] **Step 1: Tulis tes e2e yang gagal**

```js
// test/e2e.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createExportHandler } from '../src/command.js'

test('e2e: root + anak + gambar menghasilkan satu file HTML', async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'home-'))
  // graph fixture: root punya 1 error -> edit -> bash sukses, anak dengan 1 tool, gambar PNG 4 byte
  const handler = createExportHandler({ ...fixtureDeps(home) })
  const r = await handler({ agent: { session: { id: 'r' } }, rawInput: '', signal: new AbortController().signal })
  assert.equal(r.kind, 'success')
  const file = r.text.match(/Laporan tersimpan: (\S+)/)[1]
  const html = await fs.readFile(file, 'utf8')
  assert.match(html, /^<!doctype html>/i)
  assert.match(html, /id="session-c"/)
  assert.match(html, /data:image\/png;base64/)
  assert.match(html, /id="session-signature"/)
  assert.match(html, /Siklus error/)
})
```

`fixtureDeps(home)` disediakan di `test/helpers/fixtures.js` dan mengembalikan `sessionQuery`, `sessions: null`, `attachments` (fake `readImage` → `{ data: new Uint8Array([137,80,78,71]), mediaType: 'image/png' }`), `home`, `now`, `openFile: () => true`, `writeFile`.

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `node --test test/e2e.test.js`
Expected: FAIL — helper belum ada / modul belum lengkap.

- [ ] **Step 3: Lengkapi helper dan README**

`test/helpers/fixtures.js` mengekspor `fixtureSessions()`, `fixtureDeps(home)`, dan pembuat event `ev(seq, type, data)`. README memuat: deskripsi, instalasi (`dsh plugin --profile desktop add ./`, restart), pemakaian `/export-html`, tabel flag, catatan ukuran, cara uninstall. README ditulis bahasa Indonesia.

- [ ] **Step 4: Jalankan seluruh tes**

Run: `npm test`
Expected: PASS semua file tes, 0 gagal.

- [ ] **Step 5: Verifikasi manual (dijalankan pemilik mesin)**

Langkah yang harus dilakukan pengguna, dicatat apa adanya di README:

1. `dsh plugin --profile plugin-lab add ./export-sessions-html` (atau `desktop` bila sudah yakin).
2. `dsh --profile plugin-lab --dump-config` — pastikan layer `dsh-export-session` dan row `export-session-html` muncul.
3. Buka profil itu, jalankan `/export-html --output /tmp/uji.html --no-open`.
4. Laporkan path + ukuran + hasil membuka file; agen memverifikasi isi HTML.

Expected: file ada, bisa dibuka, memuat seluruh transkrip tanpa pemotongan, dan tidak ada event turn/user/assistant/tool baru di sesi (hanya `command/run` + `command/done`).

- [ ] **Step 6: Commit**

```bash
git add test/e2e.test.js test/helpers/fixtures.js README.md
git commit -m "test: add end-to-end report fixture and usage docs"
```

---

## Catatan untuk eksekutor

- Jangan menambah dependensi npm. Bila butuh sesuatu, tulis di `src/`.
- Jangan mengubah file di `~/.dsh/profiles` selama implementasi; pemasangan adalah langkah pengguna.
- Bila API host ternyata berbeda dari rencana (`ctx.sessionQuery`, `ctx.get`, `attachments.readImage`), isolasi perbedaannya di `src/plugin.js` dan `src/command.js`; jangan mengubah modul murni.
- Semua keluaran pengguna (teks command, label laporan) berbahasa Indonesia; pesan error juga.
