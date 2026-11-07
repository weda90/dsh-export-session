function escLine(s) { return String(s ?? '') }

export function simpleDiff(oldText, newText) {
  const a = String(oldText ?? '').split('\n')
  const b = String(newText ?? '').split('\n')
  // Simple LCS for reasonably small diffs; fall back to replace for huge inputs.
  const max = 4000
  if (a.length * b.length > max * max) {
    return { lines: ['@@ (diff degraded: file too large) @@', ...a.map(l => '- ' + escLine(l)), ...b.map(l => '+ ' + escLine(l))], degraded: true }
  }
  const n = a.length, m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const out = []
  let i = 0, j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push('  ' + escLine(a[i++])); j++ }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push('- ' + escLine(a[i++]))
    else out.push('+ ' + escLine(b[j++]))
  }
  while (i < n) out.push('- ' + escLine(a[i++]))
  while (j < m) out.push('+ ' + escLine(b[j++]))
  return { lines: out, degraded: false }
}

function lower(s) { return (s == null ? '' : '' + s).toLowerCase() }
function isStr(v) { return v != null && Object.prototype.toString.call(v) === '[object String]' }

export function diffForTool(name, rawArguments) {
  let args
  try {
    const ra = rawArguments
    args = isStr(ra) ? JSON.parse(ra) : (ra != null && Object(ra) === ra ? ra : {})
  } catch { return null }
  const tool = lower(name)
  if (tool === 'edit' || tool === 'str_replace_editor' || tool === 'str_replace' || tool.includes('edit')) {
    const file = args.file_path || args.path || args.filePath || ''
    const oldS = args.old_string ?? args.oldString ?? args.old_str
    const newS = args.new_string ?? args.newString ?? args.new_str
    if (isStr(oldS) && isStr(newS)) {
      const d = simpleDiff(oldS, newS)
      return { file, kind: 'edit', ...d }
    }
  }
  if (tool === 'write' || tool === 'create' || tool.includes('write')) {
    const file = args.file_path || args.path || args.filePath || ''
    const content = args.content ?? args.contents ?? args.new_content
    if (isStr(content)) {
      const d = simpleDiff('', content)
      return { file, kind: 'write', ...d }
    }
  }
  if (tool === 'apply_patch' || tool.includes('patch')) {
    const patch = args.patch || args.diff || args.input
    if (isStr(patch)) return { file: args.file_path || args.path || '', kind: 'patch', lines: String(patch).split('\n'), degraded: false }
  }
  return null
}
