// lib/host/serializers/markdown.js — Markdown serializer for internal model
//
// Renders session as human-readable Markdown with metadata,
// chat bubbles, and collapsible tool call details.

/**
 * Escape markdown special characters.
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeMd(text) {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/`/g, '\\`')
    .replace(/~/g, '\\~')
    .replace(/</g, '\\<')
    .replace(/>/g, '\\>')
    .replace(/#/g, '\\#')
    .replace(/\|/g, '\\|');
}

/**
 * Format timestamp to readable string.
 * @param {string} isoTimestamp - ISO timestamp
 * @returns {string} Formatted time (HH:MM)
 */
function formatTime(isoTimestamp) {
  const date = new Date(isoTimestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Render a tool call block as collapsible markdown.
 * @param {Object} block - Tool call block
 * @param {boolean} hideIo - hide Input / Output sections
 * @returns {string} Markdown for tool call
 */
function renderToolCall(block, hideIo) {
  const { name, input, output, status } = block;
  const statusIcon = status === 'ok' ? '✅' : '❌';
  const inputStr = JSON.stringify(input, null, 2);
  const outputStr = output || '(no output)';

  let io = '';
  if (!hideIo) {
    io = `

**Input:**
\`\`\`json
${escapeMd(inputStr)}
\`\`\`

**Output:**
\`\`\`
${escapeMd(outputStr)}
\`\`\`
`;
  }

  return `<details>
<summary><code>${escapeMd(name)}</code> ${statusIcon}</summary>${io}
</details>`;
}

/**
 * Render a single message block.
 * @param {Object} block - Message block
 * @param {boolean} hideIo - hide tool input/output
 * @returns {string} Markdown for block
 */
function renderBlock(block, hideIo) {
  switch (block.type) {
    case 'text':
      return escapeMd(block.text);
    case 'reasoning':
      return `<details>
<summary>💭 Reasoning</summary>

${block.text.split('\n').map(line => `> ${line}`).join('\n')}
</details>`;
    case 'tool_call':
      return renderToolCall(block, hideIo);
    default:
      return '';
  }
}

/**
 * Render a single message.
 * @param {Object} message - Normalized message
 * @param {boolean} hideIo - hide tool input/output
 * @returns {string} Markdown for message
 */
function renderMessage(message, hideIo) {
  const roleLabel = message.role === 'user' ? '👤 You' : message.role === 'assistant' ? '🤖 Assistant' : message.role;
  const time = formatTime(message.timestamp);
  const blocksMd = message.blocks.map(function (b) { return renderBlock(b, hideIo); }).join('\n\n');

  return `## ${roleLabel} <small>${time}</small>

${blocksMd}`;
}

/**
 * Serialize internal model to Markdown string.
 * @param {Object} model - Internal model (dsh-session-export/1 schema)
 * @param {Object} [options] - Export options
 * @param {boolean} [options.hideToolIO] - hide tool input/output
 * @returns {string} Markdown string
 */
export function serializeMarkdown(model, options = {}) {
  const { session, messages, schema, exportedAt } = model;
  const hideIo = options.hideToolIO === true;

  const header = `# ${session.title}

**Session ID:** ${session.id}  
**Model:** ${session.model}  
**Workspace:** ${session.workspace}  
**Exported:** ${new Date(exportedAt).toLocaleString()}  
**Schema:** ${schema}

---

`;

  const messagesMd = messages.map(function (m) { return renderMessage(m, hideIo); }).join('\n\n---\n\n');

  return header + messagesMd + '\n';
}