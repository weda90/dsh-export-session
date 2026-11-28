export const EXPORT_HELP = [
  'Usage: /export-html [options]',
  '',
  'Options:',
  '  --id <sessionId>     Export a specific session (default: current session)',
  '  --output <path>      Output .html path (default: ~/.dsh/exports/YYYY-MM-DD/...)',
  '  --title <text>       Report title',
  '  --no-descendants     Exclude descendant (subagent) sessions',
  '  --no-redact          Disable secret redaction (redaction is ON by default)',
  '  --no-open            Do not open the file in a browser',
  '  --no-reasoning       Hide reasoning blocks',
  '  --theme <t>          light | dark | auto (default: auto)',
  '  --help               Show this help',
].join('\n')

export class ExportArgError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ExportArgError'
  }
}

export function parseExportArgs(raw) {
  const input = String(raw ?? '').trim()
  const tokens = input ? input.split(/\s+/) : []
  const out = {
    sessionId: undefined,
    output: undefined,
    title: undefined,
    descendants: true,
    redact: true,
    open: true,
    reasoning: true,
    theme: 'auto',
    help: false,
  }
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i]
    const next = () => {
      const v = tokens[i + 1]
      if (v === undefined) throw new ExportArgError(`${t} needs a value`)
      i += 1
      return v
    }
    if (t === '--id' || t === '--session') out.sessionId = next()
    else if (t === '--output' || t === '--out') out.output = next()
    else if (t === '--title') out.title = next()
    else if (t === '--theme') out.theme = next()
    else if (t === '--no-descendants') out.descendants = false
    else if (t === '--descendants') out.descendants = true
    else if (t === '--no-redact') out.redact = false
    else if (t === '--redact') out.redact = true
    else if (t === '--no-open') out.open = false
    else if (t === '--open') out.open = true
    else if (t === '--no-reasoning') out.reasoning = false
    else if (t === '--reasoning') out.reasoning = true
    else if (t === '--help' || t === '-h') out.help = true
    else if (t.startsWith('-')) throw new ExportArgError(`Unknown option: ${t}`)
    else if (out.sessionId === undefined) out.sessionId = t
    else throw new ExportArgError(`Unexpected argument: ${t}`)
  }
  if (!['light', 'dark', 'auto'].includes(out.theme)) {
    throw new ExportArgError(`Invalid --theme: ${out.theme} (use light, dark, or auto)`)
  }
  return out
}
