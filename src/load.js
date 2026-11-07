import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { zstdDecompressSync } from 'node:zlib'

const ZSTD_MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const DSH_HOME = join(homedir(), '.dsh')

function workspaceDirName(cwd) {
  return `--${String(cwd || '').replace(/^\//, '').replaceAll('/', '-')}--`
}

function logFileOf(sessionDir) {
  for (const name of ['session.v4.jsonl.zstd', 'session.v4.jsonl', 'session.jsonl.zstd', 'session.jsonl']) {
    const full = join(sessionDir, name)
    if (existsSync(full)) return full
  }
  return undefined
}

export function findSessionLog(sessionId, cwd) {
  const sid = String(sessionId)
  const dirs = []
  if (cwd) dirs.push(join(DSH_HOME, 'sessions', workspaceDirName(cwd), sid))
  try {
    const base = join(DSH_HOME, 'sessions')
    for (const ws of readdirSync(base)) dirs.push(join(base, ws, sid))
  } catch {}
  for (const dir of dirs) {
    const f = logFileOf(dir)
    if (f) return f
  }
  return undefined
}

function zstdMultiFrame(buffer) {
  const offsets = []
  for (let i = 0; i <= buffer.length - 4; i += 1) {
    if (buffer[i] === ZSTD_MAGIC[0] && buffer[i + 1] === ZSTD_MAGIC[1] && buffer[i + 2] === ZSTD_MAGIC[2] && buffer[i + 3] === ZSTD_MAGIC[3]) offsets.push(i)
  }
  if (offsets.length <= 1) return zstdDecompressSync(buffer)
  const parts = []
  for (let i = 0; i < offsets.length; i += 1) {
    const start = offsets[i]
    const end = offsets[i + 1] ?? buffer.length
    try { parts.push(zstdDecompressSync(buffer.subarray(start, end))) } catch {}
  }
  return Buffer.concat(parts)
}

export function readLogEvents(path) {
  let text
  if (String(path).endsWith('.zstd')) {
    const cli = spawnSync('zstd', ['-dc', '--', path], { encoding: 'buffer', maxBuffer: 512 * 1024 * 1024 })
    if (cli.status === 0 && cli.stdout) text = cli.stdout.toString('utf8')
    else text = zstdMultiFrame(readFileSync(path)).toString('utf8')
  } else {
    text = readFileSync(path, 'utf8')
  }
  const events = []
  for (const line of String(text).split('\n')) {
    if (!line.trim()) continue
    try { events.push(JSON.parse(line)) } catch {}
  }
  return events
}

function toLog(sessionRecord, fallbackId) {
  if (sessionRecord == null || Object(sessionRecord) !== sessionRecord) return null
  const session = sessionRecord.session || sessionRecord.header || sessionRecord.log?.session || {}
  const header = session.header || session
  const events = Array.isArray(sessionRecord.events) ? sessionRecord.events
    : Array.isArray(sessionRecord.log?.events) ? sessionRecord.log.events
    : []
  if (!events.length) return null
  const id = header.id || session.id || fallbackId
  const cwd = header.cwd || header.data?.cwd || session.cwd || ''
  const base = { id, cwd }
  if (header.data != null && Object(header.data) === header.data) Object.assign(base, header.data)
  return { session: base, events }
}

function idOf(x) { return x?.id ?? x?.header?.id ?? x?.session?.header?.id ?? x?.session?.id }
function canTrace(q) { return q != null && q.traceSession instanceof Function }
function canRead(q) { return q != null && q.readSession instanceof Function }

async function collectDescendantIds(ctx, sessionId) {
  const q = ctx?.sessionQuery
  if (!canTrace(q)) return []
  try {
    const trace = await q.traceSession(sessionId)
    const ids = []
    const walk = (nodes) => {
      for (const n of nodes || []) {
        const sid = idOf(n) || idOf(n?.session)
        if (sid && String(sid) !== String(sessionId)) ids.push(String(sid))
        walk(n?.descendants || n?.children)
      }
    }
    walk(trace?.descendants)
    return ids
  } catch { return [] }
}

export async function loadSession(ctx, sessionId, options = {}) {
  const includeDescendants = options.descendants !== false
  const cwd = options.cwd || ''
  const logs = []
  const warnings = []

  const readOne = async (sid) => {
    const q = ctx?.sessionQuery
    if (canRead(q)) {
      try {
        const rec = await q.readSession(sid)
        const log = toLog(rec, sid)
        if (log) return log
      } catch (e) { warnings.push(`readSession(${String(sid).slice(0,8)}): ${e?.message || e}`) }
    }
    const lp = findSessionLog(String(sid), cwd)
    if (lp) {
      try {
        const events = readLogEvents(lp)
        const sessionEv = events.find((e) => e?.type === 'session') || {}
        const data = sessionEv.data != null && Object(sessionEv.data) === sessionEv.data ? sessionEv.data : {}
        return { session: Object.assign({ id: sid, cwd: data.cwd || cwd }, data), events }
      } catch (e) { warnings.push(`log(${String(sid).slice(0,8)}): ${e?.message || e}`) }
    }
    return null
  }

  const root = await readOne(sessionId)
  if (!root) throw new Error(`Could not read session ${sessionId}`)
  logs.push({ id: String(sessionId), log: root, role: 'root' })

  if (includeDescendants) {
    for (const did of await collectDescendantIds(ctx, sessionId)) {
      const d = await readOne(did)
      if (d) logs.push({ id: String(did), log: d, role: 'descendant' })
    }
  }
  return { logs, warnings }
}
