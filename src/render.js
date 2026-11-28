import { escapeHtml, escapeAttr, id8, formatNumber, formatDuration, stamp } from './utils.js'
import { diffForTool } from './diff.js'

function fmtTime(ms) { return ms ? stamp(ms) : '' }
function isStr(v) { return v != null && Object.prototype.toString.call(v) === '[object String]' }

function renderRichText(text) {
  const esc = escapeHtml(String(text ?? ''))
  const parts = esc.split(/(```[\s\S]*?```)/g)
  return parts.map((part) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3).replace(/^[^\n]*\n/, '')
      return `<pre class="fence">${inner}</pre>`
    }
    return `<p>${part.replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br>')}</p>`
  }).join('')
}

function badge(name) {
  const s = String(name || '?')
  const t = s.toLowerCase().replace(/[^a-z]/g, '').slice(0, 2) || s.slice(0, 2)
  return `<span class="badge" title="${escapeAttr(s)}">${escapeHtml(t)}</span>`
}

function formatArgsReadable(name, rawArguments) {
  let args
  try { args = isStr(rawArguments) ? JSON.parse(rawArguments) : (rawArguments != null && Object(rawArguments) === rawArguments ? rawArguments : null) }
  catch { args = null }
  if (!args) return null
  const tool = String(name || '').toLowerCase()
  if (tool === 'bash' || tool === 'shell' || tool === 'terminal_send') {
    const cmd = args.command ?? args.cmd ?? args.text
    if (isStr(cmd)) return { kind: 'bash', command: cmd, cwd: args.workdir || args.cwd || '', description: args.description || '' }
  }
  if (tool === 'read' || tool === 'read_image') {
    const p = args.file_path || args.path
    if (isStr(p)) return { kind: 'kv', rows: [['file', p], args.offset != null ? ['offset', String(args.offset)] : null, args.limit != null ? ['limit', String(args.limit)] : null].filter(Boolean) }
  }
  // generic key-values (no JSON blob)
  const entries = Object.entries(args)
  if (!entries.length) return null
  const rows = entries.slice(0, 16).map(([k, v]) => [k, isStr(v) ? v : (v == null ? '' : JSON.stringify(v, null, 2))])
  if (entries.length > 16) rows.push(['…', `+${entries.length - 16} more`])
  return { kind: 'kv', rows }
}

function renderBashBox(command, output, isError) {
  const out = String(output ?? '').trimEnd()
  return `<div class="bash-box${isError ? ' err' : ''}">`
    + `<div class="bash-input">${escapeHtml(String(command ?? ''))}</div>`
    + (out ? `<div class="bash-output">${escapeHtml(out)}</div>` : '')
    + `</div>`
}

function renderKV(rows) {
  return `<div class="kv">` + rows.map(([k, v]) => {
    const val = String(v ?? '')
    const multi = val.includes('\n') || val.length > 140
    return `<div class="kv-row"><span class="kv-k">${escapeHtml(k)}</span>`
      + (multi ? `<pre class="kv-v">${escapeHtml(val)}</pre>` : `<span class="kv-v">${escapeHtml(val)}</span>`)
      + `</div>`
  }).join('') + `</div>`
}

function renderDiff(diff) {
  if (!diff) return ''
  const kindLabel = diff.kind === 'write' ? 'write/create' : diff.kind === 'patch' ? 'patch' : 'edit'
  const rows = (diff.lines || []).map((line) => {
    const s = String(line)
    let cls = 'context'
    let text = s
    if (s.startsWith('+ ')) { cls = 'addition'; text = s.slice(2) }
    else if (s.startsWith('- ')) { cls = 'deletion'; text = s.slice(2) }
    else if (s.startsWith('  ')) { cls = 'context'; text = s.slice(2) }
    else if (s.startsWith('@@')) { cls = 'hunk'; text = s }
    return `<div class="diff-line ${cls}">${escapeHtml(text)}</div>`
  }).join('')
  return `<div class="diff-container">`
    + `<div class="diff-header"><span>📄 ${escapeHtml(diff.file || '(file)')}</span><span class="muted">${escapeHtml(kindLabel)}${diff.degraded ? ' · degraded' : ''}</span></div>`
    + `<div class="diff-body">${rows}</div>`
    + `</div>`
}

function renderCall(block) {
  const name = block.name || 'tool'
  const lower = name.toLowerCase()
  const failed = block.result?.isError === true
  const status = block.result ? (failed ? '<span class="chip err">error</span>' : '<span class="chip ok">ok</span>') : '<span class="chip">pending</span>'
  const outText = block.result?.text || ''
  const chars = outText.length ? ` <span class="chip">${formatNumber(outText.length)} chars</span>` : ''
  const diff = diffForTool(name, block.rawArguments || block.arguments)

  let body = ''
  const readable = formatArgsReadable(name, block.rawArguments || block.arguments)
  if (readable && readable.kind === 'bash') {
    // terminal style: input + output together (not JSON)
    if (readable.description) body += `<div class="muted small">${escapeHtml(readable.description)}</div>`
    body += renderBashBox(readable.command, outText, failed)
  } else {
    // create/edit/write -> show diff (VS Code style) prominently; also show readable args if no diff
    if (diff && (lower.includes('edit') || lower.includes('write') || lower.includes('create') || lower.includes('patch') || lower.includes('str_replace'))) {
      body += renderDiff(diff)
    } else if (readable && readable.kind === 'kv') {
      body += `<details class="sub" ${diff ? '' : 'open'}><summary>input</summary>${renderKV(readable.rows)}</details>`
      if (diff) body += renderDiff(diff)
    } else if (diff) {
      body += renderDiff(diff)
    }
    if (!(readable && readable.kind === 'bash') && outText) {
      body += `<details class="sub"><summary>output${failed ? ' (error)' : ''}</summary><pre class="fence">${escapeHtml(outText)}</pre></details>`
    }
  }

  return `<div class="tool"><div class="tool-head">${badge(name)}<strong>${escapeHtml(name)}</strong>${status}${chars}</div>${body || '<div class="muted small">(no details)</div>'}</div>`
}

function renderBlock(block) {
  if (block.type === 'reasoning') return `<details class="reasoning"><summary>reasoning</summary><pre class="fence">${escapeHtml(block.text || '')}</pre></details>`
  if (block.type === 'text') return `<div class="rich">${renderRichText(block.text || '')}</div>`
  if (block.type === 'call') return renderCall(block)
  return `<div class="muted small">[${escapeHtml(block.label || block.type)}]</div>`
}

function renderEntry(kind, who, body, seq) {
  return `<section class="entry ${kind}" data-seq="${escapeAttr(seq ?? '')}"><div class="who">${escapeHtml(who)}</div><div class="bubble">${body}</div></section>`
}

export function renderHtml(view, options = {}) {
  const theme = options.theme || 'auto'
  const title = options.title || `Transcript ${id8(view.id)}`
  const entries = []
  for (const item of view.items || []) {
    if (item.kind === 'user') entries.push(renderEntry('user', 'user', `<div class="rich">${renderRichText(item.text)}</div>`, item.seq))
    else if (item.kind === 'assistant') entries.push(renderEntry('assistant', 'assistant', (item.blocks||[]).map(renderBlock).join('') || '<div class="muted">(empty)</div>', item.seq))
    else if (item.kind === 'context') entries.push(`<details class="entry context" data-seq="${escapeAttr(item.seq)}"><summary class="who">context</summary><div class="bubble"><pre class="fence">${escapeHtml(String(item.text||'').slice(0,8000))}</pre></div></details>`)
    else if (item.kind === 'command') entries.push(renderEntry('command', 'command', `<strong>${escapeHtml(item.name||'')}</strong><pre class="fence">${escapeHtml(item.text||'')}</pre>`, item.seq))
    else if (item.kind === 'command-exec') entries.push(renderEntry('command', 'command', `<pre class="fence">${escapeHtml(item.text||item.command||'')}</pre>`, item.seq))
    else if (item.kind === 'divider') entries.push(`<div class="divider"><span>jeda ${formatDuration(item.durationMs||0)}</span></div>`)
    else if (item.kind === 'compacted') entries.push(`<div class="divider"><span>context compacted${item.reason?': '+escapeHtml(item.reason):''}</span></div>`)
    else if (item.kind === 'orphan-result') entries.push(`<div class="divider"><span>orphan tool result${item.isError?' (error)':''}</span></div><pre class="fence">${escapeHtml(item.text||'')}</pre>`)
  }

  const head = view.model?.model ? `${escapeHtml(view.model.provider||'')}/${escapeHtml(view.model.model)}` : ''
  const kpis = [
    ['Turns', view.turnCount], ['Messages', (view.counters.user||0)+(view.counters.assistant||0)],
    ['Tool Calls', view.counters.toolCalls], ['Tool Errors', view.counters.toolErrors],
    ['Tokens in', formatNumber(view.usage.input||0)], ['Tokens out', formatNumber(view.usage.output||0)],
  ].map(([k,v])=>`<div class="kpi"><div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(String(v))}</div></div>`).join('')

  const desc = (view.descendants||[]).length ? `<div class="muted">Termasuk ${view.descendants.length} sesi descendant.</div>` : ''
  const warns = (view.warnings||[]).length ? `<details class="warns"><summary>Peringatan (${view.warnings.length})</summary><pre class="fence">${escapeHtml(view.warnings.join('\n'))}</pre></details>` : ''

  return `<!doctype html>
<html lang="id" data-theme="${escapeAttr(theme)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(title)}</title>
<style>
:root{--bg:#f6f8fc;--panel:#ffffff;--ink:#172033;--muted:#5b6b86;--line:#d9e1ef;--accent:#2563eb;--ok:#0f766e;--err:#b42318;--code:#f1f5f9}
:root[data-theme="dark"]{--bg:#0b1020;--panel:#121a2b;--ink:#e8eefc;--muted:#9fb0d0;--line:#26324a;--accent:#6aa6ff;--ok:#38d39f;--err:#ff7a90;--code:#0b1326}
@media(prefers-color-scheme:dark){:root[data-theme="auto"]{--bg:#0b1020;--panel:#121a2b;--ink:#e8eefc;--muted:#9fb0d0;--line:#26324a;--accent:#6aa6ff;--ok:#38d39f;--err:#ff7a90;--code:#0b1326}}
*{box-sizing:border-box} body{margin:0;font:14px/1.55 ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg);color:var(--ink)}
main{max-width:1100px;margin:0 auto;padding:20px}
header{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:20px;margin-bottom:16px;box-shadow:0 4px 6px -1px rgba(0,0,0,.05)}
h1{margin:0 0 8px;font-size:22px;color:var(--accent)}
.meta{display:flex;flex-wrap:wrap;gap:12px;color:var(--muted);font-size:13px;margin-bottom:12px}
.muted{color:var(--muted)} .small{font-size:12px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:12px}
.kpi{background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px 12px}.kpi .k{font-size:12px;color:var(--muted)}.kpi .v{font-size:18px;font-weight:700}
.toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 18px}
.toolbar button{border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:8px 12px;border-radius:8px;cursor:pointer;font-weight:500}
.toolbar button:hover{background:var(--accent);color:#fff;border-color:var(--accent)}
.entry{display:grid;grid-template-columns:86px 1fr;gap:10px;margin:14px 0}
.who{font-weight:700;color:var(--muted);text-transform:uppercase;font-size:11px;padding-top:8px}
.bubble{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0;box-shadow:0 1px 3px rgba(0,0,0,.02)}
.entry.user .bubble{border-color:color-mix(in srgb,var(--accent) 35%,var(--line))}
.entry.assistant .bubble{border-color:color-mix(in srgb,var(--ok) 25%,var(--line))}
details.entry.context{display:block;margin:10px 0} details.entry.context>summary.who{cursor:pointer;padding:4px 0}
pre,.fence{background:var(--code);border:1px solid var(--line);border-radius:8px;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;margin:8px 0}
code{background:var(--code);padding:2px 6px;border-radius:4px;font-family:ui-monospace,monospace;font-size:13px}
/* Terminal / bash */
.bash-box{background:#0f172a;color:#e2e8f0;border-radius:8px;padding:10px 12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;margin:8px 0;border:1px solid #1e293b}
.bash-box.err{border-color:color-mix(in srgb,var(--err) 50%,#1e293b)}
.bash-input{color:#38bdf8;margin-bottom:6px;white-space:pre-wrap;word-break:break-word}
.bash-input::before{content:"$ ";color:#94a3b8;font-weight:bold}
.bash-output{color:#cbd5e1;white-space:pre-wrap;word-break:break-word;border-top:1px solid #1e293b;padding-top:6px;margin-top:4px;max-height:420px;overflow:auto}
/* VS Code diff */
.diff-container{border:1px solid var(--line);border-radius:8px;margin:10px 0;overflow:hidden;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px}
.diff-header{background:var(--code);padding:6px 10px;border-bottom:1px solid var(--line);font-weight:600;color:var(--muted);display:flex;justify-content:space-between;gap:8px}
.diff-body{background:var(--panel)}:root[data-theme="dark"] .diff-body{background:#0b1326}@media(prefers-color-scheme:dark){:root[data-theme="auto"] .diff-body{background:#0b1326}}
.diff-line{padding:1px 10px;white-space:pre-wrap;word-break:break-word;border-left:3px solid transparent}
.diff-line.addition{background:rgba(34,197,94,.15);color:#15803d;border-left-color:#22c55e}
.diff-line.deletion{background:rgba(239,68,68,.15);color:#b91c1c;border-left-color:#ef4444}
:root[data-theme="dark"] .diff-line.addition{color:#4ade80}:root[data-theme="dark"] .diff-line.deletion{color:#f87171}
@media(prefers-color-scheme:dark){:root[data-theme="auto"] .diff-line.addition{color:#4ade80}:root[data-theme="auto"] .diff-line.deletion{color:#f87171}}
.diff-line.hunk{color:var(--accent);background:color-mix(in srgb,var(--accent) 8%,transparent)}
/* tools */
.tool{border:1px solid var(--line);border-radius:10px;padding:10px;margin:10px 0;background:var(--bg)}
.tool-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.badge{display:inline-grid;place-items:center;min-width:24px;height:24px;padding:0 4px;border-radius:6px;background:var(--accent);color:#fff;font-size:11px;font-weight:700}
.chip{display:inline-block;font-size:11px;padding:2px 8px;border:1px solid var(--line);border-radius:999px;color:var(--muted)}
.chip.ok{color:var(--ok);border-color:color-mix(in srgb,var(--ok) 45%,var(--line))}.chip.err{color:var(--err);border-color:color-mix(in srgb,var(--err) 45%,var(--line))}
.sub>summary{cursor:pointer;color:var(--muted);font-size:12px;font-weight:600}
.kv{margin:6px 0}.kv-row{display:grid;grid-template-columns:140px 1fr;gap:8px;align-items:start;padding:3px 0;border-top:1px solid var(--line)}
.kv-k{color:var(--muted);font:12px ui-monospace,monospace}.kv-v{font:12.5px ui-monospace,monospace;white-space:pre-wrap;word-break:break-word}pre.kv-v{margin:0;padding:6px 8px}
.divider{text-align:center;color:var(--muted);font-size:12px;margin:16px 0;position:relative}
.divider::before{content:"";position:absolute;left:0;top:50%;width:100%;height:1px;background:var(--line);z-index:1}
.divider span{background:var(--bg);padding:0 10px;position:relative;z-index:2}
details>summary{cursor:pointer;color:var(--muted);font-weight:500}
.rich p{margin:.5em 0}
.warns{margin-top:10px}
@media print{.toolbar{display:none} body{background:#fff} .bubble,header{box-shadow:none} .bash-output{max-height:none}}
</style>
</head>
<body>
<main>
<header>
  <h1>📘 Session Export — ${escapeHtml(title)}</h1>
  <div class="meta">
    <span>Session <code>${escapeHtml(id8(view.id))}</code></span>
    <span>cwd <code>${escapeHtml(view.cwd||'?')}</code></span>
    <span>${escapeHtml(fmtTime(view.firstTime))} → ${escapeHtml(fmtTime(view.lastTime))}</span>
    ${head ? `<span>model <code>${head}</code></span>` : ''}
  </div>
  <div class="kpis">${kpis}</div>
  ${desc}${warns}
</header>
<div class="toolbar">
  <button data-act="theme">Toggle theme</button>
  <button data-act="expand">Expand all</button>
  <button data-act="collapse">Collapse all</button>
  <button data-act="print">Print / PDF</button>
</div>
${entries.join('\n')}
</main>
<script>
const root=document.documentElement;
document.querySelector('[data-act=theme]')?.addEventListener('click',()=>{const c=root.getAttribute('data-theme')||'auto';root.setAttribute('data-theme',c==='dark'?'light':c==='light'?'auto':'dark');});
document.querySelector('[data-act=expand]')?.addEventListener('click',()=>document.querySelectorAll('details').forEach(d=>d.open=true));
document.querySelector('[data-act=collapse]')?.addEventListener('click',()=>document.querySelectorAll('details').forEach(d=>d.open=false));
document.querySelector('[data-act=print]')?.addEventListener('click',()=>window.print());
</script>
</body>
</html>`
}
