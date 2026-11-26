// tests/serializers.test.js — Tests for serializers (JSON, Markdown, HTML)
//
// Run with: node --test tests/serializers.test.js

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { normalize } from '../lib/host/normalize.js';
import { extractModelInfo } from '../lib/host/transcript.js';
import { serializeJson } from '../lib/host/serializers/json.js';
import { serializeMarkdown } from '../lib/host/serializers/markdown.js';
import { serializeHtml } from '../lib/host/serializers/html.js';
import { sampleSession, sampleTitle, sampleEvents, sampleModelInfo } from './fixtures/sample-session.js';

// Load golden fixtures
const goldenJson = readFileSync('./tests/fixtures/golden/sample-session.json', 'utf-8');
const goldenMarkdown = readFileSync('./tests/fixtures/golden/sample-session.md', 'utf-8');
const goldenHtml = readFileSync('./tests/fixtures/golden/sample-session.html', 'utf-8');

// Normalize the sample session once for all tests
const model = normalize({
  session: sampleSession,
  title: sampleTitle,
  events: sampleEvents,
  modelInfo: sampleModelInfo,
  exportedAt: '2026-11-26T06:01:26.573Z',
});

describe('serializers', () => {
  describe('serializeJson', () => {
    test('produces deterministic, diff-friendly output matching golden fixture', () => {
      const output = serializeJson(model);

      // Should be valid JSON
      assert.doesNotThrow(() => JSON.parse(output));

      // Should match golden fixture exactly (deterministic)
      assert.strictEqual(output, goldenJson);
    });

    test('output has sorted keys for deterministic ordering', () => {
      const output = serializeJson(model);
      const parsed = JSON.parse(output);

      // Check that keys are sorted at root level
      const rootKeys = Object.keys(parsed);
      const sortedRootKeys = [...rootKeys].sort();
      assert.deepEqual(rootKeys, sortedRootKeys);

      // Check session keys are sorted
      const sessionKeys = Object.keys(parsed.session);
      const sortedSessionKeys = [...sessionKeys].sort();
      assert.deepEqual(sessionKeys, sortedSessionKeys);

      // Check each message has sorted keys
      for (const msg of parsed.messages) {
        const msgKeys = Object.keys(msg);
        const sortedMsgKeys = [...msgKeys].sort();
        assert.deepEqual(msgKeys, sortedMsgKeys);

        // Check blocks have sorted keys
        for (const block of msg.blocks) {
          const blockKeys = Object.keys(block);
          const sortedBlockKeys = [...blockKeys].sort();
          assert.deepEqual(blockKeys, sortedBlockKeys);
        }
      }
    });

    test('produces valid JSON that can be parsed back', () => {
      const output = serializeJson(model);
      const reparsed = JSON.parse(output);

      // Should have all required fields
      assert.strictEqual(reparsed.schema, 'dsh-session-export/1');
      assert.ok(reparsed.exportedAt);
      assert.ok(reparsed.session);
      assert.ok(reparsed.messages);
      assert.ok(Array.isArray(reparsed.messages));
    });

    test('handles empty messages array', () => {
      const emptyModel = { ...model, messages: [] };
      const output = serializeJson(emptyModel);
      const parsed = JSON.parse(output);

      assert.strictEqual(parsed.messages.length, 0);
      assert.deepEqual(parsed.messages, []);
    });

    test('hides tool input/output when hideToolIO is set', () => {
      const output = serializeJson(model, { hideToolIO: true });
      const parsed = JSON.parse(output);

      let toolBlockFound = false;
      for (const msg of parsed.messages) {
        for (const block of msg.blocks) {
          if (block.type === 'tool_call') {
            toolBlockFound = true;
            assert.ok(!('input' in block), 'tool input should be hidden');
            assert.ok(!('output' in block), 'tool output should be hidden');
          }
        }
      }
      assert.ok(toolBlockFound, 'expected at least one tool_call block');
    });
  });

  describe('serializeMarkdown', () => {
    test('produces output matching golden fixture', () => {
      const output = serializeMarkdown(model);

      // Should match golden fixture exactly
      assert.strictEqual(output, goldenMarkdown);
    });

    test('includes session metadata header', () => {
      const output = serializeMarkdown(model);

      assert.ok(output.includes('# Test Session: Export Feature'));
      assert.ok(output.includes('**Session ID:**'));
      assert.ok(output.includes(sampleSession.id));
      assert.ok(output.includes('**Model:** freellmapi/auto'));
      assert.ok(output.includes('**Workspace:** /home/user/project'));
      assert.ok(output.includes('**Exported:**'));
      assert.ok(output.includes('**Schema:** dsh-session-export/1'));
    });

    test('renders user messages with chat bubble format', () => {
      const output = serializeMarkdown(model);

      // Should have user messages with role label
      assert.ok(output.includes('## 👤 You'));
      // Should have user message content
      assert.ok(output.includes('Hello, can you help me create a simple Node.js HTTP server?'));
      assert.ok(output.includes('Great! Now can you add a route for /health that returns JSON?'));
      assert.ok(output.includes('Can you just show me the final code?'));
    });

    test('renders assistant messages with chat bubble format', () => {
      const output = serializeMarkdown(model);

      // Should have assistant messages with role label
      assert.ok(output.includes('## 🤖 Assistant'));
    });

    test('renders reasoning blocks as collapsible details', () => {
      const output = serializeMarkdown(model);

      // Should have reasoning blocks with details/summary
      assert.ok(output.includes('<details>'));
      assert.ok(output.includes('<summary>💭 Reasoning</summary>'));
      // Reasoning content should be blockquoted
      assert.ok(output.includes('> The user wants a simple Node.js HTTP server'));
      assert.ok(output.includes('> The user wants to add a /health route'));
    });

    test('renders tool calls as collapsible details with input/output', () => {
      const output = serializeMarkdown(model);

      // Should have tool call details
      assert.ok(output.includes('<details>'));
      assert.ok(output.includes('<summary><code>write\\_file</code> ✅</summary>'));
      assert.ok(output.includes('<summary><code>edit\\_file</code> ❌</summary>'));
      assert.ok(output.includes('<summary><code>read\\_file</code> ✅</summary>'));

      // Should have Input/Output sections
      assert.ok(output.includes('**Input:**'));
      assert.ok(output.includes('**Output:**'));
      assert.ok(output.includes('File written successfully to server.js'));
      assert.ok(output.includes('Error: oldText not found in file'));
    });

    test('escapes markdown special characters', () => {
      const testModel = normalize({
        session: sampleSession,
        title: sampleTitle,
        events: [
          {
            seq: 1,
            time: 1795568000000,
            type: 'user/message',
            data: {
              source: { kind: 'user' },
              message: { content: 'Test *bold* _italic_ `code` #header |pipe|' },
            },
          },
        ],
        modelInfo: sampleModelInfo,
      });

      const output = serializeMarkdown(testModel);

      // Special chars should be escaped
      assert.ok(output.includes('\\*bold\\*'));
      assert.ok(output.includes('\\_italic\\_'));
      assert.ok(output.includes('\\`code\\`'));
      assert.ok(output.includes('\\#header'));
      assert.ok(output.includes('\\|pipe\\|'));
    });

    test('handles empty messages array', () => {
      const emptyModel = { ...model, messages: [] };
      const output = serializeMarkdown(emptyModel);

      // Should still have header
      assert.ok(output.includes('# Test Session: Export Feature'));
      assert.ok(output.includes('---'));
    });

    test('hides tool input/output when hideToolIO is set', () => {
      const output = serializeMarkdown(model, { hideToolIO: true });

      // Tool names still render
      assert.ok(output.includes('<summary><code>write\\_file</code> ✅</summary>'));
      // Input / Output sections are dropped
      assert.ok(!output.includes('**Input:**'));
      assert.ok(!output.includes('**Output:**'));
    });
  });

  describe('serializeHtml', () => {
    test('produces output matching golden fixture', () => {
      const output = serializeHtml(model);

      // Should match golden fixture exactly
      assert.strictEqual(output, goldenHtml);
    });

    test('produces valid standalone HTML document', () => {
      const output = serializeHtml(model);

      // Should have DOCTYPE and html tag
      assert.ok(output.startsWith('<!DOCTYPE html>'));
      assert.ok(output.includes('<html lang="en">'));
      assert.ok(output.includes('</html>'));

      // Should have head with meta tags
      assert.ok(output.includes('<head>'));
      assert.ok(output.includes('<meta charset="utf-8">'));
      assert.ok(output.includes('<meta name="viewport"'));
      assert.ok(output.includes('<title>Test Session: Export Feature</title>'));

      // Should have embedded styles and script
      assert.ok(output.includes('<style>'));
      assert.ok(output.includes('</style>'));
      assert.ok(output.includes('<script>'));
      assert.ok(output.includes('</script>'));

      // Should have body with rail and main
      assert.ok(output.includes('<body>'));
      assert.ok(output.includes('<aside class="rail"'));
      assert.ok(output.includes('<main>'));
      assert.ok(output.includes('</main>'));
      assert.ok(output.includes('</body>'));
    });

    test('includes session metadata in rail', () => {
      const output = serializeHtml(model);

      assert.ok(output.includes('<h1>Test Session: Export Feature</h1>'));
      assert.ok(output.includes('Model: freellmapi/auto'));
      assert.ok(output.includes('messages.'));
    });

    test('renders messages with proper structure', () => {
      const output = serializeHtml(model);

      // Should have turn articles (matching template: .turn, not .message turn)
      assert.ok(output.includes('<article class="turn'));
      assert.ok(output.includes('data-label='));
      assert.ok(output.includes('class="turn"'));

      // Should have user chat bubble directly in the turn
      assert.ok(output.includes('<div class="user">'));
      assert.ok(output.includes('<small>You, '));

      // Should have say paragraphs for assistant text
      assert.ok(output.includes('<p class="say">'));
    });

    test('renders reasoning as collapsible details', () => {
      const output = serializeHtml(model);

      assert.ok(output.includes('<details class="think"'));
      assert.ok(output.includes('data-ev="think"'));
      assert.ok(output.includes('<summary>Reasoning</summary>'));
      assert.ok(output.includes('<p>The user wants a simple Node.js HTTP server'));
    });

    test('renders tool calls as tool cards', () => {
      const output = serializeHtml(model);

      assert.ok(output.includes('<section class="tool"'));
      assert.ok(output.includes('data-ev="tool"'));
      assert.ok(output.includes('data-ev="diff"'));
      assert.ok(output.includes('data-ev="term"'));
      assert.ok(output.includes('data-status="ok"'));
      assert.ok(output.includes('data-status="fail"'));
      assert.ok(output.includes('<b>write_file</b>'));
      assert.ok(output.includes('<b>edit_file</b>'));
      assert.ok(output.includes('<b>read_file</b>'));
      assert.ok(output.includes('class="diffsrc"'));
      assert.ok(output.includes('class="term"'));
    });

    test('escapes HTML special characters to prevent XSS', () => {
      const testModel = normalize({
        session: sampleSession,
        title: sampleTitle,
        events: [
          {
            seq: 1,
            time: 1795568000000,
            type: 'user/message',
            data: {
              source: { kind: 'user' },
              message: { content: '<script>alert("xss")</script> & <img src=x onerror=alert(1)>' },
            },
          },
          {
            seq: 2,
            time: 1795568010000,
            type: 'assistant/message',
            data: {
              message: {
                content: [
                  { type: 'text', text: 'Safe response' },
                  {
                    type: 'tool-call',
                    name: 'bash',
                    input: { command: '<script>evil()</script>' },
                    output: '<img src=x onerror=alert(1)>',
                  },
                ],
              },
            },
          },
        ],
        modelInfo: sampleModelInfo,
      });

      const output = serializeHtml(testModel);

      // Script tags should be escaped
      assert.ok(!output.includes('<script>alert("xss")</script>'));
      assert.ok(output.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
      assert.ok(!output.includes('<img src=x onerror=alert(1)>'));
      assert.ok(output.includes('&lt;img src=x onerror=alert(1)&gt;'));

      // Tool input/output should also be escaped
      assert.ok(output.includes('&lt;script&gt;evil()&lt;/script&gt;'));
      assert.ok(output.includes('&lt;img src=x onerror=alert(1)&gt;'));
    });

    test('includes Google Fonts preconnect and stylesheet links', () => {
      const output = serializeHtml(model);

      assert.ok(output.includes('rel="preconnect" href="https://fonts.googleapis.com"'));
      assert.ok(output.includes('fonts.googleapis.com/css2?family=Newsreader'));
      assert.ok(output.includes('family=JetBrains+Mono'));
    });

    test('includes all required CSS custom properties for theming', () => {
      const output = serializeHtml(model);

      // Light theme variables
      assert.ok(output.includes('--bg:'));
      assert.ok(output.includes('--panel:'));
      assert.ok(output.includes('--ink:'));
      assert.ok(output.includes('--accent:'));
      assert.ok(output.includes('--think:'));
      assert.ok(output.includes('--tool:'));
      assert.ok(output.includes('--diffc:'));
      assert.ok(output.includes('--termc:'));

      // Dark theme media query
      assert.ok(output.includes("@media (prefers-color-scheme:dark)"));
      assert.ok(output.includes('[data-theme="dark"]'));
    });

    test('includes JavaScript for interactive features', () => {
      const output = serializeHtml(model);

      // Diff parsing
      assert.ok(output.includes('function parseDiff'));
      // Diff drawing
      assert.ok(output.includes('function draw'));
      // Sidebar building
      assert.ok(output.includes('const turns ='));
      // Filters
      assert.ok(output.includes('hide-think'));
      assert.ok(output.includes('hide-tool'));
      assert.ok(output.includes('hide-diff'));
      assert.ok(output.includes('hide-term'));
      // Search
      assert.ok(output.includes('input'));
      // Theme toggle
      assert.ok(output.includes('function toggleTheme'));
      // Diff mode toggle
      assert.ok(output.includes('function setMode'));
      // Keyboard shortcuts
      assert.ok(output.includes("document.addEventListener('keydown'"));
      // Copy button
      assert.ok(output.includes('navigator.clipboard.writeText'));
    });

    test('handles empty messages array', () => {
      const emptyModel = { ...model, messages: [] };
      const output = serializeHtml(emptyModel);

      // Should still be valid HTML
      assert.ok(output.startsWith('<!DOCTYPE html>'));
      assert.ok(output.includes('<h1>Test Session: Export Feature</h1>'));
      assert.ok(output.includes('<div class="doc">'));
    });
  });

  describe('Cross-format consistency', () => {
    test('all three formats contain the same session data', () => {
      const jsonOutput = serializeJson(model);
      const mdOutput = serializeMarkdown(model);
      const htmlOutput = serializeHtml(model);

      // All should contain session ID (JSON and Markdown only; HTML uses title in rail)
      assert.ok(jsonOutput.includes(sampleSession.id));
      assert.ok(mdOutput.includes(sampleSession.id));

      // All should contain session title
      assert.ok(jsonOutput.includes(sampleTitle));
      assert.ok(mdOutput.includes(sampleTitle));
      assert.ok(htmlOutput.includes(sampleTitle));

      // All should contain model info
      assert.ok(jsonOutput.includes('freellmapi/auto'));
      assert.ok(mdOutput.includes('freellmapi/auto'));
      assert.ok(htmlOutput.includes('freellmapi/auto'));

      // All should contain workspace (JSON and Markdown only; HTML uses title/model in rail)
      assert.ok(jsonOutput.includes(sampleSession.cwd));
      assert.ok(mdOutput.includes(sampleSession.cwd));
    });

    test('all three formats contain the same message content', () => {
      const jsonOutput = serializeJson(model);
      const mdOutput = serializeMarkdown(model);
      const htmlOutput = serializeHtml(model);

      // User message content
      const userMsg1 = 'Hello, can you help me create a simple Node.js HTTP server?';
      assert.ok(jsonOutput.includes(userMsg1));
      assert.ok(mdOutput.includes(userMsg1));
      assert.ok(htmlOutput.includes(userMsg1));

      // Assistant reasoning
      const reasoning = 'The user wants a simple Node.js HTTP server';
      assert.ok(jsonOutput.includes(reasoning));
      assert.ok(mdOutput.includes(reasoning));
      assert.ok(htmlOutput.includes(reasoning));

      // Tool call names
      assert.ok(jsonOutput.includes('write_file'));
      assert.ok(mdOutput.includes('write\\_file'));
      assert.ok(htmlOutput.includes('write_file'));
    });
  });
});