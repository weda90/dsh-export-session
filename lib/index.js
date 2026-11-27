// lib/index.js — host orchestrator for @weda90/dsh-session-export (T04).

import { fetchTranscript, extractModelInfo } from './host/transcript.js';
import { normalize } from './host/normalize.js';
import { serializeJson, serializeMarkdown, serializeHtml } from './host/serializers/index.js';
import { saveToWorkspace, filenameFor } from './host/storage.js';

const inject = ['connection', 'sessionQuery'];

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
        const body = await request.json();
        const { sessionId, format = 'html', saveTo } = body || {};
        const { session, title, events } = await fetchTranscript(ctx, sessionId);
        const modelInfo = extractModelInfo(events);
        const model = normalize({ session, title, events, modelInfo });
        const serializer = SERIALIZERS[format] || serializeHtml;
        const content = serializer(model);
        const ext = format === 'markdown' ? 'md' : format;
        const filename = filenameFor(sessionId, ext);

        // --- MANUAL: set your project root here if auto-detect picks the DSH profile ---
        // DSH sometimes reports session.cwd as the profile dir (~/.dsh/profiles/desktop).
        // Uncomment and set to your active project folder to force it:
        // const projectRoot = '/Users/weda90/Code/your-project';
        // ------------------------------------------------------------------------------

        // Auto-detect: try session fields, skip profile dirs, fall back to process.cwd()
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
          if (p.includes('.dsh/profiles') || p.includes('/.dsh/')) continue;
          projectRoot = p;
          break;
        }

        const saveDir = (saveTo || projectRoot) + '/session-exports';
        let filePath;
        try {
          filePath = await saveToWorkspace(saveDir, filename, content);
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