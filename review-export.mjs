#!/usr/bin/env node
/**
 * Mini human-review script for T03 serializers.
 * Generates standalone artifacts you can open/read to manually verify:
 *  - HTML export with data-ev labels (Diffs/Terminal filters + Search Escape)
 *  - JSON with/without hideToolIO (side-by-side)
 *  - Markdown with/without hideToolIO (side-by-side)
 *
 * Usage:
 *   node review-export.mjs
 *
 * Then open review/export.html in a browser and diff the json/md pairs.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { normalize } from './lib/host/normalize.js';
import { serializeHtml } from './lib/host/serializers/html.js';
import { serializeJson } from './lib/host/serializers/json.js';
import { serializeMarkdown } from './lib/host/serializers/markdown.js';
import {
  sampleSession,
  sampleTitle,
  sampleEvents,
  sampleModelInfo,
} from './tests/fixtures/sample-session.js';

const OUT = './review';
mkdirSync(OUT, { recursive: true });

const model = normalize({
  session: sampleSession,
  title: sampleTitle,
  events: sampleEvents,
  modelInfo: sampleModelInfo,
  exportedAt: '2026-11-26T06:01:26.573Z',
});

// ---------- 1. Standalone HTML (open in browser to test filters + Escape) ----------
const html = serializeHtml(model);
writeFileSync(`${OUT}/export.html`, html);
console.log(`[1/4] HTML  -> ${OUT}/export.html  (${html.length} bytes)`);
console.log('   Open in browser, then:');
console.log('   - uncheck "Diffs"/"Terminal" -> matching tool cards disappear');
console.log('   - type "health" in search, press Escape -> search clears, body restores');

// ---------- 2. JSON side-by-side (full vs hideToolIO) ----------
const jsonFull = serializeJson(model);
const jsonHide = serializeJson(model, { hideToolIO: true });
writeFileSync(`${OUT}/json-full.json`, jsonFull);
writeFileSync(`${OUT}/json-hideToolIO.json`, jsonHide);
console.log(`[2/4] JSON  -> ${OUT}/json-full.json  (${jsonFull.length} bytes)`);
console.log(`        -> ${OUT}/json-hideToolIO.json (${jsonHide.length} bytes)`);
console.log('   Diff: input/output keys removed from every tool_call block');

// ---------- 3. Markdown side-by-side (full vs hideToolIO) ----------
const mdFull = serializeMarkdown(model);
const mdHide = serializeMarkdown(model, { hideToolIO: true });
writeFileSync(`${OUT}/markdown-full.md`, mdFull);
writeFileSync(`${OUT}/markdown-hideToolIO.md`, mdHide);
console.log(`[3/4] MD    -> ${OUT}/markdown-full.md  (${mdFull.length} bytes)`);
console.log(`        -> ${OUT}/markdown-hideToolIO.md (${mdHide.length} bytes)`);
console.log('   Diff: **Input:**/**Output:** sections dropped from tool details');

// ---------- 4. data-ev label inventory (proves filters target real cards) ----------
const evLabels = [...html.matchAll(/data-ev="([^"]+)"/g)].map((m) => m[1]);
const counts = {};
for (const ev of evLabels) counts[ev] = (counts[ev] || 0) + 1;
writeFileSync(`${OUT}/data-ev-inventory.txt`, JSON.stringify(counts, null, 2));
console.log(`[4/4] labels-> ${OUT}/data-ev-inventory.txt`);
console.log('   ', JSON.stringify(counts));
console.log('   Diffs filter targets [data-ev=diff], Terminal targets [data-ev=term]');
console.log();
console.log('Done. Review files in:', OUT);
