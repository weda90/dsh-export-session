// lib/index.js — host orchestrator for @weda90/dsh-session-export (T04).

import { fetchTranscript, extractModelInfo } from './host/transcript.js';
import { normalize } from './host/normalize.js';
import { serializeJson, serializeMarkdown, serializeHtml } from './host/serializers/index.js';
import { saveToWorkspace, filenameFor } from './host/storage.js';
import { redactModel } from './host/redact.js';
import path from 'node:path';

const LOCALHOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

const inject = ['connection', 'sessionQuery', 'agents'];

// --- SAVE LOCATION -------------------------------------------------
// Exports are written to <saveDir>/session-exports/.
// DSH sometimes reports session.cwd as the profile dir (~/.dsh/profiles/desktop),
// not your project folder. If the file lands in the wrong place, uncomment and
// set SAVE_DIR to your project folder, e.g.:
//   const SAVE_DIR = '/Users/weda90/Code/DSH-project/dsh-session-export';
// -------------------------------------------------------------------
const SAVE_DIR = undefined;

const SERIALIZERS = { json: serializeJson, md: serializeMarkdown, markdown: serializeMarkdown, html: serializeHtml };

// Find all absolute path strings inside an object (avoids getters/proxies).
const isAbs = (v) =>
  typeof v === 'string' && v.length < 300 && !v.includes('\n') &&
  (v.startsWith('/') || /^[A-Za-z]:[\\/]/.test(v));

function findPaths(obj, prefix, depth = 3, seen = new WeakSet(), out = []) {
  if (obj == null || typeof obj !== 'object' || depth < 0 || seen.has(obj)) return out;
  seen.add(obj);
  let keys;
  try { keys = Reflect.ownKeys(obj); } catch { return out; }
  for (const key of keys) {
    let d;
    try { d = Object.getOwnPropertyDescriptor(obj, key); } catch { continue; }
    if (!d || !('value' in d)) continue;
    const at = prefix ? `${prefix}.${String(key)}` : String(key);
    if (isAbs(d.value)) out.push({ at, value: d.value });
    else if (d.value && typeof d.value === 'object') findPaths(d.value, at, depth - 1, seen, out);
  }
  return out;
}

const PROFILE_RE = /[\\/]\.dsh([\\/]|$)/;
function pickRoot(found) {
  const ok = found.filter((f) => !PROFILE_RE.test(f.value) && !/[\\/]node_modules[\\/]/.test(f.value));
  // prefer keys named cwd/root/workspace*/project*
  return ok.find((f) => /(^|\.)(cwd|root|workspace\w*|project\w*)$/i.test(f.at))?.value ?? null;
}

export function apply(ctx) {
  const connection = ctx && ctx.connection;
  if (!connection || !connection.fetch) {
    return { name: '@weda90/dsh-session-export', version: '0.1.0' };
  }

  connection.fetch.register({
    path: '/api/session-export',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      try {
        // --- Route protection: loopback only, reject cross-site (CSRF) ---
        const origin = request.headers.get('origin') || request.headers.get('referer');
        if (origin) {
          let host;
          try {
            host = new URL(origin).hostname;
          } catch {
            host = String(origin);
          }
          if (!LOCALHOSTS.has(host)) {
            return new Response(
              JSON.stringify({ ok: false, error: 'cross-origin export requests are not allowed' }),
              { status: 403, headers: { 'content-type': 'application/json' } },
            );
          }
        }

        const body = await request.json();
        const { sessionId, format = 'html', saveTo } = body || {};
        const { session, title, events } = await fetchTranscript(ctx, sessionId);
        const modelInfo = extractModelInfo(events);
        let model = normalize({ session, title, events, modelInfo });
        // Hardening: redact secrets + truncate tool outputs by default before serializing.
        model = redactModel(model);
        const serializer = SERIALIZERS[format] || serializeHtml;
        const content = serializer(model);
        const ext = format === 'markdown' ? 'md' : format;
        const filename = filenameFor(sessionId, ext);

        // Find project root by scanning session, agent, and events for absolute paths.
        let agent = null;
        try {
          agent = ctx.agents?.list?.().find((a) => a.id === sessionId) ?? null;
        } catch {}

        const found = [
          ...findPaths(session, 'session'),
          ...findPaths(agent, 'agent'),
          ...findPaths(Array.isArray(events) ? events.slice(0, 200) : null, 'events', 4),
        ];
        const projectRoot = SAVE_DIR || pickRoot(found);

        let filePath;
        let warning;
        if (!projectRoot) {
          // Do NOT fall back to process.cwd(); client can fallback to download Blob from `content`
          warning = 'project root not found; file not written';
        } else {
          try {
            filePath = await saveToWorkspace(path.join(projectRoot, 'session-exports'), filename, content);
          } catch (e) {
            warning = `save failed: ${e?.message || e}`;
          }
        }

        return new Response(
          JSON.stringify({
            ok: true, filePath, filename, format: ext, content, warning,
            debug: { projectRoot, candidates: found.slice(0, 60) },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      } catch (err) {
        return new Response(
          JSON.stringify({ ok: false, error: String(err && err.message || err) }),
          { status: 500, headers: { 'content-type': 'application/json' } },
        );
      }
    },
  });

  return { name: '@weda90/dsh-session-export', version: '0.1.0' };
}

export { inject };