import { basename, join, resolve } from 'node:path'
import { homedir } from 'node:os'

export function id8(id) {
  return String(id ?? '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'unknown'
}

export function slugify(text, fallback = 'session') {
  const s = String(text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return s || fallback
}

export function formatStamp(ms = Date.now()) {
  const d = new Date(ms)
  const pad = (n, w = 2) => String(n).padStart(w, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

export function isoDate(ms = Date.now()) {
  const d = new Date(ms)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function defaultOutPath(cwd, sessionId, label, now = Date.now()) {
  const name = `transcript-${id8(sessionId)}-${formatStamp(now)}-${slugify(label)}.html`
  return join(homedir(), '.dsh', 'exports', isoDate(now), name)
}

export function isInsideSessionsDir(filePath) {
  const sessions = resolve(join(homedir(), '.dsh', 'sessions')) + '/'
  const target = resolve(filePath)
  return target.startsWith(sessions) || target === resolve(join(homedir(), '.dsh', 'sessions'))
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function escapeAttr(value) {
  return escapeHtml(value).replace(/'/g, '&#39;')
}

export function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0)
}

export function formatDuration(ms) {
  const total = Math.max(0, Math.round((Number(ms) || 0) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}j ${m}m`
  if (m > 0) return `${m}m ${s}d`
  return `${s}d`
}

export function stamp(ms) {
  try {
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms))
  } catch {
    try { return new Date(ms).toISOString() } catch { return '' }
  }
}

export function shortName(name) {
  return basename(String(name ?? 'tool')).replace(/[^a-zA-Z0-9_-]+/g, '').slice(0, 2).toLowerCase() || 'tl'
}
