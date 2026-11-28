import test from 'node:test'
import assert from 'node:assert/strict'
import { parseExportArgs, ExportArgError } from '../src/args.js'
import { redactText } from '../src/redact.js'
import { diffForTool } from '../src/diff.js'
import { projectLog } from '../src/project.js'
import { isInsideSessionsDir } from '../src/utils.js'

test('parseExportArgs defaults and flags', () => {
  const a = parseExportArgs('--no-redact --no-open --theme dark --id abc123')
  assert.equal(a.redact, false)
  assert.equal(a.open, false)
  assert.equal(a.theme, 'dark')
  assert.equal(a.sessionId, 'abc123')
  assert.equal(a.descendants, true)
})

test('parseExportArgs positional id and rejects bad theme', () => {
  assert.equal(parseExportArgs('sess1').sessionId, 'sess1')
  assert.throws(() => parseExportArgs('--theme nope'), ExportArgError)
})

test('redactText masks common secrets', () => {
  const s = 'key sk-FAKESECRET123456789012345 and Bearer abc.def+/= and postgres://u:pw@h/db'
  const r = redactText(s, true)
  assert.ok(!r.includes('sk-FAKESECRET'))
  assert.ok(r.includes('Bearer [REDACTED]'))
  assert.ok(!r.includes(':pw@'))
  assert.ok(r.includes('[REDACTED'))
  assert.equal(redactText(s, false), s)
})

test('diffForTool produces edit diff card', () => {
  const d = diffForTool('edit', JSON.stringify({ file_path: 'a.js', old_string: 'foo\n', new_string: 'bar\n' }))
  assert.equal(d.kind, 'edit')
  assert.ok(d.lines.some(l => l.startsWith('- foo')))
  assert.ok(d.lines.some(l => l.startsWith('+ bar')))
})

test('diffForTool produces write diff card', () => {
  const d = diffForTool('write', JSON.stringify({ path: 'b.txt', content: 'hello' }))
  assert.equal(d.kind, 'write')
  assert.ok(d.lines.some(l => l.includes('+ hello')))
})

test('projectLog handles flat tool-result and redacts', () => {
  const log = { session: { id: 's1', cwd: '/tmp' }, events: [
    { type:'user/message', seq:1, time:1, data:{ message:{ role:'user', content:[{type:'text', text:'use sk-FAKESECRET123456789012345'}] } } },
    { type:'assistant/message', seq:2, time:2, data:{ message:{ role:'assistant', source:{}, content:[
      { type:'tool-call', id:'c1', name:'bash', arguments:'{"command":"echo hi"}' },
    ]}, usage:{inputTokens:1,outputTokens:1} } },
    { type:'tool/result', seq:3, time:3, data:{ message:{ toolCallId:'c1', isError:false, content:[{type:'text', text:'hi'}] } } },
  ] }
  const v = projectLog(log, { redact: true, reasoning: true })
  assert.equal(v.counters.toolCalls, 1)
  assert.equal(v.counters.toolErrors, 0)
  assert.ok(!JSON.stringify(v).includes('sk-FAKESECRET'))
  const asst = v.items.find(i => i.kind === 'assistant')
  assert.equal(asst.blocks[0].result.text, 'hi')
  // duplicate tool/result (already rendered under call) should not become orphan
  assert.ok(!v.items.some(i => i.kind === 'orphan-result'))
})

test('isInsideSessionsDir guard', () => {
  const home = process.env.HOME || ''
  assert.equal(isInsideSessionsDir(home + '/.dsh/sessions/x/out.html'), true)
  assert.equal(isInsideSessionsDir(home + '/.dsh/exports/out.html'), false)
})
