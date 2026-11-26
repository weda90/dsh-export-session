// lib/host/serializers/html.js — HTML serializer for internal model
//
// Produces a standalone, self-contained HTML file matching
// docs/designs/template.html structure, classes, CSS, and JS.
// All content is escaped to prevent XSS.
//
// CSS and JS are inlined from docs/designs/template.html so the export
// is self-contained regardless of where the plugin is deployed.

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
  const input = block.input || {};
  const cmd = input.command || input.cmd || input.cmdline;
  const hasEdit = (input.oldText || input.old_string || input.oldString || input.search || input.old)
    && (input.newText || input.new_string || input.newString || input.replace || input.new);
  if (hasEdit) {
    return 'diff'; // unified diff (edit_file / edit)
  }
  if (block.name === 'bash' || block.name === 'shell' || block.name === 'exec' || cmd) {
    return 'term'; // terminal / shell command
  }
  return 'tool'; // read / write / generic tool call
}

function renderToolCall(block, hideIo) {
  const statusClass = block.status === 'ok' ? 'ok' : 'fail';
  const statusText = block.status === 'ok' ? 'ok' : 'error';
  const glyph = { write_file: '📝', write: '📝', edit_file: '✏️', edit: '✏️', skill: '🧠', read_file: '📖', read: '📖', bash: '▶', shell: '▶', exec: '▶' }[block.name] || '🔧';
  const input = block.input || {};
  const cmd = input.command || input.cmd || input.cmdline || '';
  const file = input.path || input.file || input.file_path || input.filePath || input.target || input.filename || '';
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
    const oldT = block.input.oldText || block.input.old_string || block.input.oldString || input.search || input.old || '';
    const newT = block.input.newText || block.input.new_string || input.newString || input.replace || input.new || '';
    if (oldT || newT) {
      const diff =
        '@@ -1,1 +1,1 @@\n' +
        '-' + String(oldT).split('\n').join('\n-') + '\n' +
        '+' + String(newT).split('\n').join('\n+');
      lines.push('<pre class="diffsrc" data-file="' + escapeHtml(file) + '">' + escapeHtml(diff) + '</pre>');
    } else if (block.name === 'write_file' || block.name === 'write') {
      const content = block.input.content || block.input.code || block.input.text || '';
      lines.push('<pre class="term">' + escapeHtml(content) + '</pre>');
    } else if (block.name === 'bash' || block.name === 'shell' || block.name === 'exec' || cmd) {
      const output = block.output || '';
      // Match template: terminal output is prefixed with $ command prompt line.
      const promptLine = cmd ? '<span class="p">$ </span><span class="cmd">' + escapeHtml(cmd) + '</span>\n' : '';
      lines.push('<pre class="term">' + promptLine + escapeHtml(output) + '</pre>');
    } else if (block.name === 'read_file' || block.name === 'read') {
      const content = block.output || block.input.content || block.input.text || '';
      lines.push('<pre class="term">' + escapeHtml(content) + '</pre>');
    } else {
      // Generic tool call (skill, etc.): render input so it is not empty.
      const inputKeys = Object.keys(block.input || {});
      if (inputKeys.length > 0) {
        lines.push('<pre class="term">' + escapeHtml(JSON.stringify(block.input, null, 2)) + '</pre>');
      } else if (block.output) {
        lines.push('<pre class="term">' + escapeHtml(block.output) + '</pre>');
      }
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
  // Outline label: prefer text block, fall back to reasoning text, then tool name.
  const textBlock = message.blocks.find(function (b) { return b.type === 'text'; });
  const reasoningBlock = message.blocks.find(function (b) { return b.type === 'reasoning'; });
  const toolBlock = message.blocks.find(function (b) { return b.type === 'tool_call'; });
  let labelText = '';
  if (textBlock) {
    labelText = textBlock.text;
  } else if (reasoningBlock) {
    labelText = reasoningBlock.text;
  } else if (toolBlock) {
    labelText = toolBlock.name + ' tool call';
  }
  const dataLabel = escapeHtml(shortLabel(labelText));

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

// Inlined CSS + JS from docs/designs/template.html (self-contained export).
const TEMPLATE_CSS = "\n/* 1. TOKENS: semua warna lewat variabel, jadi tema gelap cukup mengganti nilainya */\n:root{\n  --bg:#f2f4f7; --panel:#e8ecf1; --ink:#1c2430; --mute:#5d6b7c; --line:#d3dae4;\n  --accent:#2f54d6; --think:#6a45e0; --tool:#4a6a8a; --diffc:#1f8a4c; --termc:#b7791f;\n  --add-bg:#dcf2e3; --add-fg:#12502a; --del-bg:#fadfdf; --del-fg:#7a1b1b; --code:#e3e8ee;\n  --serif:\"Newsreader\",Georgia,\"Times New Roman\",serif;\n  --mono:\"JetBrains Mono\",ui-monospace,Menlo,Consolas,monospace;\n  box-sizing:border-box; padding-top:env(safe-area-inset-top,0px); padding-bottom:env(safe-area-inset-bottom,0px);\n  color-scheme:light;\n}\n@media (prefers-color-scheme:dark){\n  :root:not([data-theme=\"light\"]){\n    --bg:#0e141b; --panel:#131b24; --ink:#dbe3ee; --mute:#8696aa; --line:#233040;\n    --accent:#86a2ff; --think:#a894ff; --tool:#8fb0d0; --diffc:#6fd69a; --termc:#f0b44c;\n    --add-bg:#12301f; --add-fg:#8ee3a6; --del-bg:#3a1618; --del-fg:#f2a0a0; --code:#17212c; color-scheme:dark;\n  }\n}\n:root[data-theme=\"dark\"]{\n  --bg:#0e141b; --panel:#131b24; --ink:#dbe3ee; --mute:#8696aa; --line:#233040;\n  --accent:#86a2ff; --think:#a894ff; --tool:#8fb0d0; --diffc:#6fd69a; --termc:#f0b44c;\n  --add-bg:#12301f; --add-fg:#8ee3a6; --del-bg:#3a1618; --del-fg:#f2a0a0; --code:#17212c; color-scheme:dark;\n}\n*{box-sizing:border-box}\nhtml{height:100%;scroll-padding-top:4.5rem}\n@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}\nbody{margin:0;min-height:100%;background:var(--bg);color:var(--ink);font:17px/1.6 var(--serif);display:grid;grid-template-columns:290px minmax(0,1fr)}\nbutton,input{font:inherit;color:inherit}\n:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n\n/* 2. RAIL: navigasi tetap (sticky). Isinya outline, filter, file, shortcut */\n.rail{position:sticky;top:0;height:100vh;overflow:auto;background:var(--panel);border-right:1px solid var(--line);padding:1.25rem 1rem;font:14px/1.45 var(--serif)}\n.rail h1{font-size:1.1rem;line-height:1.3;margin:0 0 .25rem}\n.meta{color:var(--mute);font-size:13px;margin:0 0 1.2rem}\n.rail h2{font:600 13px/1 var(--mono);color:var(--mute);margin:1.4rem 0 .5rem}\n.rail ul{list-style:none;margin:0;padding:0}\n.ol{max-height:44vh;overflow-y:auto;margin-bottom:.5rem;padding-right:.25rem;scrollbar-width:thin}\n.ol button{display:block;width:100%;text-align:left;background:none;border:0;border-left:3px solid transparent;padding:.4rem .5rem;cursor:pointer;border-radius:0 6px 6px 0}\n.ol button:hover{background:var(--line)}\n.ol button[aria-current=\"true\"]{border-left-color:var(--accent);background:var(--line)}\n.ticks{display:flex;gap:3px;margin-top:.3rem}\n.ticks i{width:14px;height:5px;border-radius:2px}  /* ide utama: satu tick = satu event dalam turn */\n.t-think{background:var(--think)}.t-tool{background:var(--tool)}.t-diff{background:var(--diffc)}.t-term{background:var(--termc)}\n.filters label{display:flex;align-items:center;gap:.5rem;padding:.15rem 0;cursor:pointer}\n.files a{display:flex;justify-content:space-between;gap:.5rem;font:13px var(--mono);color:var(--ink);text-decoration:none;padding:.25rem .3rem;border-radius:4px}\n.files a:hover{background:var(--line)}\n.files .n{white-space:nowrap}.ad{color:var(--diffc)}.dl{color:var(--del-fg)}\nkbd{font:12px var(--mono);background:var(--bg);border:1px solid var(--line);border-bottom-width:2px;border-radius:4px;padding:0 .35rem}\n.keys li{display:flex;justify-content:space-between;padding:.15rem 0}\n\n/* 3. TOPBAR + TRANSCRIPT */\nmain{min-width:0}\n.top{position:sticky;top:0;z-index:5;display:flex;gap:.5rem;align-items:center;padding:.6rem 1.25rem;background:var(--bg);border-bottom:1px solid var(--line)}\n.top input[type=search]{flex:1;min-width:0;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:.4rem .7rem;font:14px var(--mono)}\n.btn{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:.35rem .7rem;font:13px var(--mono);cursor:pointer;white-space:nowrap}\n.btn[aria-pressed=\"true\"]{border-color:var(--accent);color:var(--accent)}\n#menu{display:none}\n.doc{max-width:780px;margin:0 auto;padding:1.5rem 1.25rem 4rem}\n.turn{padding:1.4rem 0;border-bottom:1px solid var(--line)}\n.turn.dim{opacity:.25}\n.user{background:var(--panel);border-radius:12px;padding:.8rem 1rem;margin:0 0 1rem;font-weight:600}\n.user small{display:block;font:400 12px var(--mono);color:var(--mute);margin-bottom:.2rem}\n.say{margin:.8rem 0}\n\n/* reasoning: lebih redup, serif miring, garis ungu di kiri, tertutup secara default */\ndetails.think{margin:.8rem 0;border-left:3px solid var(--think);padding-left:.9rem;color:var(--mute)}\ndetails.think summary{cursor:pointer;font:13px var(--mono);color:var(--think)}\ndetails.think p{font-style:italic;margin:.5rem 0 0}\n\n/* tool card: header ringkas, body bisa berupa diff atau terminal */\n.tool{border:1px solid var(--line);border-radius:10px;margin:1rem 0;overflow:hidden;background:var(--bg)}\n.tool>header{display:flex;gap:.6rem;align-items:center;padding:.5rem .8rem;background:var(--panel);font:13px var(--mono);flex-wrap:wrap}\n.tool>header b{color:var(--tool)}\n.tool>header code{min-width:0;overflow-wrap:anywhere}\n.tool>header .sp{flex:1}\n.st{font:600 12px var(--mono);padding:.05rem .5rem;border-radius:99px;border:1px solid currentColor}\n.st.ok{color:var(--diffc)}.st.fail{color:var(--del-fg)}\n.view{display:flex;gap:2px}\n.view .btn{padding:.05rem .5rem;font-size:12px}\n\n/* diff: tiap baris = grid. Nomor lama, nomor baru, tanda, kode */\n.diffbox{overflow-x:auto;font:13px/1.55 var(--mono)}\n.dw{display:grid;width:max-content;min-width:max(100%,var(--w,0px))}\n.r{display:grid;grid-template-columns:3.2em 3.2em 1.6em 1fr}\n.r i,.c i{font-style:normal;text-align:right;padding-right:.6em;color:var(--mute);user-select:none}\n.r b{text-align:center;font-weight:400;user-select:none}\n.r code{white-space:pre;font:inherit;padding-right:1em}\n.r.a{background:var(--add-bg)}.r.a code,.r.a b{color:var(--add-fg)}\n.r.d{background:var(--del-bg)}.r.d code,.r.d b{color:var(--del-fg)}\n/* nomor baris menempel di kiri (sticky) supaya tetap terlihat saat kode di-scroll */\n.r i,.c i{position:sticky;left:0;z-index:1;background:var(--bg)}\n.r i:nth-child(2){left:3.2em}\n.r b{position:sticky;left:6.4em;z-index:1;background:var(--bg)}\n.r.a i,.r.a b,.c.a i{background:var(--add-bg)}\n.r.d i,.r.d b,.c.d i{background:var(--del-bg)}\n.c.e i{background:var(--code)}\n/* header hunk: pita latar membentang penuh, teksnya menempel di kiri area yang terlihat */\n.diffbox,.pane{container-type:inline-size}\n.r.h{display:block;background:var(--code);color:var(--mute)}\n.r.h>span{position:sticky;left:0;display:block;max-width:100cqw;padding:.15rem .8rem;overflow:hidden;text-overflow:ellipsis;white-space:pre}\n.diffbox.split{overflow:visible}\n.sp2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}\n.pane{overflow-x:auto;min-width:0}\n.pane+.pane{border-left:1px solid var(--line)}\n.c{display:grid;grid-template-columns:3.2em 1fr;min-height:1.55em}\n.c.a{background:var(--add-bg);color:var(--add-fg)}.c.d{background:var(--del-bg);color:var(--del-fg)}.c.e{background:var(--code)}\n.c code{white-space:pre;font:inherit;padding-right:1em}\n\n/* terminal: selalu gelap supaya terasa seperti terminal, di tema apa pun */\n.term{margin:0;padding:.8rem 1rem;background:#0b1118;color:#cfd8e3;font:13px/1.55 var(--mono);overflow-x:auto;white-space:pre}\n.term .p{color:#6fd69a}.term .g{color:#6fd69a}.term .r1{color:#ff7b7b}.term .y{color:#f0c060}.term .d{color:#6f7f93}.term .b{color:#7fb2ff}\n.term .cmd{font-weight:600;color:#fff}\n\nfooter.sum{margin-top:2rem;font:13px var(--mono);color:var(--mute)}\n\n/* filter: class di body menyembunyikan jenis event */\nbody.hide-think [data-ev=think],body.hide-tool [data-ev=tool],body.hide-diff [data-ev=diff],body.hide-term [data-ev=term]{display:none}\n\n@media (max-width:860px){\n  body{grid-template-columns:1fr}\n  .rail{position:fixed;inset:0 auto 0 0;width:min(86vw,320px);z-index:20;transform:translateX(-100%);padding-top:calc(1.25rem + env(safe-area-inset-top,0px))}\n  .rail.open{transform:none;box-shadow:0 0 0 100vmax rgba(0,0,0,.4)}\n  #menu{display:inline-block}\n}\n";
const TEMPLATE_JS = "\n/* 4. JS: tidak ada framework. Tiga tugas: render diff, bangun sidebar dari DOM, pasang shortcut */\nconst $ = (s, r = document) => r.querySelector(s);\nconst $$ = (s, r = document) => [...r.querySelectorAll(s)];\nconst esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');\nlet split = false;\n\n/* a) Parse unified diff (teks biasa) menjadi baris bernomor. Ini format yang sama dengan `git diff`. */\nfunction parseDiff(text) {\n  const rows = []; let o = 0, n = 0;\n  const lines = text.split('\\n'); if (lines[lines.length - 1] === '') lines.pop();\n  for (const l of lines) {\n    const m = l.match(/^@@ -(\\d+)(?:,\\d+)? \\+(\\d+)/);\n    if (m) { o = +m[1]; n = +m[2]; rows.push({ t: 'h', x: l }); continue; }\n    const c = l[0], x = l.slice(1);\n    if (c === '-') rows.push({ t: 'd', o: o++, x });\n    else if (c === '+') rows.push({ t: 'a', n: n++, x });\n    else rows.push({ t: 'c', o: o++, n: n++, x });\n  }\n  return rows;\n}\nconst cell = (r, side) => r\n  ? `<div class=\"c ${r.t === 'c' ? '' : r.t}\"><i>${r[side] ?? ''}</i><code>${esc(r.x)}</code></div>`\n  : '<div class=\"c e\"><i></i><code></code></div>';\n\nfunction draw(box) {\n  const rows = box._rows;\n  box.classList.toggle('split', split);\n  box.style.removeProperty('--w');\n  if (!split) {\n    box.innerHTML = '<div class=\"dw\">' + rows.map(r => r.t === 'h' ? `<div class=\"r h\"><span>${esc(r.x)}</span></div>`\n      : `<div class=\"r ${r.t === 'c' ? '' : r.t}\"><i>${r.o ?? ''}</i><i>${r.n ?? ''}</i><b>${{ a: '+', d: '-', c: '' }[r.t]}</b><code>${esc(r.x)}</code></div>`).join('') + '</div>';\n    return;\n  }\n  let L = '', R = '', i = 0;\n  while (i < rows.length) {\n    const r = rows[i];\n    if (r.t === 'h') { L += `<div class=\"r h\"><span>${esc(r.x)}</span></div>`; R += '<div class=\"r h\"><span>&nbsp;</span></div>'; i++; }\n    else if (r.t === 'c') { L += cell(r, 'o'); R += cell(r, 'n'); i++; }\n    else {\n      const ds = [], as = [];\n      while (rows[i] && rows[i].t === 'd') ds.push(rows[i++]);\n      while (rows[i] && rows[i].t === 'a') as.push(rows[i++]);\n      for (let k = 0; k < Math.max(ds.length, as.length); k++) { L += cell(ds[k], 'o'); R += cell(as[k], 'n'); }\n    }\n  }\n  box.innerHTML = '<div class=\"sp2\"><div class=\"pane\"><div class=\"dw\">' + L + '</div></div><div class=\"pane\"><div class=\"dw\">' + R + '</div></div></div>';\n  /* samakan lebar scroll kedua sisi, lalu sinkronkan scrollLeft dua arah */\n  const [a, b] = box.querySelectorAll('.pane');\n  box.style.setProperty('--w', Math.max(a.firstChild.scrollWidth, b.firstChild.scrollWidth) + 'px');\n  [[a, b], [b, a]].forEach(([s, t]) => s.addEventListener('scroll', () => { if (t.scrollLeft !== s.scrollLeft) t.scrollLeft = s.scrollLeft; }));\n}\n\nconst stats = {};\n$$('.diffsrc').forEach((pre, idx) => {\n  const rows = parseDiff(pre.textContent);\n  const add = rows.filter(r => r.t === 'a').length, del = rows.filter(r => r.t === 'd').length;\n  const box = document.createElement('div');\n  box.className = 'diffbox'; box.id = 'diff' + idx; box._rows = rows;\n  pre.replaceWith(box); draw(box);\n  const card = box.closest('.tool');\n  $('.stat', card).innerHTML = `<span class=\"ad\">+${add}</span> <span class=\"dl\">-${del}</span>`;\n  const f = pre.dataset.file;\n  (stats[f] ||= { add: 0, del: 0, id: box.id }); stats[f].add += add; stats[f].del += del;\n});\n\n/* b) Sidebar dibangun dari DOM transkrip, jadi export tetap satu sumber kebenaran */\nconst turns = $$('.turn');\nconst tickClass = { think: 't-think', tool: 't-tool', diff: 't-diff', term: 't-term' };\n$('#outline').innerHTML = turns.map(t => {\n  const ticks = $$('[data-ev]', t).map(e => `<i class=\"${tickClass[e.dataset.ev]}\"></i>`).join('');\n  return `<li><button data-go=\"${t.id}\">${esc(t.dataset.label)}<div class=\"ticks\">${ticks}</div></button></li>`;\n}).join('');\n$('#files').innerHTML = Object.entries(stats).map(([f, s]) =>\n  `<li><a href=\"#${s.id}\"><span>${f}</span><span class=\"n\"><span class=\"ad\">+${s.add}</span> <span class=\"dl\">-${s.del}</span></span></a></li>`).join('');\n\n$('#outline').addEventListener('click', e => {\n  const b = e.target.closest('[data-go]'); if (!b) return;\n  document.getElementById(b.dataset.go).scrollIntoView(); $('#rail').classList.remove('open');\n});\n$('#files').addEventListener('click', () => $('#rail').classList.remove('open'));\n\n/* scrollspy: tandai turn yang sedang dibaca */\nconst spy = new IntersectionObserver(es => es.forEach(en => {\n  if (en.isIntersecting) $$('#outline button').forEach(b => b.setAttribute('aria-current', b.dataset.go === en.target.id));\n}), { rootMargin: '-20% 0px -70% 0px' });\nturns.forEach(t => spy.observe(t));\n\n/* c) Kontrol */\n$$('#filters input').forEach(cb => cb.addEventListener('change', () => document.body.classList.toggle('hide-' + cb.dataset.f, !cb.checked)));\n\nfunction setMode(v) {\n  split = v; $('#mode').setAttribute('aria-pressed', v); $('#mode').textContent = v ? 'Unified diff' : 'Split diff';\n  $$('.diffbox').forEach(draw);\n}\n$('#mode').onclick = () => setMode(!split);\n\nfunction toggleTheme() {\n  const root = document.documentElement;\n  const cur = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');\n  root.dataset.theme = cur === 'dark' ? 'light' : 'dark';\n}\n$('#theme').onclick = toggleTheme;\n$('#menu').onclick = () => $('#rail').classList.toggle('open');\n\n$('#q').addEventListener('input', e => {\n  const q = e.target.value.trim().toLowerCase(); let hit = 0;\n  turns.forEach(t => { const m = !q || t.textContent.toLowerCase().includes(q); t.classList.toggle('dim', !m); if (q && m) hit++; });\n  $('#count').textContent = q ? hit + ' turn cocok' : '';\n});\n\ndocument.addEventListener('click', e => {\n  const b = e.target.closest('.copy'); if (!b) return;\n  try { navigator.clipboard.writeText(b.dataset.cmd).then(() => { b.textContent = 'Disalin'; setTimeout(() => b.textContent = 'Salin', 1200); }); } catch (_) {}\n});\n\ndocument.addEventListener('keydown', e => {\n  if (e.metaKey || e.ctrlKey || e.altKey) return;\n  if (e.target.matches('input')) {\n    if (e.key === 'Escape') {\n      e.target.value = '';\n      e.target.dispatchEvent(new Event('input', { bubbles: true }));\n      e.target.blur();\n    }\n    return;\n  }\n  const cur = Math.max(0, turns.findIndex(t => t.getBoundingClientRect().bottom > 120));\n  if (e.key === 'j') turns[Math.min(cur + 1, turns.length - 1)].scrollIntoView();\n  else if (e.key === 'k') turns[Math.max(cur - 1, 0)].scrollIntoView();\n  else if (e.key === 'r') { const ds = $$('details.think'); const open = ds.some(d => !d.open); ds.forEach(d => d.open = open); }\n  else if (e.key === 'd') setMode(!split);\n  else if (e.key === 't') toggleTheme();\n  else if (e.key === '/') { e.preventDefault(); $('#q').focus(); }\n});\n";

export function serializeHtml(model, options = {}) {
  const css = TEMPLATE_CSS;
  const js = TEMPLATE_JS;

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
