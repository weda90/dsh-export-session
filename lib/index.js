// lib/index.js — host orchestrator for @weda90/dsh-session-export (T04).

import { fetchTranscript, extractModelInfo } from './host/transcript.js';
import { normalize } from './host/normalize.js';
import { serializeJson, serializeMarkdown, serializeHtml } from './host/serializers/index.js';
import { saveToWorkspace, filenameFor } from './host/storage.js';
import { redactModel } from './host/redact.js';

const LOCALHOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

const inject = ['connection', 'sessionQuery'];

// --- SAVE LOCATION -------------------------------------------------
// Exports are written to <saveDir>/session-exports/.
// DSH sometimes reports session.cwd as the profile dir (~/.dsh/profiles/desktop),
// not your project folder. If the file lands in the wrong place, uncomment and
// set SAVE_DIR to your project folder, e.g.:
//   const SAVE_DIR = '/Users/weda90/Code/DSH-project/dsh-session-export';
// -------------------------------------------------------------------
const SAVE_DIR = '/Users/weda90/Code/DSH-project/dsh-session-export';

const SERIALIZERS = { json: serializeJson, md: serializeMarkdown, markdown: serializeMarkdown, html: serializeHtml };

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

        // Save to your active project root /session-exports/.
        // Priority: SAVE_DIR (manual override) > saveTo (request) >
        //   session.workspacePath / projectRoot / root / cwd (skip .dsh profiles) >
        //   process.cwd()
        const s = session || {};
        const candidates = [
          s.workspacePath,
          s.projectRoot,
          s.root,
          s.cwd,
        ];
        let projectRoot = process.cwd();
        for (const cand of candidates) {
          if (!cand || typeof cand !== 'string') continue;
          const p = String(cand);
          if (p.includes('.dsh/profiles') || p.includes('/.dsh/')) continue; // profile dir, not project root
          projectRoot = p;
          break;
        }

        const saveDir = SAVE_DIR || saveTo || projectRoot;
        let filePath;
        try {
          filePath = await saveToWorkspace(saveDir + '/session-exports', filename, content);
        } catch {
          filePath = undefined;
        }

        return new Response(
          JSON.stringify({ ok: true, filePath, filename, format: ext, content }),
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