// lib/host/serializers/html.js — HTML serializer for internal model
//
// Produces a standalone, self-contained HTML file matching
// docs/designs/template.html structure, classes, CSS, and JS.
// All content is escaped to prevent XSS.

import { readFileSync } from 'fs';
import { join } from 'path';

const TEMPLATE_PATH = join(process.cwd(), 'docs', 'designs', 'template.html');

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Short turn label shown in the session outline. Derived from the first text
// block of the message so the outline is never blank.
function shortLabel(text) {
  const t = String(text || '').trim();
  if (!t) {
    return '';
  }
  return t.length > 42 ? t.slice(0, 42).trimEnd() + '…' : t;
}

// data-ev labels a tool card so the template's Diffs / Terminal filters
// (body.hide-diff [data-ev=diff], body.hide-term [data-ev=term]) actually
// hide/show the matching cards instead of doing nothing.
function toolEv(block) {
  if (block.input && block.input.oldText && block.input.newText) {
    return 'diff'; // unified diff (edit_file)
  }
  const cmd = block.input && (block.input.command || block.input.cmd);
  if (block.name === 'bash' || block.name === 'shell' || block.name === 'exec' || cmd) {
    return 'term'; // terminal / shell command
  }
  return 'tool'; // read / write / generic tool call
}

function renderToolCall(block, hideIo) {
  const statusClass = block.status === 'ok' ? 'ok' : 'fail';
  const statusText = block.status === 'ok' ? 'ok' : 'error';
  const glyph = { write_file: '✎', edit_file: '✎', read_file: '📖' }[block.name] || '⚙';
  const input = block.input || {};
  const cmd = input.command || input.cmd || '';
  const file = input.path || input.file || '';
  const codeContent = cmd || file || '';

  const lines = [];
  lines.push('<section class="tool" data-ev="' + toolEv(block) + '" data-name="' + escapeHtml(block.name) + '" data-status="' + statusClass + '">');

  // Header: glyph, tool name (<b>), file/command (<code>), spacer, optional copy, status (.st)
  const headerParts = [];
  headerParts.push('<span>' + glyph + '</span>');
  headerParts.push('<b>' + escapeHtml(block.name) + '</b>');
  if (codeContent) {
    headerParts.push('<code>' + escapeHtml(codeContent) + '</code>');
  }
  headerParts.push('<span class="sp"></span>');
  headerParts.push('<span class="stat"></span>');
  headerParts.push('<span class="view"></span>');
  if (cmd) {
    headerParts.push('<button class="btn copy" data-cmd="' + escapeHtml(cmd) + '">Copy</button>');
  }
  headerParts.push('<span class="st ' + statusClass + '">' + statusText + '</span>');
  lines.push('<header>' + headerParts.join('') + '</header>');

  // Output block (diff or terminal), hidden when hideToolIO is set.
  if (!hideIo) {
    if (block.input && block.input.oldText && block.input.newText) {
      const diff =
        '@@ -1,1 +1,1 @@\n' +
        '-' + String(block.input.oldText).split('\n').join('\n-') + '\n' +
        '+' + String(block.input.newText).split('\n').join('\n+');
      lines.push('<pre class="diffsrc" data-file="' + escapeHtml(file) + '">' + escapeHtml(diff) + '</pre>');
    } else if (block.name === 'bash' || block.name === 'shell' || block.name === 'exec' || cmd) {
      const output = block.output || '';
      lines.push('<pre class="term">' + escapeHtml(output) + '</pre>');
    } else if (block.name === 'read_file' || block.name === 'read') {
      lines.push('<pre class="term" style="max-height:0;padding:0;margin:0"></pre>');
    }
  }

  lines.push('</section>');
  return lines.join('\n');
}

function renderBlock(block, hideIo) {
  if (block.type === 'text') {
    return '<p class="say">' + escapeHtml(block.text) + '</p>';
  }
  if (block.type === 'reasoning') {
    return '<details class="think" data-ev="think"><summary>Reasoning</summary><p>' + escapeHtml(block.text) + '</p></details>';
  }
  if (block.type === 'tool_call') {
    return renderToolCall(block, hideIo);
  }
  return '';
}

function renderMessage(message, hideIo) {
  const blocksHtml = message.blocks.map(function (b) { return renderBlock(b, hideIo); }).join('\n');
  const textBlock = message.blocks.find(function (b) { return b.type === 'text'; });
  const dataLabel = escapeHtml(shortLabel(textBlock ? textBlock.text : ''));

  const lines = [];
  lines.push('<article class="turn" id="' + message.id + '" data-label="' + dataLabel + '">');

  if (message.role === 'user') {
    const time = formatTime(message.timestamp);
    const userText = message.blocks.map(function (b) { return b.text || ''; }).join(' ');
    lines.push('<div class="user"><small>You, ' + time + '</small>' + escapeHtml(userText) + '</div>');
  } else {
    lines.push(blocksHtml);
  }

  lines.push('</article>');
  return lines.join('\n');
}

function loadTemplate() {
  try {
    return readFileSync(TEMPLATE_PATH, 'utf-8');
  } catch (e) {
    return '';
  }
}

export function serializeHtml(model, options = {}) {
  const template = loadTemplate();
  const cssMatch = template.match(/<style>([\s\S]*?)<\/style>/);
  const css = cssMatch ? cssMatch[1] : '';
  const jsMatch = template.match(/<script>([\s\S]*?)<\/script>/);
  const js = jsMatch ? jsMatch[1] : '';

  const session = model.session;
  const messages = model.messages;
  const exportedAt = model.exportedAt;
  const hideIo = options.hideToolIO === true;
  const escapedTitle = escapeHtml(session.title);
  const escapedModel = escapeHtml(session.model);
  const exportDate = new Date(exportedAt).toLocaleString();

  const messagesHtml = messages.map(function (m) { return renderMessage(m, hideIo); }).join('\n');

  const lines = [];
  lines.push('<!DOCTYPE html>');
  lines.push('<html lang="en">');
  lines.push('<head>');
  lines.push('<meta charset="utf-8">');
  lines.push('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
  lines.push('<title>' + escapedTitle + '</title>');
  lines.push('<link rel="preconnect" href="https://fonts.googleapis.com">');
  lines.push('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,600&family=JetBrains+Mono:wght@400;600&display=swap">');
  lines.push('<style>' + css + '</style>');
  lines.push('</head>');
  lines.push('<body>');
  lines.push('<aside class="rail" id="rail" aria-label="Session navigation">');
  lines.push('<h1>' + escapedTitle + '</h1>');
  lines.push('<p class="meta">' + exportDate + '. Model: ' + escapedModel + '. ' + messages.length + ' messages.</p>');
  lines.push('<h2>Session Outline</h2>');
  lines.push('<ul class="ol" id="outline"></ul>');
  lines.push('<h2>Filters</h2>');
  lines.push('<div class="filters" id="filters">');
  lines.push('<label><input type="checkbox" data-f="think" checked> <span class="ad" style="color:var(--think)">■</span> Reasoning</label>');
  lines.push('<label><input type="checkbox" data-f="tool" checked> <span style="color:var(--tool)">■</span> Tool Calls</label>');
  lines.push('<label><input type="checkbox" data-f="diff" checked> <span style="color:var(--diffc)">■</span> Diffs</label>');
  lines.push('<label><input type="checkbox" data-f="term" checked> <span style="color:var(--termc)">■</span> Terminal</label>');
  lines.push('</div>');
  lines.push('<h2>Changed Files</h2>');
  lines.push('<ul class="files" id="files"></ul>');
  lines.push('<h2>Shortcuts</h2>');
  lines.push('<ul class="keys">');
  lines.push('<li>Next / Previous Turn <span><kbd>j</kbd> <kbd>k</kbd></span></li>');
  lines.push('<li>Toggle All Reasoning <kbd>r</kbd></li>');
  lines.push('<li>Search <kbd>/</kbd></li>');
  lines.push('<li>Unified / Split Diff <kbd>d</kbd></li>');
  lines.push('<li>Toggle Theme <kbd>t</kbd></li>');
  lines.push('</ul>');
  lines.push('</aside>');
  lines.push('<main>');
  lines.push('<div class="top">');
  lines.push('<button class="btn" id="menu" aria-label="Open navigation">Menu</button>');
  lines.push('<input type="search" id="q" placeholder="Search session ( / )" aria-label="Search session">');
  lines.push('<span id="count" class="btn" style="border:0;background:none"></span>');
  lines.push('<button class="btn" id="mode" aria-pressed="false">Split diff</button>');
  lines.push('<button class="btn" id="theme">Theme</button>');
  lines.push('</div>');
  lines.push('<div class="doc">');
  lines.push(messagesHtml);
  lines.push('</div>');
  lines.push('</main>');
  lines.push('<script>' + js + '</script>');
  lines.push('</body>');
  lines.push('</html>');
  return lines.join('\n');
}
