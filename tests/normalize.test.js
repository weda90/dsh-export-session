// tests/normalize.test.js — Tests for session normalization
//
// Run with: node --test tests/normalize.test.js

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, normalizeSession, mergeToolResults, SCHEMA_VERSION } from '../lib/host/normalize.js';
import { extractModelInfo } from '../lib/host/transcript.js';
import { sampleSession, sampleTitle, sampleEvents, sampleModelInfo } from './fixtures/sample-session.js';

describe('normalize.js', () => {
  describe('extractModelInfo', () => {
    test('extracts model info from request/header event', () => {
      const modelInfo = extractModelInfo(sampleEvents);
      assert.deepEqual(modelInfo, sampleModelInfo);
    });

    test('returns defaults when no header event', () => {
      const modelInfo = extractModelInfo([]);
      assert.deepEqual(modelInfo, { provider: 'unknown', model: 'unknown', maxTokens: 0 });
    });
  });

  describe('normalizeSession', () => {
    test('produces valid internal model schema', () => {
      const model = normalizeSession({
        session: sampleSession,
        title: sampleTitle,
        events: sampleEvents,
        modelInfo: sampleModelInfo,
      });

      // Check schema
      assert.strictEqual(model.schema, 'dsh-session-export/1');
      assert.ok(model.exportedAt);
      assert.ok(new Date(model.exportedAt).toISOString() === model.exportedAt); // Valid ISO

      // Check session metadata
      assert.strictEqual(model.session.id, sampleSession.id);
      assert.strictEqual(model.session.title, sampleTitle);
      assert.strictEqual(model.session.model, 'freellmapi/auto');
      assert.strictEqual(model.session.workspace, sampleSession.cwd);

      // Check messages exist
      assert.ok(Array.isArray(model.messages));
      assert.ok(model.messages.length > 0);
    });

    test('filters out injected user messages (agent-instructions, runtime-context, etc.)', () => {
      const model = normalizeSession({
        session: sampleSession,
        title: sampleTitle,
        events: sampleEvents,
        modelInfo: sampleModelInfo,
      });

      // Should only have 4 user messages (seq 5, 8, 13 - plus potentially one more)
      // Injected: seq 2 (agent-instructions), 3 (runtime-context), 4 (skill-catalog), 12 (model-selection)
      // Real user: seq 5, 8, 13
      const userMessages = model.messages.filter(m => m.role === 'user');
      assert.strictEqual(userMessages.length, 3);
    });

    test('keeps assistant messages with reasoning and tool calls', () => {
      const model = normalizeSession({
        session: sampleSession,
        title: sampleTitle,
        events: sampleEvents,
        modelInfo: sampleModelInfo,
      });

      const assistantMessages = model.messages.filter(m => m.role === 'assistant');
      assert.strictEqual(assistantMessages.length, 5); // seq 6, 9, 11, 14, 16

      // First assistant message has reasoning, text, and tool_call
      const firstAssistant = assistantMessages[0];
      const blockTypes = firstAssistant.blocks.map(b => b.type);
      assert.ok(blockTypes.includes('reasoning'));
      assert.ok(blockTypes.includes('text'));
      assert.ok(blockTypes.includes('tool_call'));

      // Check tool_call structure
      const toolCall = firstAssistant.blocks.find(b => b.type === 'tool_call');
      assert.strictEqual(toolCall.name, 'write_file');
      assert.ok(toolCall.input);
      assert.strictEqual(typeof toolCall.input.path, 'string');
    });

    test('produces tool messages for tool/result events (before merge)', () => {
      const model = normalizeSession({
        session: sampleSession,
        title: sampleTitle,
        events: sampleEvents,
        modelInfo: sampleModelInfo,
      });

      const toolMessages = model.messages.filter(m => m.role === 'tool');
      // Should have tool messages for seq 7, 10, 15, 17 (tool/result events)
      assert.strictEqual(toolMessages.length, 4);

      // Check tool message structure
      const firstTool = toolMessages[0];
      assert.strictEqual(firstTool.role, 'tool');
      assert.strictEqual(firstTool.blocks[0].type, 'tool_call');
      assert.strictEqual(firstTool.blocks[0].name, 'write_file');
      assert.strictEqual(firstTool.blocks[0].status, 'ok');
    });
  });

  describe('mergeToolResults', () => {
    test('merges tool results into assistant tool_call blocks', () => {
      const model = normalizeSession({
        session: sampleSession,
        title: sampleTitle,
        events: sampleEvents,
        modelInfo: sampleModelInfo,
      });

      const mergedMessages = mergeToolResults(model.messages);

      // Tool messages should be removed
      const toolMessages = mergedMessages.filter(m => m.role === 'tool');
      assert.strictEqual(toolMessages.length, 0);

      // Assistant messages should have tool results merged
      const assistantMessages = mergedMessages.filter(m => m.role === 'assistant');

      // First assistant message - write_file should have output merged
      const firstAssistant = assistantMessages[0];
      const writeToolCall = firstAssistant.blocks.find(b => b.type === 'tool_call' && b.name === 'write_file');
      assert.ok(writeToolCall);
      assert.strictEqual(writeToolCall.output, 'File written successfully to server.js');
      assert.strictEqual(writeToolCall.status, 'ok');

      // Second assistant message - edit_file should have error status
      const secondAssistant = assistantMessages[1];
      const editToolCall = secondAssistant.blocks.find(b => b.type === 'tool_call' && b.name === 'edit_file');
      assert.ok(editToolCall);
      assert.strictEqual(editToolCall.output, 'Error: oldText not found in file');
      assert.strictEqual(editToolCall.status, 'error');

      // Fourth assistant message - read_file should have output
      const fourthAssistant = assistantMessages[3];
      const readToolCall = fourthAssistant.blocks.find(b => b.type === 'tool_call' && b.name === 'read_file');
      assert.ok(readToolCall);
      assert.ok(readToolCall.output.includes('const http = require'));
      assert.strictEqual(readToolCall.status, 'ok');
    });

    test('preserves user messages', () => {
      const model = normalizeSession({
        session: sampleSession,
        title: sampleTitle,
        events: sampleEvents,
        modelInfo: sampleModelInfo,
      });

      const mergedMessages = mergeToolResults(model.messages);
      const userMessages = mergedMessages.filter(m => m.role === 'user');
      assert.strictEqual(userMessages.length, 3);
    });

    test('preserves assistant messages without tool calls', () => {
      const model = normalizeSession({
        session: sampleSession,
        title: sampleTitle,
        events: sampleEvents,
        modelInfo: sampleModelInfo,
      });

      const mergedMessages = mergeToolResults(model.messages);
      const assistantMessages = mergedMessages.filter(m => m.role === 'assistant');
      assert.strictEqual(assistantMessages.length, 5);

      // Third assistant message has no tool calls - should be preserved
      const thirdAssistant = assistantMessages[2];
      const hasToolCall = thirdAssistant.blocks.some(b => b.type === 'tool_call');
      assert.strictEqual(hasToolCall, false);
      assert.ok(thirdAssistant.blocks.some(b => b.type === 'text'));
      assert.ok(thirdAssistant.blocks.some(b => b.type === 'reasoning'));
    });
  });

  describe('real DSH event structure', () => {
    // Real DSH assistant messages store tool calls as { type, id, name, arguments }
    // and tool/result events carry data.message.{toolCallId, content, isError}
    // (not data.call / data.result).
    test('merges tool results by callId and populates input/output from real DSH events', () => {
      const callId = 'call-real-bash-001';
      const events = [
        {
          seq: 10,
          time: 1795568000000,
          type: 'user/message',
          data: { source: { kind: 'user' }, message: { content: 'Run the server' } },
        },
        {
          seq: 11,
          time: 1795568010000,
          type: 'assistant/message',
          data: {
            turn: 1,
            step: 1,
            message: {
              role: 'assistant',
              content: [
                { type: 'reasoning', text: 'I will run node server.js' },
                { type: 'text', text: 'Running...' },
                {
                  type: 'tool-call',
                  id: callId,
                  name: 'bash',
                  arguments: JSON.stringify({ command: 'node server.js' }),
                },
              ],
            },
          },
        },
        {
          seq: 12,
          time: 1795568020000,
          type: 'tool/result',
          data: {
            turn: 1,
            step: 1,
            message: {
              role: 'tool',
              toolCallId: callId,
              source: { kind: 'tool', callId },
              content: [{ type: 'text', text: 'Server running at http://localhost:3000/\n' }],
              isError: false,
            },
          },
        },
      ];

      const model = normalize({
        session: sampleSession,
        title: sampleTitle,
        events,
        modelInfo: sampleModelInfo,
      });

      const assistant = model.messages.find((m) => m.role === 'assistant');
      assert.ok(assistant, 'assistant message should exist');

      const toolCall = assistant.blocks.find((b) => b.type === 'tool_call');
      assert.ok(toolCall, 'tool_call block should exist');
      // input should be parsed from arguments (real DSH)
      assert.deepEqual(toolCall.input, { command: 'node server.js' });
      // callId carried on the block for matching
      assert.strictEqual(toolCall.callId, callId);
      // output merged from tool/result content
      assert.strictEqual(toolCall.output, 'Server running at http://localhost:3000/\n');
      assert.strictEqual(toolCall.status, 'ok');

      // tool messages are dropped after merge
      const toolMsgs = model.messages.filter((m) => m.role === 'tool');
      assert.strictEqual(toolMsgs.length, 0);
    });

    test('handles real DSH tool/result with error status', () => {
      const callId = 'call-real-edit-002';
      const events = [
        {
          seq: 1,
          time: 1795568000000,
          type: 'assistant/message',
          data: {
            message: {
              content: [
                {
                  type: 'tool-call',
                  id: callId,
                  name: 'edit_file',
                  arguments: JSON.stringify({ path: 'x.js', oldText: 'a', newText: 'b' }),
                },
              ],
            },
          },
        },
        {
          seq: 2,
          time: 1795568010000,
          type: 'tool/result',
          data: {
            message: {
              toolCallId: callId,
              content: [{ type: 'text', text: 'Error: oldText not found' }],
              isError: true,
            },
          },
        },
      ];

      const model = normalize({
        session: sampleSession,
        title: sampleTitle,
        events,
        modelInfo: sampleModelInfo,
      });

      const assistant = model.messages.find((m) => m.role === 'assistant');
      const toolCall = assistant.blocks.find((b) => b.type === 'tool_call');
      assert.deepEqual(toolCall.input, { path: 'x.js', oldText: 'a', newText: 'b' });
      assert.strictEqual(toolCall.output, 'Error: oldText not found');
      assert.strictEqual(toolCall.status, 'error');
    });
  });

  describe('normalize (full pipeline)', () => {
    test('produces complete internal model matching dsh-session-export/1 schema', () => {
      const model = normalize({
        session: sampleSession,
        title: sampleTitle,
        events: sampleEvents,
        modelInfo: sampleModelInfo,
      });

      // Schema validation
      assert.strictEqual(model.schema, 'dsh-session-export/1');
      assert.ok(model.exportedAt);
      assert.ok(model.session);
      assert.ok(model.messages);

      // Session fields
      assert.strictEqual(model.session.id, sampleSession.id);
      assert.strictEqual(model.session.title, sampleTitle);
      assert.strictEqual(model.session.model, 'freellmapi/auto');
      assert.strictEqual(model.session.workspace, sampleSession.cwd);

      // Messages validation
      assert.ok(Array.isArray(model.messages));
      assert.ok(model.messages.length > 0);

      // All messages have required fields
      for (const msg of model.messages) {
        assert.ok(msg.id);
        assert.ok(['user', 'assistant', 'system', 'tool'].includes(msg.role));
        assert.ok(msg.timestamp);
        assert.ok(new Date(msg.timestamp).toISOString() === msg.timestamp);
        assert.ok(Array.isArray(msg.blocks));
        assert.ok(msg.blocks.length > 0);

        for (const block of msg.blocks) {
          assert.ok(block.type);
          if (block.type === 'text') {
            assert.ok(typeof block.text === 'string');
          } else if (block.type === 'reasoning') {
            assert.ok(typeof block.text === 'string');
          } else if (block.type === 'tool_call') {
            assert.ok(typeof block.name === 'string');
            assert.ok(typeof block.input === 'object');
            assert.ok(typeof block.output === 'string');
            assert.ok(['ok', 'error'].includes(block.status));
          }
        }
      }

      // Verify specific content
      const userMessages = model.messages.filter(m => m.role === 'user');
      assert.strictEqual(userMessages.length, 3);

      // First user message content
      assert.strictEqual(userMessages[0].blocks[0].text, 'Hello, can you help me create a simple Node.js HTTP server?');

      // Second user message
      assert.strictEqual(userMessages[1].blocks[0].text, 'Great! Now can you add a route for /health that returns JSON?');

      // Third user message (string content)
      assert.strictEqual(userMessages[2].blocks[0].text, 'Can you just show me the final code?');

      // Assistant messages with merged tool results
      const assistantMessages = model.messages.filter(m => m.role === 'assistant');
      assert.strictEqual(assistantMessages.length, 5); // seq 6, 9, 11, 14, 16

      // First assistant: reasoning + text + tool_call (merged)
      const firstAssistant = assistantMessages[0];
      assert.ok(firstAssistant.blocks.some(b => b.type === 'reasoning'));
      assert.ok(firstAssistant.blocks.some(b => b.type === 'text'));
      const toolCall1 = firstAssistant.blocks.find(b => b.type === 'tool_call');
      assert.strictEqual(toolCall1.name, 'write_file');
      assert.strictEqual(toolCall1.output, 'File written successfully to server.js');
      assert.strictEqual(toolCall1.status, 'ok');

      // Second assistant: reasoning + text + tool_call (error)
      const secondAssistant = assistantMessages[1];
      const toolCall2 = secondAssistant.blocks.find(b => b.type === 'tool_call');
      assert.strictEqual(toolCall2.name, 'edit_file');
      assert.strictEqual(toolCall2.status, 'error');

      // Third assistant: reasoning + text only
      const thirdAssistant = assistantMessages[2];
      assert.ok(thirdAssistant.blocks.some(b => b.type === 'reasoning'));
      assert.ok(thirdAssistant.blocks.some(b => b.type === 'text'));
      assert.ok(!thirdAssistant.blocks.some(b => b.type === 'tool_call'));

      // Fourth assistant: text + tool_call (merged read_file)
      const fourthAssistant = assistantMessages[3];
      const toolCall4 = fourthAssistant.blocks.find(b => b.type === 'tool_call');
      assert.strictEqual(toolCall4.name, 'read_file');
      assert.ok(toolCall4.output.includes('const http = require'));
      assert.strictEqual(toolCall4.status, 'ok');
    });
  });

  describe('Edge cases', () => {
    test('handles empty events array', () => {
      const model = normalize({
        session: sampleSession,
        title: sampleTitle,
        events: [],
        modelInfo: sampleModelInfo,
      });

      assert.strictEqual(model.schema, 'dsh-session-export/1');
      assert.strictEqual(model.messages.length, 0);
    });

    test('handles events with missing data gracefully', () => {
      const events = [
        { seq: 1, time: 1795568000000, type: 'user/message', data: {} },
        { seq: 2, time: 1795568010000, type: 'assistant/message', data: { message: {} } },
      ];

      const model = normalize({
        session: sampleSession,
        title: sampleTitle,
        events,
        modelInfo: sampleModelInfo,
      });

      // Should not crash, may produce empty messages or filtered out
      assert.ok(model.schema);
      assert.ok(Array.isArray(model.messages));
    });

    test('handles user message with string content (not array)', () => {
      const events = [
        {
          seq: 1,
          time: 1795568000000,
          type: 'user/message',
          data: {
            source: { kind: 'user' },
            message: { content: 'Simple string message' },
          },
        },
      ];

      const model = normalize({
        session: sampleSession,
        title: sampleTitle,
        events,
        modelInfo: sampleModelInfo,
      });

      const userMsg = model.messages.find(m => m.role === 'user');
      assert.ok(userMsg);
      assert.strictEqual(userMsg.blocks[0].text, 'Simple string message');
    });

    test('handles assistant message with missing content array', () => {
      const events = [
        {
          seq: 1,
          time: 1795568000000,
          type: 'assistant/message',
          data: {
            message: { content: null },
          },
        },
      ];

      const model = normalize({
        session: sampleSession,
        title: sampleTitle,
        events,
        modelInfo: sampleModelInfo,
      });

      // Should not crash
      assert.ok(model.schema);
      assert.ok(Array.isArray(model.messages));
    });
  });
});