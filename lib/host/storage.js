// lib/host/storage.js — storage seam for DSH session export (T04).
//
// saveToWorkspace writes content to disk under workspacePath and returns
// the absolute file path. revealInFolder asks the OS to reveal the file
// in its folder (best-effort, no-op in web mode).

import { writeFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { sanitizeFilename } from './redact.js';

const FORMAT_EXT = { html: 'html', md: 'md', json: 'json' };

export function filenameFor(sessionId, format) {
  const ext = FORMAT_EXT[format] || format;
  const safe = sanitizeFilename(String(sessionId || 'session'));
  return `session-${safe}.${ext}`;
}

export async function saveToWorkspace(workspacePath, filename, content) {
  const dir = resolve(workspacePath || process.cwd());
  await mkdir(dir, { recursive: true });
  const filePath = join(dir, filename);
  await writeFile(filePath, content, 'utf8');
  return filePath;
}

export async function revealInFolder(filePath) {
  // Best-effort: shells out to OS reveal command. Returns void.
  try {
    const { exec } = await import('node:child_process');
    const platform = process.platform;
    let cmd;
    if (platform === 'darwin') cmd = `open -R "${filePath}"`;
    else if (platform === 'win32') cmd = `explorer /select,"${filePath}"`;
    else cmd = `xdg-open "${filePath.replace(/[^/]*$/, '')}"`;
    await new Promise((resolvePromise) => {
      exec(cmd, () => resolvePromise());
    });
  } catch {
    // no-op in environments without a GUI
  }
}

export default { filenameFor, saveToWorkspace, revealInFolder };