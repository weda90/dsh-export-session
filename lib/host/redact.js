// lib/host/redact.js — secret redaction & output truncation for exports.
//
// Redacts secrets by default so exported sessions never leak API keys,
// tokens, or credentials. Every pattern is linear (a fixed prefix plus a
// bounded quantifier or a negated char class — no nested quantifiers, no
// backreferences), so matching stays O(n) and is immune to ReDoS on large
// transcripts.

import { Buffer } from 'node:buffer';
import { resolve, sep } from 'node:path';

const MASK = '[REDACTED]';

// Default cap for a single tool output before truncation (bytes).
export const DEFAULT_MAX_TOOL_OUTPUT_BYTES = 64 * 1024;

// --- Linear secret patterns -------------------------------------------------
// Each pattern is a fixed prefix followed by a bounded/simple token class.

const HEADER_BEARER = /Authorization:\s*Bearer\s+\S+/gi;
const HEADER_BASIC = /Authorization:\s*Basic\s+\S+/gi;
const SK_KEY = /sk-[A-Za-z0-9_-]{20,60}/g;
const AWS_KEY = /AKIA[0-9A-Z]{16}/g;
const GITHUB_TOKEN = /(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{20,})/g;
// Generic secret assignments: KEY = "value" / key:value (captures the key name)
const SECRET_ASSIGN = /(api[_-]?key|secret|token|password|passwd|pwd)\s*[:=]\s*["']?[^"'\s;}]+["']?/gi;

/**
 * Redact secrets inside a single string, keeping the key/header name intact.
 * @param {string} text - Text possibly containing secrets
 * @returns {string} Text with secret values replaced by [REDACTED]
 */
export function redactText(text) {
  if (typeof text !== 'string') return text;
  return String(text)
    .replace(HEADER_BEARER, `Authorization: Bearer ${MASK}`)
    .replace(HEADER_BASIC, `Authorization: Basic ${MASK}`)
    .replace(SK_KEY, `sk-${MASK}`)
    .replace(AWS_KEY, `AKIA${MASK}`)
    .replace(GITHUB_TOKEN, MASK)
    .replace(SECRET_ASSIGN, (match, key) => `${key}=${MASK}`);
}

/**
 * Truncate a tool output to maxBytes, appending a visible marker when cut.
 * @param {string} output - Tool output text
 * @param {number} [maxBytes] - Byte cap (default 64 KiB)
 * @returns {string} Output, possibly truncated with `[truncated N bytes]`
 */
export function truncateOutput(output, maxBytes = DEFAULT_MAX_TOOL_OUTPUT_BYTES) {
  if (typeof output !== 'string') return output;
  const bytes = Buffer.byteLength(output, 'utf8');
  if (bytes <= maxBytes) return output;
  // Slice by byte length; Node replaces any partial UTF-8 sequence at the cut
  // with U+FFFD, which is acceptable for a truncation marker.
  const cut = Buffer.from(output, 'utf8').subarray(0, maxBytes).toString('utf8');
  return `${cut}\n[truncated ${bytes - maxBytes} bytes]`;
}

/**
 * Sanitize a filename: neutralize path traversal, hidden-file, and length
 * attacks. Returns a safe basename (never contains separators or dots-only).
 * @param {string} name - Raw filename
 * @returns {string} Safe basename
 */
export function sanitizeFilename(name) {
  const safe = String(name || 'session')
    .replace(/[^a-zA-Z0-9._-]/g, '_') // allow only safe chars
    .replace(/\.+/g, '.')              // collapse runs of dots
    .replace(/^\.+/, '')               // strip leading dots (no hidden files)
    .replace(/^[\s_-]+$/, '')          // whitespace/dash-only -> empty
    .slice(0, 200);                    // length cap
  return safe || 'session';
}

/**
 * True when resolved filePath lives inside resolved dir (anti path traversal).
 * @param {string} dir - Directory (will be resolved)
 * @param {string} filePath - Candidate file path (will be resolved)
 * @returns {boolean}
 */
export function isPathWithin(dir, filePath) {
  const base = resolve(dir);
  const target = resolve(filePath);
  return target === base || target.startsWith(base + sep);
}

/**
 * Redact secrets and truncate tool outputs across the whole internal model.
 * Returns a shallow-deep copy; the input model is never mutated.
 * @param {Object} model - Internal model (dsh-session-export/1)
 * @param {Object} [options]
 * @param {boolean} [options.redact=true] - apply secret redaction
 * @param {number} [options.maxToolOutputBytes] - tool output byte cap
 * @returns {Object} Redacted/truncated copy of the model
 */
export function redactModel(model, options = {}) {
  const redact = options.redact !== false;
  const maxBytes =
    options.maxToolOutputBytes === undefined
      ? DEFAULT_MAX_TOOL_OUTPUT_BYTES
      : options.maxToolOutputBytes;

  const copy = JSON.parse(JSON.stringify(model));
  for (const msg of copy.messages || []) {
    for (const block of msg.blocks || []) {
      if (redact) {
        if (block.type === 'text' || block.type === 'reasoning') {
          if (typeof block.text === 'string') {
            block.text = redactText(block.text);
          }
        } else if (block.type === 'tool_call') {
          if (typeof block.output === 'string') {
            block.output = truncateOutput(redactText(block.output), maxBytes);
          }
          const input = block.input || {};
          for (const key of Object.keys(input)) {
            const value = input[key];
            if (typeof value === 'string') {
              input[key] = redactText(value);
            }
          }
        }
      } else if (block.type === 'tool_call') {
        if (typeof block.output === 'string') {
          block.output = truncateOutput(block.output, maxBytes);
        }
      }
    }
  }
  return copy;
}

export { MASK };
