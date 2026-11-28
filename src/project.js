import { redactText } from './redact.js'

function blocksOf(message) {
  return Array.isArray(message?.content) ? message.content : []
}

function textOf(message) {
  return blocksOf(message)
    .filter((b) => b.type === 'text' && Object.prototype.toString.call(b.text) === '[object String]')
    .map((b) => b.text)
    .join('\n')
}

function dataOf(event) {
  const d = event?.data
  return d != null && Object(d) === d ? d : {}
}

function messageOf(event) {
  const d = dataOf(event)
  const m = d.message
  if (m != null && Object(m) === m) return m
  // some user/message events carry content/role directly under data
  if (Array.isArray(d.content)) return d
  return {}
}

function touchTurn(bounds, turn, time) {
  const cur = bounds.get(turn)
  if (!cur) bounds.set(turn, { first: time, last: time })
  else {
    cur.first = Math.min(cur.first, time)
    cur.last = Math.max(cur.last, time)
  }
}

const INJECTED_PREFIXES = [
  'Current runtime context',
  '<system-reminder>',
  'Time sampled',
  'This is an automatically generated checkpoint',
  'The available skill catalog',
]

function isInjected(text) {
  const s = String(text)
  return INJECTED_PREFIXES.some((p) => s.startsWith(p))
}

function safeJson(raw) {
  try { return JSON.stringify(JSON.parse(String(raw ?? '')), null, 2) } catch { return String(raw ?? '') }
}

export function projectLog(log, options = {}) {
  const redact = options.redact !== false
  const showReasoning = options.reasoning !== false
  const events = Array.isArray(log?.events) ? log.events : []
  const session = log?.session != null && Object(log.session) === log.session ? log.session : {}
  const header = events.find((e) => e?.type === 'session') || session || {}
  const usage = { input: 0, output: 0, reported: 0 }
  const counters = { user: 0, assistant: 0, context: 0, toolCalls: 0, toolErrors: 0, commands: 0, compacted: 0 }
  const model = { provider: '', model: '' }

  const resultsByCall = new Map()
  const callsInMessages = new Set()
  for (const event of events) {
    if (event?.type !== 'tool/result') continue
    const msg = messageOf(event)
    if (msg.toolCallId !== undefined) resultsByCall.set(msg.toolCallId, event)
  }
  for (const event of events) {
    if (event?.type !== 'assistant/message') continue
    for (const block of blocksOf(messageOf(event))) {
      if (block.type === 'tool-call' && block.id !== undefined) callsInMessages.add(block.id)
    }
  }

  const items = []
  let turn = 0
  let firstTime = Infinity
  let lastTime = 0
  const turnBounds = new Map()
  let turnStart

  for (const event of events) {
    const type = event?.type
    const data = dataOf(event)
    const time = Number(event?.time || 0)
    if (time > 0) { firstTime = Math.min(firstTime, time); lastTime = Math.max(lastTime, time) }

    if (type === 'user/message') {
      const text = redactText(textOf(messageOf(event)), redact)
      const origin = data.origin
      if (origin?.kind === 'command') {
        counters.commands += 1
        touchTurn(turnBounds, turn, time)
        items.push({ kind: 'command', turn, seq: event.seq, time, name: origin.command ?? 'command', text })
        continue
      }
      if (isInjected(text)) {
        counters.context += 1
        touchTurn(turnBounds, turn, time)
        items.push({ kind: 'context', turn, seq: event.seq, time, text })
      } else {
        counters.user += 1
        if (turnStart !== undefined) items.push({ kind: 'divider', turn, seq: event.seq - 0.5, durationMs: Math.max(0, time - turnStart) })
        turn += 1
        turnStart = time
        touchTurn(turnBounds, turn, time)
        items.push({ kind: 'user', turn, seq: event.seq, time, text })
      }
      continue
    }

    if (type === 'assistant/message') {
      counters.assistant += 1
      touchTurn(turnBounds, turn, time)
      const msg = messageOf(event)
      const source = msg.source || {}
      if (source.provider) model.provider = source.provider
      if (source.model) model.model = source.model
      if (data.usage !== undefined) {
        usage.input += data.usage.inputTokens ?? 0
        usage.output += data.usage.outputTokens ?? 0
        usage.reported += 1
      }
      const blocks = []
      for (const block of blocksOf(msg)) {
        if (block.type === 'reasoning') {
          if (showReasoning) blocks.push({ type: 'reasoning', text: redactText(block.text ?? '', redact) })
        } else if (block.type === 'text') {
          blocks.push({ type: 'text', text: redactText(block.text ?? '', redact) })
        } else if (block.type === 'tool-call') {
          counters.toolCalls += 1
          const resultEv = resultsByCall.get(block.id)
          const resultMsg = resultEv ? messageOf(resultEv) : undefined
          const failed = resultMsg?.isError === true
          if (failed) counters.toolErrors += 1
          const result = resultEv === undefined ? undefined : {
            text: redactText(textOf(resultMsg), redact),
            isError: failed,
            meta: resultEv.data?.meta,
          }
          blocks.push({
            type: 'call',
            name: block.name ?? 'tool',
            arguments: safeJson(redactText(block.arguments ?? '', redact)),
            rawArguments: redactText(block.arguments ?? '', redact),
            callId: block.id,
            result,
          })
        } else if (block.type) {
          blocks.push({ type: 'other', label: block.type })
        }
      }
      items.push({ kind: 'assistant', turn, seq: event.seq, time, blocks, usage: data.usage })
      continue
    }

    if (type === 'tool/result') {
      const callId = messageOf(event).toolCallId
      if (callsInMessages.has(callId)) continue
      items.push({
        kind: 'orphan-result', turn, seq: event.seq, time,
        text: redactText(textOf(messageOf(event)), redact),
        isError: messageOf(event).isError === true,
      })
      continue
    }

    if (type === 'system/compacted') {
      counters.compacted += 1
      touchTurn(turnBounds, turn, time)
      items.push({ kind: 'compacted', turn, seq: event.seq, time, reason: data.reason })
      continue
    }

    if (type === 'command/executed') {
      counters.commands += 1
      touchTurn(turnBounds, turn, time)
      items.push({ kind: 'command-exec', turn, seq: event.seq, time, command: data.command, text: redactText(data.output ?? '', redact) })
    }
  }

  let activeMs = 0
  for (const [t, b] of turnBounds) {
    activeMs += Math.max(0, b.last - b.first)
    if (t > 1) {
      const prev = turnBounds.get(t - 1)
      if (prev) {
        const gap = b.first - prev.last
        if (gap > 0 && gap < 30 * 60 * 1000) activeMs += gap
      }
    }
  }

  const id = session.id ?? header.id ?? 'unknown'
  const cwd = session.cwd ?? header.data?.cwd ?? ''
  return { id, cwd, model, counters, usage, items, firstTime: Number.isFinite(firstTime) ? firstTime : 0, lastTime, activeMs, turnCount: turn, eventCount: events.length }
}
