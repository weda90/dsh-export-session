// lib/index.js — host orchestrator for @weda90/dsh-session-export (T04).

import { fetchTranscript, extractModelInfo } from './host/transcript.js';
import { normalize } from './host/normalize.js';
import { serializeJson, serializeMarkdown, serializeHtml } from './host/serializers/index.js';
import { saveToWorkspace, filenameFor } from './host/storage.js';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

// Save exports to the plugin folder itself (not the session's project root,
// not the DSH profile). <plugin>/session-exports/session-<id>.html
const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const SAVE_DIR = pluginRoot + '/session-exports';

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

        const saveDir = SAVE_DIR;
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