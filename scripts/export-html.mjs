#!/usr/bin/env node
// Export one DSH session log to a single self-contained HTML transcript.
//
// Run it from the project whose session you want to export; the session is
// chosen from the current directory, and the HTML lands in this repository.
//
//   node ../export-sessions-html/scripts/export-html.mjs            # newest session for cwd
//   node ../export-sessions-html/scripts/export-html.mjs --session <id>
//   node ../export-sessions-html/scripts/export-html.mjs --log <path>
//   node ../export-sessions-html/scripts/export-html.mjs --out report.html
//
// Zero dependencies: reads the canonical event log, decompresses zstd through
// node:zlib, and writes one offline HTML file (no CSS/JS/network).
//
// Why this exists: the /transcript command of dsh-session-export 1.9.1 crashes
// on this harness's flat tool-result blocks, so the evidence export is done
// here instead. The log is the same source of truth the command would read.

import { readdirSync, statSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve, dirname, basename } from "node:path";
import { homedir } from "node:os";
import { zstdDecompressSync } from "node:zlib";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const DSH_HOME = process.env.DSH_HOME ?? join(homedir(), ".dsh");

function parseArgs(argv) {
  const out = { session: undefined, log: undefined, out: undefined, title: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (value === undefined) throw new Error(`${arg} needs a value`);
      i += 1;
      return value;
    };
    if (arg === "--session") out.session = next();
    else if (arg === "--log") out.log = next();
    else if (arg === "--out") out.out = next();
    else if (arg === "--title") out.title = next();
    else if (arg === "--help" || arg === "-h") out.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return out;
}

/** Directory name DSH uses for one workspace's sessions. */
function workspaceDirName(cwd) {
  return `--${cwd.replace(/^\//, "").replaceAll("/", "-")}--`;
}

function sessionDirs(cwd) {
  const root = join(DSH_HOME, "sessions", workspaceDirName(cwd));
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .map((name) => join(root, name))
    .filter((path) => statSync(path).isDirectory());
}

function logFileOf(dir) {
  for (const name of ["session.v4.jsonl.zstd", "session.v4.jsonl", "session.jsonl.zstd", "session.jsonl"]) {
    const path = join(dir, name);
    if (existsSync(path)) return path;
  }
  return undefined;
}

function newestLog(cwd) {
  const candidates = sessionDirs(cwd)
    .map((dir) => logFileOf(dir))
    .filter((path) => path !== undefined)
    .map((path) => ({ path, mtime: statSync(path).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  if (candidates.length === 0) throw new Error(`no session log under ${join(DSH_HOME, "sessions", workspaceDirName(cwd))}`);
  return candidates[0].path;
}

/** Split concatenated zstd frames (the log appends one frame per checkpoint). */
function zstdMultiFrame(buffer) {
  const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);
  const offsets = [];
  let cursor = buffer.indexOf(MAGIC, 0);
  while (cursor !== -1) {
    offsets.push(cursor);
    cursor = buffer.indexOf(MAGIC, cursor + 4);
  }
  if (offsets.length <= 1) return zstdDecompressSync(buffer);
  const parts = [];
  let start = offsets[0];
  for (const next of [...offsets.slice(1), buffer.length]) {
    if (next <= start) continue;
    try {
      parts.push(zstdDecompressSync(buffer.subarray(start, next)));
      start = next;
    } catch {
      // Not a real frame boundary — keep scanning.
    }
  }
  if (start < buffer.length) {
    try {
      parts.push(zstdDecompressSync(buffer.subarray(start)));
    } catch {
      // Trailing partial frame from a live append: ignore.
    }
  }
  return Buffer.concat(parts);
}

function readLog(path) {
  let text;
  if (path.endsWith(".zstd")) {
    // The log appends one zstd frame per checkpoint; Node's one-shot decoder
    // stops after the first frame, so prefer the CLI when it is installed.
    const result = spawnSync("zstd", ["-dc", "--", path], { maxBuffer: 512 * 1024 * 1024 });
    if (result.error === undefined && result.status === 0) {
      text = result.stdout.toString("utf8");
    } else {
      // Node's decoder stops at the first frame; warn instead of silently
      // exporting a truncated log.
      console.warn("export-html: `zstd` CLI not found — falling back to a single-frame decode; the transcript may be incomplete.");
      text = zstdMultiFrame(readFileSync(path)).toString("utf8");
    }
  } else {
    text = readFileSync(path, "utf8");
  }
  const events = [];
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    events.push(JSON.parse(line));
  }
  return events;
}

// ---------------------------------------------------------------- projection

function blocksOf(message) {
  return Array.isArray(message?.content) ? message.content : [];
}

function textOf(message) {
  return blocksOf(message)
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("\n");
}

function touchTurn(bounds, turn, time) {
  const current = bounds.get(turn);
  if (current === undefined) bounds.set(turn, { first: time, last: time });
  else {
    current.first = Math.min(current.first, time);
    current.last = Math.max(current.last, time);
  }
}

const INJECTED_PREFIXES = [
  "Current runtime context",
  "<system-reminder>",
  "Time sampled",
  "This is an automatically generated checkpoint",
  "The available skill catalog",
];

/** Synthetic user-role messages (runtime context, skill catalog, checkpoints). */
function isInjected(text) {
  return INJECTED_PREFIXES.some((prefix) => text.startsWith(prefix));
}

function project(events) {
  const header = events.find((event) => event.type === "session") ?? {};
  const usage = { input: 0, output: 0, reported: 0 };
  const counters = { user: 0, assistant: 0, context: 0, toolCalls: 0, toolErrors: 0, commands: 0, compacted: 0 };
  const model = { provider: "", model: "" };

  const resultsByCall = new Map();
  const callsInMessages = new Set();
  for (const event of events) {
    if (event.type !== "tool/result") continue;
    const message = event.data?.message;
    if (message?.toolCallId !== undefined) resultsByCall.set(message.toolCallId, event);
  }
  for (const event of events) {
    if (event.type !== "assistant/message") continue;
    for (const block of blocksOf(event.data?.message)) {
      if (block.type === "tool-call" && block.id !== undefined) callsInMessages.add(block.id);
    }
  }

  const items = [];
  const commandItems = new Map();
  const turnBounds = new Map();
  let turn = 0;

  for (const event of events) {
    const data = event.data ?? {};
    if (event.type === "turn/start") {
      turn = data.turn ?? turn + 1;
      items.push({ kind: "turn", turn, seq: event.seq, time: event.time });
      continue;
    }
    if (event.type === "turn/end") continue;
    if (event.type === "user/message") {
      const text = textOf(data.message ?? data);
      if (isInjected(text)) {
        counters.context += 1;
        items.push({ kind: "context", turn, seq: event.seq, time: event.time, text });
      } else {
        counters.user += 1;
        touchTurn(turnBounds, turn, event.time);
        items.push({ kind: "user", turn, seq: event.seq, time: event.time, text });
      }
      continue;
    }
    if (event.type === "assistant/message") {
      counters.assistant += 1;
      touchTurn(turnBounds, turn, event.time);
      const message = data.message ?? {};
      const source = message.source ?? {};
      if (source.provider) model.provider = source.provider;
      if (source.model) model.model = source.model;
      if (data.usage !== undefined) {
        usage.input += data.usage.inputTokens ?? 0;
        usage.output += data.usage.outputTokens ?? 0;
        usage.reported += 1;
      }
      const blocks = [];
      for (const block of blocksOf(message)) {
        if (block.type === "reasoning") blocks.push({ type: "reasoning", text: block.text ?? "" });
        else if (block.type === "text") blocks.push({ type: "text", text: block.text ?? "" });
        else if (block.type === "tool-call") {
          counters.toolCalls += 1;
          const result = resultsByCall.get(block.id);
          const failed = result?.data?.message?.isError === true;
          if (failed) counters.toolErrors += 1;
          blocks.push({
            type: "call",
            name: block.name ?? "tool",
            arguments: block.arguments ?? "",
            callId: block.id,
            result: result === undefined ? undefined : {
              text: textOf(result.data.message),
              isError: failed,
              meta: result.data.meta,
            },
          });
        } else {
          blocks.push({ type: "other", label: block.type ?? "unknown" });
        }
      }
      items.push({ kind: "assistant", turn, seq: event.seq, time: event.time, blocks, usage: data.usage });
      continue;
    }
    if (event.type === "tool/result") {
      const callId = data.message?.toolCallId;
      if (callsInMessages.has(callId)) continue; // already rendered under its call
      items.push({
        kind: "orphan-result",
        turn,
        seq: event.seq,
        time: event.time,
        text: textOf(data.message),
        isError: data.message?.isError === true,
      });
      continue;
    }
    if (event.type === "command/run") {
      counters.commands += 1;
      const item = { kind: "command", turn, seq: event.seq, time: event.time, name: data.name ?? "?", args: data.args ?? "" };
      commandItems.set(data.commandId, item);
      items.push(item);
      continue;
    }
    if (event.type === "command/done") {
      const item = commandItems.get(data.commandId);
      if (item !== undefined) item.done = { kind: data.kind ?? "success", text: data.text ?? "" };
      continue;
    }
    if (event.type === "compaction/start") {
      counters.compacted += 1;
      items.push({ kind: "compaction", turn, seq: event.seq, time: event.time });
    }
  }

  const first = events.find((event) => typeof event.time === "number");
  const last = [...events].reverse().find((event) => typeof event.time === "number");
  let activeMs = 0;
  for (const [, bounds] of turnBounds) activeMs += Math.max(0, bounds.last - bounds.first);
  return {
    header,
    items,
    usage,
    counters,
    model,
    turns: items.filter((item) => item.kind === "turn").length,
    durationMs: activeMs > 0 ? activeMs : first === undefined || last === undefined ? 0 : last.time - first.time,
    firstTime: first?.time ?? Date.now(),
    lastTime: last?.time ?? Date.now(),
  };
}

// ------------------------------------------------------------------- render

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function esc(value) {
  return String(value).replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

/** Escape, then turn fenced code blocks into <pre> so terminal output stays legible. */
function richText(text) {
  const fences = [];
  const withTokens = String(text).replace(/```([^\n`]*)\n([\s\S]*?)```/g, (_match, lang, body) => {
    fences.push(`<pre class="fence" data-lang="${esc(lang.trim())}"><code>${esc(body.replace(/\n$/, ""))}</code></pre>`);
    return `\u0000FENCE${fences.length - 1}\u0000`;
  });
  let html = esc(withTokens);
  html = html.replace(/\u0000FENCE(\d+)\u0000/g, (_match, index) => fences[Number(index)]);
  return html;
}

function prettyArguments(raw) {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function formatDuration(ms) {
  const total = Math.round(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}j ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}d`;
  return `${seconds}d`;
}

function formatNumber(value) {
  return new Intl.NumberFormat("id-ID").format(value);
}

const TIME_FORMAT = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });

function stamp(ms) {
  try {
    return TIME_FORMAT.format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

function initialsOf(name) {
  return String(name).replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toLowerCase();
}

function renderCall(block) {
  const failed = block.result?.isError === true;
  const result = block.result;
  const resultBody = result === undefined
    ? `<p class="pending">no result recorded</p>`
    : `<details class="result"${failed ? ' data-failed="1"' : ""}>
         <summary>${failed ? '<span class="chip error">error</span>' : '<span class="chip ok">result</span>'}
           <span class="muted">${formatNumber(result.text.length)} chars</span></summary>
         <pre class="out">${esc(result.text)}</pre>
       </details>`;
  return `<div class="call">
    <div class="call-head"><span class="tool">${esc(block.name)}</span>
      <span class="call-id">${esc(String(block.callId ?? "").slice(0, 20))}</span></div>
    <details class="args"><summary class="muted">arguments</summary><pre class="out">${esc(prettyArguments(block.arguments))}</pre></details>
    ${resultBody}
  </div>`;
}

function renderAssistant(item) {
  const parts = [];
  for (const block of item.blocks) {
    if (block.type === "reasoning") {
      parts.push(`<details class="reasoning"><summary>reasoning</summary><div class="reasoning-body">${esc(block.text)}</div></details>`);
    } else if (block.type === "text") {
      parts.push(`<div class="md">${richText(block.text)}</div>`);
    } else if (block.type === "call") {
      parts.push(renderCall(block));
    } else {
      parts.push(`<p class="muted">block: ${esc(block.label)}</p>`);
    }
  }
  const usage = item.usage === undefined
    ? ""
    : `<span class="muted">${formatNumber(item.usage.inputTokens ?? 0)} in / ${formatNumber(item.usage.outputTokens ?? 0)} out</span>`;
  return `<article class="entry assistant" id="e${item.seq}">
    <div class="avatar">AI</div>
    <div class="body"><div class="who">Assistant ${usage}</div>${parts.join("")}</div>
  </article>`;
}

function renderUser(item) {
  return `<article class="entry user" id="e${item.seq}">
    <div class="avatar">You</div>
    <div class="body"><div class="who">User <span class="muted">${stamp(item.time)}</span></div>
      <div class="bubble">${richText(item.text)}</div></div>
  </article>`;
}

function renderContext(item) {
  return `<details class="ctx" id="e${item.seq}"><summary>injected context <span class="muted">${formatNumber(item.text.length)} chars · ${stamp(item.time)}</span></summary>
    <div class="ctx-body">${esc(item.text)}</div></details>`;
}

function renderCommand(item) {
  const status = item.done?.kind === "error" ? '<span class="chip error">error</span>' : '<span class="chip ok">ok</span>';
  const detail = item.done?.text === undefined || item.done.text === "" ? "" : `<div class="cmd-text">${esc(item.done.text)}</div>`;
  return `<article class="entry command" id="e${item.seq}">
    <div class="avatar">/</div>
    <div class="body"><div class="who">Command ${status}</div>
      <div class="cmd"><code>/${esc(item.name)}</code> <span class="muted">${esc(item.args)}</span></div>${detail}</div>
  </article>`;
}

function renderItem(item) {
  switch (item.kind) {
    case "user":
      return renderUser(item);
    case "assistant":
      return renderAssistant(item);
    case "command":
      return renderCommand(item);
    case "context":
      return renderContext(item);
    case "orphan-result":
      return `<article class="entry tool" id="e${item.seq}"><div class="avatar">R</div><div class="body">
        <div class="who">Tool result ${item.isError ? '<span class="chip error">error</span>' : ""}</div>
        <pre class="out">${esc(item.text)}</pre></div></article>`;
    case "compaction":
      return `<div class="divider"><span>context compacted</span></div>`;
    case "turn":
      return `<h2 class="turn" id="turn-${item.turn}">Turn ${item.turn} <span class="muted">${stamp(item.time)}</span></h2>`;
    default:
      return "";
  }
}

function renderHtml(projection, options) {
  const { header, items, counters, usage, model, durationMs, turns } = projection;
  const id = String(header.id ?? "unknown");
  const short = id.replace(/^session-/, "").slice(0, 8);
  const cwd = String(header.cwd ?? process.cwd());
  const title = options.title ?? `Sesi ${basename(cwd)} ${short}`;
  const tokens = usage.input + usage.output;
  const nav = items
    .filter((item) => item.kind === "turn")
    .map((item) => `<a href="#turn-${item.turn}">T${item.turn}</a>`)
    .join("");

  return `<!doctype html>
<html lang="id" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{--bg:#f6f7f9;--card:#fff;--ink:#16181d;--muted:#6b7280;--line:#e3e6ea;--accent:#2563eb;--user:#eef4ff;--call:#f7f8fa;--err:#b42318;--err-bg:#fef3f2;--ok:#067647;--ok-bg:#ecfdf3;--mono:ui-monospace,SFMono-Regular,Menlo,monospace}
[data-theme=dark]{--bg:#0f1115;--card:#161a21;--ink:#e6e9ef;--muted:#98a2b3;--line:#262c36;--accent:#7aa2ff;--user:#172236;--call:#1b2029;--err:#ff9a8f;--err-bg:#2a1512;--ok:#7ee2a8;--ok-bg:#0f2418}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif}
header{max-width:1080px;margin:0 auto;padding:40px 24px 8px}
.eyebrow{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
h1{font-size:26px;line-height:1.2;margin:8px 0 10px}
.meta{color:var(--muted);font-size:13px;display:flex;gap:14px;flex-wrap:wrap}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:22px 0 6px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.kpi b{display:block;font-size:22px;line-height:1.1;font-variant-numeric:tabular-nums}
.kpi span{font-size:12px;color:var(--muted)}
.toolbar{display:flex;gap:8px;margin:16px 0 0;flex-wrap:wrap}
button{font:inherit;font-size:13px;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:6px 10px;cursor:pointer}
button:hover{border-color:var(--accent)}
nav.jump{max-width:1080px;margin:10px auto 0;padding:0 24px;display:flex;gap:6px;flex-wrap:wrap;font-size:12px}
nav.jump a{color:var(--muted);text-decoration:none;border:1px solid var(--line);border-radius:6px;padding:2px 7px}
nav.jump a:hover{color:var(--accent);border-color:var(--accent)}
main{max-width:1080px;margin:0 auto;padding:8px 24px 80px}
h2.turn{font-size:13px;text-transform:uppercase;letter-spacing:.1em;color:var(--muted);border-top:1px solid var(--line);padding-top:18px;margin:36px 0 14px;display:flex;justify-content:space-between;font-weight:600}
h2.turn .muted{text-transform:none;letter-spacing:0;font-weight:400}
.entry{display:grid;grid-template-columns:38px 1fr;gap:12px;margin:16px 0}
.avatar{width:34px;height:34px;border-radius:10px;background:var(--card);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:var(--muted);position:sticky;top:12px}
.entry.user .avatar{color:var(--accent)}
.who{font-size:12px;color:var(--muted);margin:4px 0 6px;display:flex;gap:8px;align-items:center}
.bubble,.md,.reasoning-body,.body{overflow-wrap:anywhere}
.bubble{background:var(--user);border:1px solid var(--line);border-radius:12px;padding:12px 14px;white-space:pre-wrap}
.md{white-space:pre-wrap}
.md .fence,.out{background:var(--call);border:1px solid var(--line);border-radius:10px;padding:10px 12px;overflow:auto;font:12.5px/1.5 var(--mono);white-space:pre;margin:8px 0;max-height:420px}
.md .fence code{font:inherit}
details{margin:8px 0}
summary{cursor:pointer;font-size:13px;color:var(--muted);display:flex;gap:8px;align-items:center;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"▸";font-size:11px}
details[open]>summary::before{content:"▾"}
.reasoning{border-left:2px solid var(--line);padding-left:12px}
.reasoning-body{white-space:pre-wrap;color:var(--muted);font-size:13.5px;max-height:480px;overflow:auto}
.call{border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--card);margin:10px 0}
.call-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
.tool{font-weight:650;font-size:13.5px}
.call-id{font:11px var(--mono);color:var(--muted)}
.chip{font-size:11px;border-radius:999px;padding:2px 8px;font-weight:600}
.chip.ok{color:var(--ok);background:var(--ok-bg)}
.chip.error{color:var(--err);background:var(--err-bg)}
.result .out{max-height:520px}
.pending{color:var(--muted);font-size:13px}
.ctx{margin:10px 0 10px 50px;border:1px dashed var(--line);border-radius:10px;padding:6px 12px}
.ctx-body{white-space:pre-wrap;color:var(--muted);font-size:12.5px;max-height:320px;overflow:auto;margin-top:8px}
.divider{display:flex;align-items:center;gap:12px;color:var(--muted);font-size:12px;margin:28px 0}
.divider::before,.divider::after{content:"";height:1px;background:var(--line);flex:1}
.command .cmd{font:13px var(--mono)}
.cmd-text{color:var(--muted);font-size:13px;margin-top:4px;white-space:pre-wrap}
.muted{color:var(--muted)}
footer{max-width:1080px;margin:0 auto;padding:0 24px 60px;color:var(--muted);font-size:12px}
@media print{
  :root{--bg:#fff;--card:#fff}
  body{font-size:11pt}
  .toolbar,nav.jump,.avatar{display:none}
  .entry{grid-template-columns:1fr}
  details{display:block}
  details>summary{display:none}
  details>:not(summary){display:block!important}
  .out,.reasoning-body{max-height:none;overflow:visible}
  h2.turn{page-break-after:avoid}
  .entry{page-break-inside:avoid}
}
</style>
</head>
<body>
<header>
  <div class="eyebrow">DSH session transcript</div>
  <h1>${esc(title)}</h1>
  <div class="meta">
    <span>${esc(id)}</span>
    <span>${esc(cwd)}</span>
    <span>${stamp(projection.firstTime)} → ${stamp(projection.lastTime)}</span>
    ${model.model ? `<span>${esc(model.provider)} / ${esc(model.model)}</span>` : ""}
  </div>
  <div class="kpis">
    <div class="kpi"><b>${formatNumber(turns)}</b><span>turns</span></div>
    <div class="kpi"><b>${formatNumber(counters.user + counters.assistant)}</b><span>messages</span></div>
    <div class="kpi"><b>${formatNumber(counters.toolCalls)}</b><span>tool calls</span></div>
    <div class="kpi"><b>${formatNumber(counters.toolErrors)}</b><span>tool errors</span></div>
    <div class="kpi"><b>${formatNumber(tokens)}</b><span>tokens</span></div>
    <div class="kpi"><b>${formatDuration(durationMs)}</b><span>active time</span></div>
  </div>
  <div class="toolbar">
    <button id="theme">Toggle theme</button>
    <button id="expand">Expand all</button>
    <button id="collapse">Collapse all</button>
    <button onclick="window.print()">Print / PDF</button>
  </div>
</header>
<nav class="jump">${nav}</nav>
<main>
${items.map(renderItem).join("\n")}
</main>
<footer>
  Generated ${stamp(Date.now())} by <code>scripts/export-html.mjs</code> · ${formatNumber(items.length)} entries ·
  ${counters.compacted} compaction(s) · source log: ${esc(options.source)}
</footer>
<script>
(() => {
  const root = document.documentElement;
  const saved = localStorage.getItem("dsh-transcript-theme");
  if (saved) root.dataset.theme = saved;
  else root.dataset.theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.getElementById("theme").onclick = () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("dsh-transcript-theme", root.dataset.theme);
  };
  document.getElementById("expand").onclick = () => document.querySelectorAll("details").forEach((d) => { d.open = true; });
  document.getElementById("collapse").onclick = () => document.querySelectorAll("details").forEach((d) => { d.open = false; });
})();
</script>
</body>
</html>`;
}

// --------------------------------------------------------------------- main

function timestampSlug(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help === true) {
    console.log("usage: export-html.mjs [--session <id>] [--log <path>] [--out <file>] [--title <text>]");
    return;
  }
  const cwd = process.cwd();
  let logPath = args.log;
  if (logPath === undefined) {
    if (args.session !== undefined) {
      const wanted = args.session.startsWith("session-") ? args.session : `session-${args.session}`;
      const dir = sessionDirs(cwd).find((path) => basename(path) === wanted);
      if (dir === undefined) throw new Error(`session ${args.session} not found in this workspace`);
      logPath = logFileOf(dir);
      if (logPath === undefined) throw new Error(`no log file in ${dir}`);
    } else {
      logPath = newestLog(cwd);
    }
  }
  logPath = resolve(logPath);
  const events = readLog(logPath);
  const projection = project(events);
  const id = String(projection.header.id ?? "unknown").replace(/^session-/, "").slice(0, 8);
  // Default output is this repository's root, independent of the cwd that
  // selects the session.
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const repoDir = basename(scriptDir) === "scripts" ? dirname(scriptDir) : scriptDir;
  const outPath = resolve(
    args.out ?? join(repoDir, `transcript-${id}-${timestampSlug(new Date())}.html`),
  );
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, renderHtml(projection, { title: args.title, source: basename(dirname(logPath)) + "/" + basename(logPath) }));
  const bytes = statSync(outPath).size;
  console.log(`Exported ${projection.counters.user + projection.counters.assistant} messages (${projection.counters.toolCalls} tool calls, ${projection.counters.toolErrors} errors, ${projection.usage.input + projection.usage.output} tokens)`);
  console.log(`→ ${outPath} (${(bytes / 1024).toFixed(1)} KiB)`);
}

try {
  main();
} catch (error) {
  console.error(`export-html: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
