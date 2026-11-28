# @weda90/dsh-session-export

DSH plugin: export your active conversation to **HTML**, **Markdown**, or **JSON** with one click, straight from the conversation view.

## What it does

Adds an **Export** button to the DSH conversation input area. Click it, pick HTML, Markdown, or JSON, and the plugin:

1. Fetches the active session transcript from the DSH host API.
2. Redacts secrets (API keys, bearer/basic auth headers, `sk-…` keys, AWS/GitHub/GitLab tokens) by default.
3. Serializes to your chosen format (self-contained HTML embeds its CSS and JS).
4. Saves the file to your project's `session-exports/` folder — or falls back to a browser blob download on DSH Web.

## Install

### DSH Desktop (plugin folder)

Place the packaged plugin into your DSH plugins directory:

```text
~/.dsh/plugins/@weda90/dsh-session-export/
```

With the tarball produced by `pnpm pack --dry-run`:

```bash
mkdir -p ~/.dsh/plugins/@weda90/dsh-session-export
tar -xzf dsh-session-export-0.1.0.tgz -C ~/.dsh/plugins/@weda90/dsh-session-export --strip-components=1
```

Restart DSH Desktop. The **Export** button appears in the conversation input area on the next open session.

### From source (development)

```bash
git clone https://github.com/weda90/dsh-session-export.git
cd dsh-session-export
pnpm install        # install dev tooling only (no runtime dependencies)
pnpm run bundle:client   # build lib/client.js from lib/client/src/index.js
```

Then load `lib/index.js` as a DSH plugin per your DSH host's plugin-loading instructions.

## Requirements

| Item | Minimum |
|------|---------|
| DSH runtime | `dsh >= 0.2.0` |
| Node (development bundle step) | `>= 18` |
| pnpm | any version that resolves `pnpm-lock.yaml` |

The package declares `"engines": { "dsh": ">=0.2.0" }` — pin this to match your target DSH runtime versions.

## Features

- **One-click export** — button injected into `conversation.input.right`, with HTML / Markdown / JSON dropdown.
- **Secrets redacted by default** — API keys, tokens, auth headers, and `key=value` assignments are masked before anything is written.
- **Tool output truncation** — oversized tool outputs end with a visible `[truncated N bytes]` marker instead of freezing the UI.
- **Path-traversal-safe filenames** — session IDs are sanitized (`..`, `/`, `\` stripped) before saving.
- **Loopback-only route** — `/api/session-export` rejects cross-origin requests with 403 (CSRF protection).
- **Workspace save** — files land in `<project>/session-exports/`; DSH Web falls back to a blob download.
- **Self-contained HTML** — CSS and JavaScript are embedded; open the exported file anywhere, offline.
- **Localized UI** — English (`en`) and Indonesian (`id`) labels under `locale/`.

## Limits

- **Host-only export** — the plugin requires DSH Desktop's host route (`/api/session-export`). On DSH Web without host access it falls back to blob download of the serialized content.
- **Single session** — exports the active conversation only; there is no batch or history export.
- **Redaction is a heuristic** — secrets are masked by pattern; an unknown key format may pass through unmasked. Review exports before sharing.
- **No edit history** — exports capture the current transcript state, not edit/redo history.
- **Desktop save location** — files go to `<project>/session-exports/`; if DSH reports `session.cwd` as a DSH profile dir (`~/.dsh/profiles/...`), exports are skipped from that candidate and fall back to `process.cwd()`. Set `SAVE_DIR` in `lib/index.js` to force a folder.

## Localization

UI strings live in `locale/`:

- `locale/en.json` — English
- `locale/id.json` — Indonesian

Add a new language by copying `locale/en.json` and translating the values; keep the `{{error}}` placeholder intact.

## License

MIT. See [`LICENSE`](./LICENSE).
