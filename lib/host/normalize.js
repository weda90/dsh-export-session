// lib/host/normalize.js — normalize DSH events to internal model schema
//
// Internal model (dsh-session-export/1):
// {
//   schema: "dsh-session-export/1",
//   exportedAt: "ISO-8601",
//   session: { id, title, model, workspace },
//   messages: [
//     { id, role, timestamp, blocks: [ {type, text}, {type, reasoning}, {type, tool_call, ...} ] }
//   ]
// }

import { extractModelInfo } from './transcript.js';

const SCHEMA_VERSION = 'dsh-session-export/1';

/**
 * Normalize DSH session data to internal model.
 * @param {Object} params - { session, title, events, modelInfo, exportedAt? }
 * @param {string} [params.exportedAt] - Optional fixed ISO timestamp for deterministic output
 * @returns {Object} Internal model
 */
function titleToString(title) {
  if (typeof title === 'string') return title;
  if (title && typeof title === 'object') {
    return title.text || title.value || title.title || String(title);
  }
  return '';
}

export function normalizeSession({ session, title, events, modelInfo, exportedAt }) {
  const messages = [];

  // Process events in chronological order (by seq)
  const sortedEvents = [...events].sort((a, b) => (a.seq || 0) - (b.seq || 0));

  for (const event of sortedEvents) {
    const normalized = normalizeEvent(event);
    if (normalized) {
      messages.push(normalized);
    }
  }

  return {
    schema: SCHEMA_VERSION,
    exportedAt: exportedAt || new Date().toISOString(),
    session: {
      id: session.id,
      title: titleToString(title) || 'Untitled Session',
      model: `${modelInfo.provider}/${modelInfo.model}`,
      workspace: session.cwd,
    },
    messages,
  };
}

/**
 * Normalize a single DSH event to a message in internal model.
 * Filters out injected/system messages (only keeps user input and assistant output).
 * @param {Object} event - DSH event
 * @returns {Object|null} Normalized message or null if filtered out
 */
function normalizeEvent(event) {
  switch (event.type) {
    case 'user/message':
      return normalizeUserMessage(event);
    case 'assistant/message':
      return normalizeAssistantMessage(event);
    case 'tool/result':
      return normalizeToolResult(event);
    default:
      // Filter out: agent-instructions, runtime-context, compact-checkpoint,
      // skill-catalog, time-context, model-selection, skill-invocation,
      // request/header, etc.
      return null;
  }
}

/**
 * Normalize user/message event.
 * Only keep events where data.source.kind === 'user' (real human input).
 */
function normalizeUserMessage(event) {
  const data = event.data || {};
  if (data.source?.kind !== 'user') {
    return null; // Filter out injected messages
  }

  const blocks = [];
  // Real DSH user/message events store content at data.content;
  // some fixtures/tools wrap it under data.message.content — support both.
  const content = data.content ?? data.message?.content;
  if (Array.isArray(content)) {
    for (const block of content) {
      if (block.type === 'text' && block.text) {
        blocks.push({ type: 'text', text: block.text });
      }
      // User messages don't typically have reasoning or tool calls
    }
  } else if (typeof content === 'string') {
    blocks.push({ type: 'text', text: content });
  }

  return {
    id: `msg-${event.seq}`,
    role: 'user',
    timestamp: event.time ? new Date(event.time).toISOString() : new Date().toISOString(),
    blocks,
  };
}

/**
 * Normalize assistant/message event.
 * Extracts text, reasoning, and tool calls from content array.
 */
function normalizeAssistantMessage(event) {
  const data = event.data || {};
  const blocks = [];
  const content = data.message?.content;

  if (Array.isArray(content)) {
    for (const block of content) {
      switch (block.type) {
        case 'text':
          if (block.text) {
            blocks.push({ type: 'text', text: block.text });
          }
          break;
        case 'reasoning':
          if (block.text) {
            blocks.push({ type: 'reasoning', text: block.text });
          }
          break;
        case 'tool-call':
          if (block.name) {
            let input = block.input;
            if (input === undefined && block.arguments !== undefined) {
              // Real DSH stores arguments as a JSON string; older fixtures use input object.
              try {
                input =
                  typeof block.arguments === 'string'
                    ? JSON.parse(block.arguments)
                    : block.arguments;
              } catch {
                input = {};
              }
            }
            blocks.push({
              type: 'tool_call',
              name: block.name,
              input: input || {},
              output: '', // Filled by subsequent tool/result event
              status: 'ok', // Updated by tool/result
              callId: block.id, // Matched against tool result toolCallId
            });
          }
          break;
      }
    }
  }

  return {
    id: `msg-${event.seq}`,
    role: 'assistant',
    timestamp: event.time ? new Date(event.time).toISOString() : new Date().toISOString(),
    blocks,
  };
}

/**
 * Normalize tool/result event.
 * Updates the corresponding tool_call block in the last assistant message.
 */
function normalizeToolResult(event) {
  const data = event.data || {};
  const message = data.message || {};
  const toolCall = data.call;
  const result = data.result || message;

  const callId = message.toolCallId || message.source?.callId || data.callId;
  if (!callId && !toolCall) {
    return null;
  }

  // Output text from content (array of text blocks, string, or object)
  let output = '';
  const content = result.content;
  if (Array.isArray(content)) {
    output = content
      .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('\n');
  } else if (typeof content === 'string') {
    output = content;
  } else if (content) {
    output = JSON.stringify(content);
  }

  return {
    id: `tool-${event.seq}`,
    role: 'tool',
    timestamp: event.time ? new Date(event.time).toISOString() : new Date().toISOString(),
    blocks: [
      {
        type: 'tool_call',
        name: (toolCall && toolCall.name) || message.name || '',
        input: (toolCall && toolCall.input) || message.input || {},
        output,
        status: result.isError ? 'error' : 'ok',
        callId,
      },
    ],
  };
}

/**
 * Post-process messages to merge tool results into assistant tool_call blocks.
 * This matches tool/result events with their corresponding tool_call in assistant messages.
 *
 * Matching prefers `callId` (the `id` on the assistant tool-call block matches
 * `toolCallId` on the tool result message), because real DSH assistant messages store
 * the tool call without `input` — input lives on the `tool/result` event. When that is
 * unavailable it falls back to name + input matching for older fixtures. When matched,
 * the real input/output/status from the tool result are copied into the assistant
 * tool_call block.
 * @param {Array} messages - Normalized messages
 * @returns {Array} Messages with merged tool results
 */
export function mergeToolResults(messages) {
  // Build a map of tool call callId -> list of results from tool messages.
  const toolResultsByCallId = new Map();
  // Fallback map: tool name -> list of results (older fixtures without callId).
  const toolResultsByName = new Map();
  for (const msg of messages) {
    if (msg.role === 'tool') {
      for (const block of msg.blocks) {
        if (block.type === 'tool_call') {
          const entry = { input: block.input, output: block.output, status: block.status };
          if (block.callId) {
            const list = toolResultsByCallId.get(block.callId) || [];
            list.push(entry);
            toolResultsByCallId.set(block.callId, list);
          }
          if (block.name) {
            const list = toolResultsByName.get(block.name) || [];
            list.push(entry);
            toolResultsByName.set(block.name, list);
          }
        }
      }
    }
  }

  // Merge results into assistant messages
  const result = [];
  for (const msg of messages) {
    if (msg.role === 'assistant') {
      const mergedBlocks = msg.blocks.map((block) => {
        if (block.type === 'tool_call') {
          const callId = block.callId;
          const name = block.name;
          let toolResult;
          if (callId) {
            const list = toolResultsByCallId.get(callId);
            if (list && list.length > 0) {
              toolResult = list.shift();
            }
          } else if (name) {
            const list = toolResultsByName.get(name);
            if (list && list.length > 0) {
              toolResult = list.shift();
            }
          }
          if (toolResult) {
            const nonEmpty = (obj) => obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length > 0;
            return {
              ...block,
              input: nonEmpty(block.input) ? block.input : (toolResult.input || {}),
              output: toolResult.output,
              status: toolResult.status,
            };
          }
        }
        return block;
      });
      result.push({ ...msg, blocks: mergedBlocks });
    } else if (msg.role !== 'tool') {
      // Keep user and system messages, skip tool messages (merged)
      result.push(msg);
    }
  }

  return result;
}

/**
 * Main normalize function that runs the full pipeline.
 * @param {Object} params - { session, title, events, modelInfo }
 * @returns {Object} Internal model
 */
export function normalize(params) {
  const model = normalizeSession(params);
  model.messages = mergeToolResults(model.messages);
  return model;
}

export { SCHEMA_VERSION };