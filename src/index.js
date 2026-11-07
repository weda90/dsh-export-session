import { mkdir, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { parseExportArgs, ExportArgError, EXPORT_HELP } from './args.js'
import { loadSession } from './load.js'
import { projectLog } from './project.js'
import { renderHtml } from './render.js'
import { defaultOutPath, isInsideSessionsDir } from './utils.js'

export const name = 'export-session-html'
export const inject = ['commands', 'sessionQuery']

function sessionIdOf(invocation) {
  return invocation?.agent?.session?.id ?? invocation?.session?.id ?? invocation?.context?.session?.id
}

function cwdOf(invocation) {
  return invocation?.agent?.session?.cwd ?? invocation?.cwd ?? process.cwd()
}

function openFile(filePath) {
  const p = process.platform
  const cmd = p === 'darwin' ? 'open' : p === 'win32' ? 'cmd' : 'xdg-open'
  const args = p === 'win32' ? ['/c', 'start', '', filePath] : [filePath]
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' })
    child.unref()
    return true
  } catch { return false }
}

async function atomicWrite(filePath, content) {
  const dir = dirname(filePath)
  await mkdir(dir, { recursive: true })
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`
  await writeFile(tmp, content, 'utf8')
  await rename(tmp, filePath)
}

function mergeViews(rootView, descendantViews) {
  if (!descendantViews.length) return rootView
  const items = [...rootView.items]
  for (const dv of descendantViews) {
    items.push({ kind: 'divider', turn: rootView.turnCount, seq: 1e12, durationMs: 0 })
    items.push({ kind: 'context', turn: rootView.turnCount, seq: 1e12 + 1, time: dv.firstTime || 0,
      text: `--- Descendant session ${dv.id} (cwd: ${dv.cwd || '?'}, turns: ${dv.turnCount}, tools: ${dv.counters.toolCalls}, errors: ${dv.counters.toolErrors}) ---` })
    for (const it of dv.items) items.push(it)
  }
  return {
    ...rootView,
    items,
    counters: {
      ...rootView.counters,
      toolCalls: rootView.counters.toolCalls + descendantViews.reduce((s,d)=>s+d.counters.toolCalls,0),
      toolErrors: rootView.counters.toolErrors + descendantViews.reduce((s,d)=>s+d.counters.toolErrors,0),
    },
    usage: {
      input: rootView.usage.input + descendantViews.reduce((s,d)=>s+d.usage.input,0),
      output: rootView.usage.output + descendantViews.reduce((s,d)=>s+d.usage.output,0),
      reported: rootView.usage.reported + descendantViews.reduce((s,d)=>s+d.usage.reported,0),
    },
    descendants: descendantViews.map((d)=>({ id: d.id, cwd: d.cwd })),
    warnings: [...(rootView.warnings||[]), ...descendantViews.flatMap(d=>d.warnings||[])],
  }
}

async function executeExport(ctx, invocation) {
  let args
  try { args = parseExportArgs(invocation?.raw ?? invocation?.args ?? invocation?.text ?? '') }
  catch (e) {
    if (e instanceof ExportArgError) return { kind: 'error', text: `${e.message}\n\n${EXPORT_HELP}` }
    throw e
  }
  if (args.help) return { kind: 'text', text: EXPORT_HELP }

  const sessionId = args.sessionId || sessionIdOf(invocation)
  if (!sessionId) return { kind: 'error', text: 'No session id available. Pass --id <sessionId>.' }

  const cwd = cwdOf(invocation)
  let loaded
  try {
    loaded = await loadSession(ctx, sessionId, { descendants: args.descendants, cwd })
  } catch (e) {
    return { kind: 'error', text: `Gagal membaca sesi ${String(sessionId).slice(0,8)}: ${e?.message || e}` }
  }

  const rootEntry = loaded.logs.find((l) => l.role === 'root') || loaded.logs[0]
  const descEntries = loaded.logs.filter((l) => l.role === 'descendant')
  const projOpts = { redact: args.redact, reasoning: args.reasoning }
  const rootView = projectLog(rootEntry.log, projOpts)
  rootView.warnings = loaded.warnings
  const descViews = descEntries.map((d) => projectLog(d.log, projOpts))
  const view = mergeViews(rootView, descViews)

  const label = args.title || rootView.cwd?.split('/').filter(Boolean).pop() || 'session'
  const outPath = resolve(args.output ? args.output : defaultOutPath(cwd, sessionId, label))
  if (isInsideSessionsDir(outPath)) {
    return { kind: 'error', text: 'Refusing to write inside ~/.dsh/sessions. Choose a different --output.' }
  }

  const html = renderHtml(view, { theme: args.theme, title: args.title || `Transcript ${String(sessionId).slice(0,8)}` })
  try { await atomicWrite(outPath, html) }
  catch (e) { return { kind: 'error', text: `Gagal menulis file: ${e?.message || e}` } }

  let opened = false
  let openNote = ''
  if (args.open) {
    opened = openFile(outPath)
    if (!opened) openNote = ' (gagal membuka browser — file tetap tersimpan)'
  }

  const descNote = descViews.length ? `, ${descViews.length} descendant` : ''
  return {
    kind: 'text',
    text: `Exported session ${String(sessionId).slice(0,8)} → ${outPath}${descNote}${openNote}\nTurns: ${view.turnCount} · Tool calls: ${view.counters.toolCalls} (${view.counters.toolErrors} errors) · Events: ${view.eventCount} · Redaction: ${args.redact ? 'on' : 'off'}${opened ? ' · Opened in browser' : ''}`,
  }
}

export function apply(ctx, config) {
  ctx.effect(function* () {
    yield ctx.commands.register({
      name: 'export-html',
      description: 'Export a session transcript to a single self-contained HTML file (evidence + tool calls, diff cards, redaction).',
      handler: (invocation) => executeExport(ctx, invocation),
    })
  }, 'export-session-html lifecycle')
}
apply.inject = inject

const plugin = { name, inject, apply }
export default plugin
