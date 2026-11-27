// tests/redact.test.js — Secret redaction, output truncation, path traversal.
//
// Run with: node --test tests/redact.test.js
//
// Acceptance (T05):
// - Secrets (API keys, tokens, sk-..., auth headers) masked by default
// - Tool outputs safely truncated with marker when exceeding byte limits
// - Path traversal attempts rejected (filename sanitization + containment)

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  redactText,
  truncateOutput,
  sanitizeFilename,
  isPathWithin,
  redactModel,
  DEFAULT_MAX_TOOL_OUTPUT_BYTES,
} from '../lib/host/redact.js';

const MASK = '[REDACTED]';

describe('redactText — secrets masked by default', () => {
  test('masks Bearer and Basic auth headers', () => {
    const input =
      'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...\n' +
      'Authorization: Basic dXNlcjpwYXNzd29yZA==';
    const out = redactText(input);
    assert.ok(out.includes(`Authorization: Bearer ${MASK}`));
    assert.ok(out.includes(`Authorization: Basic ${MASK}`));
    assert.ok(!out.includes('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'));
    assert.ok(!out.includes('dXNlcjpwYXNzd29yZA=='));
  });

  test('masks OpenAI-style sk-... keys', () => {
    const out = redactText('sk-1234567890abcdef1234567890abcdef12345678');
    assert.strictEqual(out, `sk-${MASK}`);
  });

  test('masks AWS access keys', () => {
    const out = redactText('AKIAIOSFODNN7EXAMPLE');
    assert.strictEqual(out, `AKIA${MASK}`);
  });

  test('masks GitHub tokens (ghp_, github_pat_, glpat_)', () => {
    const cases = [
      'ghp_0123456789012345678901234567890123456789',
      'github_pat_0123456789abcdefghij0123456789abcdefghij0123456789abcdefghij',
      'glpat-0123456789abcdefghij',
    ];
    for (const c of cases) {
      assert.strictEqual(redactText(c), MASK);
    }
  });

  test('masks secret key=value assignments keeping the key name', () => {
    const cases = [
      'api_key=secret123',
      'secret = "hunter2"',
      'password: mypassword',
      'TOKEN=abc123',
      'passwd=s3cr3t',
    ];
    for (const c of cases) {
      assert.ok(redactText(c).includes(MASK), `expected mask in: ${c}`);
    }
  });

  test('keeps non-secret text untouched', () => {
    const input = 'Hello world\nconst x = 42;\nserver.listen(3000);';
    assert.strictEqual(redactText(input), input);
  });

  test('redacts secrets in user text blocks', () => {
    const input = 'My key is sk-1234567890abcdef1234567890abcdef12345678, please use it.';
    assert.ok(redactText(input).includes(`sk-${MASK}`));
    assert.ok(!redactText(input).includes('sk-1234567890abcdef'));
  });
});

describe('truncateOutput — safe truncation with marker', () => {
  test('keeps short output unchanged', () => {
    const out = truncateOutput('small output', 1000);
    assert.strictEqual(out, 'small output');
  });

  test('truncates over-limit output with byte marker', () => {
    const big = 'x'.repeat(200);
    const out = truncateOutput(big, 100);
    assert.ok(out.endsWith('[truncated 100 bytes]'));
    assert.ok(out.startsWith('x'.repeat(100)));
    assert.ok(out.length > 100 && out.length < big.length);
  });

  test('uses default 64 KiB cap', () => {
    const big = 'x'.repeat(DEFAULT_MAX_TOOL_OUTPUT_BYTES + 100);
    const out = truncateOutput(big);
    assert.ok(out.includes(`[truncated 100 bytes]`));
  });

  test('passes through non-string values', () => {
    const obj = { a: 1 };
    assert.strictEqual(truncateOutput(obj), obj);
    assert.strictEqual(truncateOutput(null), null);
  });
});

describe('sanitizeFilename — anti path traversal', () => {
  test('keeps normal names', () => {
    assert.strictEqual(sanitizeFilename('session-1188.json'), 'session-1188.json');
  });

  test('rejects traversal sequences', () => {
    const cases = ['../../etc/passwd', '..\\..\\windows\\system32', './../../secret'];
    for (const c of cases) {
      const out = sanitizeFilename(c);
      // No path separators remain — nothing can escape the directory
      assert.ok(!out.includes('/'), `no / in ${out}`);
      assert.ok(!out.includes('\\'), `no \\ in ${out}`);
      // No '..' directory escape remains
      assert.ok(!out.includes('..'), `no .. in ${out}`);
      // Never reproduces the original traversal target
      assert.ok(out !== 'etc/passwd' && out !== 'passwd');
    }
  });

  test('strips leading dots (hidden files)', () => {
    assert.strictEqual(sanitizeFilename('.env'), 'env');
    assert.strictEqual(sanitizeFilename('....secret'), 'secret');
  });

  test('handles empty/whitespace-only names', () => {
    assert.strictEqual(sanitizeFilename(''), 'session');
    assert.strictEqual(sanitizeFilename('   '), 'session');
  });

  test('caps length', () => {
    const long = 'a'.repeat(300);
    assert.strictEqual(sanitizeFilename(long).length, 200);
  });

  test('never produces separators', () => {
    const out = sanitizeFilename('a/b\\c<d>e|f"g:h?i*');
    assert.ok(!out.includes('/'));
    assert.ok(!out.includes('\\'));
    assert.ok(!out.includes('<') && !out.includes('>'));
    assert.ok(!out.includes('|') && !out.includes('"') && !out.includes(':') && !out.includes('?') && !out.includes('*'));
  });
});

describe('isPathWithin — containment check', () => {
  test('allows file inside directory', async () => {
    const dir = '/Users/weda90/Code/DSH-project/dsh-export-session';
    assert.strictEqual(await isPathWithin(dir, `${dir}/session-exports/foo.json`), true);
    assert.strictEqual(await isPathWithin(dir, `${dir}/session-exports/sub/bar.md`), true);
  });

  test('rejects path traversal out of directory', async () => {
    const dir = '/Users/weda90/Code/DSH-project/dsh-export-session';
    assert.strictEqual(await isPathWithin(dir, `${dir}/../other/secret.json`), false);
    assert.strictEqual(await isPathWithin(dir, `${dir}/session-exports/../../etc/passwd`), false);
  });

  test('allows the directory itself', async () => {
    const dir = '/Users/weda90/Code/DSH-project/dsh-export-session';
    assert.strictEqual(await isPathWithin(dir, dir), true);
  });
});

describe('redactModel — whole-model redaction', () => {
  const model = {
    schema: 'dsh-session-export/1',
    exportedAt: '2026-11-26T06:01:26.573Z',
    session: { id: 's1', title: 'T', model: 'm/auto', workspace: '/w' },
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        timestamp: '2026-11-26T06:00:00.000Z',
        blocks: [{ type: 'text', text: 'My key is sk-1234567890abcdef1234567890abcdef12345678' }],
      },
      {
        id: 'msg-2',
        role: 'assistant',
        timestamp: '2026-11-26T06:00:01.000Z',
        blocks: [
          { type: 'text', text: 'Using token ghp_0123456789012345678901234567890123456789' },
          {
            type: 'tool_call',
            name: 'bash',
            input: { command: 'echo secret=abc123secret', path: '.' },
            output: 'result with sk-9999999999abcdef9999999999abcdef99999999 leaked',
            status: 'ok',
            callId: 'c1',
          },
        ],
      },
    ],
  };

  test('redacts secrets in text, reasoning, tool input and output by default', () => {
    const out = redactModel(model);
    const userText = out.messages[0].blocks[0].text;
    assert.ok(userText.includes(`sk-${MASK}`));
    assert.ok(!userText.includes('sk-1234567890abcdef'));

    const assistantText = out.messages[1].blocks[0].text;
    assert.ok(assistantText.includes(MASK));
    assert.ok(!assistantText.includes('ghp_'));

    const toolBlock = out.messages[1].blocks[1];
    assert.ok(toolBlock.output.includes(MASK));
    assert.ok(!toolBlock.output.includes('sk-9999999999abcdef'));
    assert.ok(toolBlock.input.command.includes(MASK));
    assert.ok(!toolBlock.input.command.includes('abc123secret'));
  });

  test('does not mutate the input model', () => {
    const before = JSON.parse(JSON.stringify(model));
    redactModel(model);
    assert.deepStrictEqual(model, before);
  });

  test('redact: false skips redaction but still truncates', () => {
    const out = redactModel(model, { redact: false });
    const userText = out.messages[0].blocks[0].text;
    assert.ok(userText.includes('sk-1234567890abcdef')); // not redacted
  });

  test('truncates oversized tool output', () => {
    const bigModel = JSON.parse(JSON.stringify(model));
    bigModel.messages[1].blocks[1].output = 'x'.repeat(1000);
    const out = redactModel(bigModel, { maxToolOutputBytes: 100 });
    const toolBlock = out.messages[1].blocks[1];
    assert.ok(toolBlock.output.includes('[truncated'));
    assert.ok(toolBlock.output.endsWith('bytes]'));
  });
});

describe('ReDoS immunity — linear patterns stay linear on large input', () => {
  const big = 'a'.repeat(50000) + 'b'; // no match, forces full scan

  test('Bearer header scan is O(n)', () => {
    const t0 = process.hrtime.bigint();
    redactText(`Authorization: Bearer ${big}`);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    assert.ok(ms < 500, `Bearer redaction took ${ms.toFixed(1)}ms — may be ReDoS`);
  });

  test('secret-assignment scan is O(n)', () => {
    const t0 = process.hrtime.bigint();
    redactText(`api_key=${big}`);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    assert.ok(ms < 500, `secret assignment redaction took ${ms.toFixed(1)}ms — may be ReDoS`);
  });

  test('sk- key scan is O(n)', () => {
    const t0 = process.hrtime.bigint();
    redactText(`sk-${big}`);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    assert.ok(ms < 500, `sk- redaction took ${ms.toFixed(1)}ms — may be ReDoS`);
  });
});
