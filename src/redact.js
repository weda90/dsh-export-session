const RULES = [
  {
    name: 'private-key',
    re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    rep: '[PRIVATE KEY REDACTED]',
  },
  { name: 'bearer', re: /\b(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/g, rep: '$1[REDACTED]' },
  {
    name: 'prefixed',
    re: /\b(?:sk-(?:proj-)?[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g,
    rep: '[REDACTED:KEY]',
  },
  {
    name: 'connection',
    re: /\b((?:postgres(?:ql)?|rediss?|mysql|mongodb(?:\+srv)?):\/\/)[^:\s/@?#"'<>]*:[^\s/@?#"'<>]+(?=@)/gi,
    rep: '$1[REDACTED]',
  },
  {
    name: 'kv-secret',
    re: /\b(api[_-]?key|token|secret|password|passwd)(\s*[:=]\s*)(["']?)[^\s"',}{]{8,}\3/gi,
    rep: '$1$2$3[REDACTED:$1]$3',
  },
]

export function redactText(text, enabled = true) {
  if (!enabled || text == null) return text == null ? '' : String(text)
  let out = String(text)
  for (const r of RULES) out = out.replace(r.re, r.rep)
  return out
}

function isObj(v) { return v != null && Object(v) === v }

export function redactDeep(value, enabled = true, seen = new WeakSet()) {
  if (!enabled) return value
  if (value == null) return value
  const asString = Object.prototype.toString.call(value) === '[object String]'
    || (value instanceof String)
  if (asString) return redactText(value, true)
  if (!isObj(value)) return value
  if (seen.has(value)) return value
  seen.add(value)
  if (Array.isArray(value)) return value.map((v) => redactDeep(v, true, seen))
  const out = {}
  for (const [k, v] of Object.entries(value)) out[k] = redactDeep(v, true, seen)
  return out
}
