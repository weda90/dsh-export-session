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
      title: title || 'Untitled Session',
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
  const content = data.message?.content;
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
            blocks.push({
              type: 'tool_call',
              name: block.name,
              input: block.input || {},
              output: '', // Filled by subsequent tool/result event
              status: 'ok', // Updated by tool/result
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
  const toolCall = data.call;
  const result = data.result;

  // This is a bit tricky - tool/result events reference a tool call
  // but we need to find the corresponding assistant message and tool_call block
  // For now, return a standalone tool message; the post-process step will merge
  if (!toolCall) {
    return null;
  }

  return {
    id: `tool-${event.seq}`,
    role: 'tool',
    timestamp: event.time ? new Date(event.time).toISOString() : new Date().toISOString(),
    blocks: [
      {
        type: 'tool_call',
        name: toolCall.name,
        input: toolCall.input || {},
        output: result?.content || JSON.stringify(result) || '',
        status: result?.isError ? 'error' : 'ok',
      },
    ],
  };
}

/**
 * Post-process messages to merge tool results into assistant tool_call blocks.
 * This matches tool/result events with their corresponding tool_call in assistant messages.
 * @param {Array} messages - Normalized messages
 * @returns {Array} Messages with merged tool results
 */
export function mergeToolResults(messages) {
  // Build a map of tool call names to their results from tool messages
  const toolResults = new Map();
  for (const msg of messages) {
    if (msg.role === 'tool') {
      for (const block of msg.blocks) {
        if (block.type === 'tool_call' && block.name) {
          toolResults.set(`${block.name}-${block.input ? JSON.stringify(block.input) : ''}`, {
            output: block.output,
            status: block.status,
          });
        }
      }
    }
  }

  // Merge results into assistant messages
  const result = [];
  for (const msg of messages) {
    if (msg.role === 'assistant') {
      const mergedBlocks = msg.blocks.map((block) => {
        if (block.type === 'tool_call' && block.name) {
          const key = `${block.name}-${block.input ? JSON.stringify(block.input) : ''}`;
          const toolResult = toolResults.get(key);
          if (toolResult) {
            return { ...block, output: toolResult.output, status: toolResult.status };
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