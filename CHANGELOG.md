# Changelog

All notable changes to `@weda90/dsh-session-export` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] — 2026-11-27

### Added
- **Export button** in the DSH conversation input area (HTML, Markdown, JSON).
- **Host route** `/api/session-export` that fetches, normalizes, redacts, serializes, and saves session exports.
- **JSON, Markdown, HTML serializers** producing self-contained, deterministic output (HTML embeds CSS + JS).
- **Secret redaction** (API keys, bearer/basic auth, `sk-…`, AWS/GitHub/GitLab tokens, `key=value` assignments) masked by default before any serializer runs.
- **Tool output truncation** with a visible `[truncated N bytes]` marker on oversized outputs.
- **Path-traversal-safe filenames** (session IDs sanitized against `..`, `/`, `\`).
- **Loopback-only route protection** — cross-origin export requests are rejected with 403.
- **Workspace save** to `<project>/session-exports/` with a web blob-download fallback.
- **Localization**: UI labels available in English (`en`) and Indonesian (`id`).

### Changed
- Exports now save to the user's project root `/session-exports/` instead of the DSH profile directory.
- `lib/client.js` is a generated bundle of `lib/client/src/index.js` (do not edit by hand).

### Fixed
- HTML serializer XSS: script/img tags in user content and tool input/output are escaped.

### Security
- Loopback-only origin/referer check on `/api/session-export` (CSRF protection).
- All exported files ship with secrets redacted and tool outputs truncated by default.

[0.1.0]: https://github.com/weda90/dsh-session-export/releases/tag/v0.1.0
