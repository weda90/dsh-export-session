// tests/generate-golden.mjs — Generate golden fixtures for serializer tests
//
// Run with: node tests/generate-golden.mjs

import { normalize } from '../lib/host/normalize.js';
import { extractModelInfo } from '../lib/host/transcript.js';
import { serializeJson } from '../lib/host/serializers/json.js';
import { serializeMarkdown } from '../lib/host/serializers/markdown.js';
import { serializeHtml } from '../lib/host/serializers/html.js';
import { sampleSession, sampleTitle, sampleEvents, sampleModelInfo } from './fixtures/sample-session.js';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Normalize the sample session
const model = normalize({
  session: sampleSession,
  title: sampleTitle,
  events: sampleEvents,
  modelInfo: sampleModelInfo,
  exportedAt: '2026-11-26T06:01:26.573Z',
});

// Generate outputs
const jsonOutput = serializeJson(model);
const markdownOutput = serializeMarkdown(model);
const htmlOutput = serializeHtml(model);

// Write golden fixtures
const goldenDir = `${__dirname}/fixtures/golden`;
mkdirSync(goldenDir, { recursive: true });

writeFileSync(`${goldenDir}/sample-session.json`, jsonOutput);
writeFileSync(`${goldenDir}/sample-session.md`, markdownOutput);
writeFileSync(`${goldenDir}/sample-session.html`, htmlOutput);

console.log('Golden fixtures generated in', goldenDir);
console.log('JSON size:', jsonOutput.length, 'bytes');
console.log('Markdown size:', markdownOutput.length, 'bytes');
console.log('HTML size:', htmlOutput.length, 'bytes');