export type ToolKind = 'command' | 'edit' | 'read' | 'skill' | 'question' | 'validate' | 'generic'

export type ParsedAskQuestionTool = {
  kind: 'question'
  question: string
  options: string[]
  answer?: string
}

export type CommandBlock = {
  command: string
  output: string
}

export type ParsedCommandTool = {
  kind: 'command'
  commands: string[]
  /** Per-command transcript blocks (preferred for terminal UI). */
  blocks: CommandBlock[]
  cwd?: string
  /** Flat joined output fallback. */
  output: string
}

export type ReadFileSnippet = {
  path: string
  startLine?: number
  endLine?: number
  /** Numbered source lines ready for display. */
  lines: Array<{ number: number; text: string }>
}

export type ParsedReadTool = {
  kind: 'read'
  files: ReadFileSnippet[]
}

export type DiffLine = {
  type: 'context' | 'add' | 'del'
  text: string
  /** Side-aware line number for unified diff rows (hidden for fragments). */
  lineNumber?: number
}

export type ParsedEditTool = {
  kind: 'edit'
  path: string
  action: 'add' | 'update' | 'delete' | 'edit'
  lines: DiffLine[]
  additions: number
  deletions: number
  original?: string
  proposed?: string
}

export type ParsedSkillTool = {
  kind: 'skill'
  name: string
  args: string
  description: string
}

function tryParseJson(raw: string | undefined): unknown {
  if (!raw?.trim()) return null
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function classifyToolName(name: string): ToolKind {
  const n = name.toLowerCase()
  if (n === 'ask_question' || n === 'askquestion' || n === 'question') return 'question'
  if (n === 'skills' || n === 'skill') return 'skill'
  if (n === 'validate_4dm' || n === 'validate4dm' || n === 'diagnostics') return 'validate'
  if (/run_command|execute_command|bash|shell|terminal|run_terminal/.test(n) || n === 'command') {
    return 'command'
  }
  if (/read_file|read_files|file_read|view_file|open_file/.test(n) || n === 'read') {
    return 'read'
  }
  if (
    /write_to_file|write_file|replace_in_file|search_replace|apply_patch|apply_diff|edit_file|create_file|delete_file|editedexistingfile|newfilecreated|file_edit|^editor$/.test(
      n
    ) ||
    n === 'write' ||
    n === 'edit' ||
    n === 'str_replace'
  ) {
    return 'edit'
  }
  return 'generic'
}

function collectCommands(input: Record<string, unknown>): string[] {
  if (typeof input.command === 'string' && input.command.trim()) return [input.command.trim()]
  if (typeof input.cmd === 'string' && input.cmd.trim()) return [input.cmd.trim()]
  if (Array.isArray(input.commands)) {
    return input.commands
      .map((item) => {
        if (typeof item === 'string') return item.trim()
        const record = asRecord(item)
        if (record && typeof record.command === 'string') return record.command.trim()
        return ''
      })
      .filter(Boolean)
  }
  return []
}

function unescapeNewlines(text: string): string {
  // Prefer real newlines; repair double-escaped payloads from truncated JSON.
  if (text.includes('\n')) return text
  if (!text.includes('\\n')) return text
  return text
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
}

function commandBlocksFromValue(value: unknown): CommandBlock[] {
  if (value == null) return []

  if (typeof value === 'string') {
    const nested = tryParseJson(value)
    if (nested != null && nested !== value) return commandBlocksFromValue(nested)
    return []
  }

  if (Array.isArray(value)) {
    const blocks: CommandBlock[] = []
    for (const item of value) {
      const record = asRecord(item)
      if (!record) continue
      const command =
        (typeof record.query === 'string' && record.query.trim()) ||
        (typeof record.command === 'string' && record.command.trim()) ||
        (typeof record.cmd === 'string' && record.cmd.trim()) ||
        ''
      let output = ''
      if (typeof record.result === 'string') output = record.result
      else if (typeof record.stdout === 'string') {
        output = record.stdout
        if (typeof record.stderr === 'string' && record.stderr.trim()) {
          output = `${output}\n${record.stderr}`
        }
      } else if (typeof record.output === 'string') output = record.output
      if (!command && !output.trim()) continue
      blocks.push({
        command: command || '(command)',
        output: unescapeNewlines(output),
      })
    }
    return blocks
  }

  const record = asRecord(value)
  if (!record) return []

  if (
    typeof record.query === 'string' ||
    typeof record.result === 'string' ||
    typeof record.stdout === 'string'
  ) {
    const command =
      (typeof record.query === 'string' && record.query.trim()) ||
      (typeof record.command === 'string' && record.command.trim()) ||
      ''
    let output = ''
    if (typeof record.result === 'string') output = record.result
    else if (typeof record.stdout === 'string') {
      output = record.stdout
      if (typeof record.stderr === 'string' && record.stderr.trim()) {
        output = `${output}\n${record.stderr}`
      }
    } else if (typeof record.output === 'string') output = record.output
    if (command || output.trim()) {
      return [{ command: command || '(command)', output: unescapeNewlines(output) }]
    }
  }

  return []
}

function formatOutput(value: unknown): string {
  const blocks = commandBlocksFromValue(value)
  if (blocks.length > 0) {
    return blocks
      .map((block) => {
        const body = block.output.trimEnd()
        return body ? `$ ${block.command}\n${body}` : `$ ${block.command}`
      })
      .join('\n\n')
  }

  if (value == null) return ''
  if (typeof value === 'string') {
    const nested = tryParseJson(value)
    if (nested != null && nested !== value) return formatOutput(nested)
    // Truncated JSON still often contains a quoted "result" field.
    const match = value.match(/"result"\s*:\s*"((?:\\.|[^"\\])*)"/)
    if (match?.[1] != null) {
      try {
        return unescapeNewlines(JSON.parse(`"${match[1]}"`) as string)
      } catch {
        return unescapeNewlines(match[1])
      }
    }
    return unescapeNewlines(value)
  }
  if (Array.isArray(value)) {
    try {
      return JSON.stringify(value, null, 2)
    } catch {
      return String(value)
    }
  }
  const record = asRecord(value)
  if (!record) {
    try {
      return JSON.stringify(value, null, 2)
    } catch {
      return String(value)
    }
  }
  const parts: string[] = []
  if (typeof record.stdout === 'string') parts.push(record.stdout)
  if (typeof record.stderr === 'string' && record.stderr.trim()) {
    parts.push(record.stderr)
  }
  if (typeof record.output === 'string') parts.push(record.output)
  if (parts.length > 0) return unescapeNewlines(parts.join('\n'))
  try {
    return JSON.stringify(record, null, 2)
  } catch {
    return ''
  }
}

export function parseCommandTool(
  input?: string,
  output?: string,
  error?: string
): ParsedCommandTool | null {
  const parsed = asRecord(tryParseJson(input)) ?? {}
  const outputRaw = tryParseJson(output) ?? output
  const blocksFromOutput = commandBlocksFromValue(outputRaw)
  const commands = collectCommands(parsed)
  const fromBlocks = blocksFromOutput.map((block) => block.command).filter(Boolean)
  const fromQueryRecord = asRecord(outputRaw)
  const fromQuery =
    typeof fromQueryRecord?.query === 'string' && fromQueryRecord.query.trim()
      ? [fromQueryRecord.query.trim()]
      : []
  const fallback =
    typeof input === 'string' && input.trim() && !input.trim().startsWith('{') ? [input.trim()] : []
  const list =
    commands.length > 0
      ? commands
      : fromBlocks.length > 0
        ? fromBlocks
        : fromQuery.length > 0
          ? fromQuery
          : fallback
  if (list.length === 0 && !output?.trim() && !error?.trim()) return null
  const cwd = typeof parsed.cwd === 'string' ? parsed.cwd : undefined
  const errorText = error?.trim() || ''
  const blocks: CommandBlock[] =
    blocksFromOutput.length > 0
      ? blocksFromOutput
      : list.map((command, index) => ({
          command,
          output: index === 0 ? errorText || formatOutput(outputRaw) : '',
        }))
  const flat =
    errorText ||
    blocks
      .map((block) => {
        const body = block.output.trimEnd()
        return body ? `$ ${block.command}\n${body}` : `$ ${block.command}`
      })
      .join('\n\n')

  return {
    kind: 'command',
    commands: list.length > 0 ? list : blocks.map((block) => block.command),
    blocks,
    cwd,
    output: flat,
  }
}

type DiffOp = { type: 'context' | 'add' | 'del'; text: string }

function computeLcsTable(a: string[], b: string[]): number[][] {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])
    }
  }
  return dp
}

function diffOpsFromTexts(oldText: string, newText: string): DiffOp[] {
  const oldLines = oldText ? oldText.split('\n') : []
  const newLines = newText ? newText.split('\n') : []
  const dp = computeLcsTable(oldLines, newLines)
  const ops: DiffOp[] = []
  let i = oldLines.length
  let j = newLines.length
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      ops.unshift({ type: 'context', text: oldLines[i - 1] })
      i--
      j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      ops.unshift({ type: 'add', text: newLines[j - 1] })
      j--
    } else {
      ops.unshift({ type: 'del', text: oldLines[i - 1] })
      i--
    }
  }
  return ops
}

function diffLinesFromTexts(
  oldText: string,
  newText: string,
  options?: { fragment?: boolean; startLine?: number }
): DiffLine[] {
  const ops = diffOpsFromTexts(oldText, newText)
  let oldNum = options?.startLine ?? 1
  let newNum = options?.startLine ?? 1
  const numbered = options?.fragment !== true
  const lines: DiffLine[] = []

  for (const op of ops) {
    if (op.type === 'context') {
      lines.push({
        type: 'context',
        text: op.text,
        lineNumber: numbered ? oldNum : undefined,
      })
      oldNum += 1
      newNum += 1
      continue
    }
    if (op.type === 'del') {
      lines.push({
        type: 'del',
        text: op.text,
        lineNumber: numbered ? oldNum : undefined,
      })
      oldNum += 1
      continue
    }
    lines.push({
      type: 'add',
      text: op.text,
      lineNumber: numbered ? newNum : undefined,
    })
    newNum += 1
  }

  return lines
}

function withSequentialLineNumbers(lines: DiffLine[]): DiffLine[] {
  let oldNum = 1
  let newNum = 1
  return lines.map((line) => {
    if (line.lineNumber != null) return line
    if (line.type === 'context') {
      const lineNumber = oldNum
      oldNum += 1
      newNum += 1
      return { ...line, lineNumber }
    }
    if (line.type === 'del') {
      const lineNumber = oldNum
      oldNum += 1
      return { ...line, lineNumber }
    }
    const lineNumber = newNum
    newNum += 1
    return { ...line, lineNumber }
  })
}

function filterDiffNoise(lines: DiffLine[], path: string): DiffLine[] {
  const base = path.split('/').pop() ?? path
  return lines.filter((line) => {
    const text = line.text.trim()
    if (!text) return true
    if (text === path || text === base) return false
    if (text === `--- a/${path}` || text === `+++ b/${path}`) return false
    if (text.startsWith('--- a/') || text.startsWith('+++ b/')) return false
    if (text === '@@ … @@' || text.startsWith('@@ ')) return false
    return true
  })
}

function linesFromUnified(text: string): DiffLine[] {
  const lines: DiffLine[] = []
  for (const line of text.split('\n')) {
    if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('@@')) continue
    if (line.startsWith('+')) lines.push({ type: 'add', text: line.slice(1) })
    else if (line.startsWith('-')) lines.push({ type: 'del', text: line.slice(1) })
    else lines.push({ type: 'context', text: line.startsWith(' ') ? line.slice(1) : line })
  }
  return withSequentialLineNumbers(lines)
}

/** Cline apply_patch format: *** Update/Add/Delete File: path, then +/-/space lines. */
function linesFromApplyPatch(text: string): DiffLine[] {
  const lines: DiffLine[] = []
  for (const line of text.split('\n')) {
    if (
      line.startsWith('***') ||
      line.startsWith('@@') ||
      line.startsWith('diff --git') ||
      line.startsWith('index ')
    ) {
      continue
    }
    if (line.startsWith('+')) lines.push({ type: 'add', text: line.slice(1) })
    else if (line.startsWith('-')) lines.push({ type: 'del', text: line.slice(1) })
    else if (line.startsWith(' ')) lines.push({ type: 'context', text: line.slice(1) })
  }
  return lines
}

function linesFromSearchReplace(patch: string): DiffLine[] {
  const lines: DiffLine[] = []
  const blocks = patch.split(/-------\s*SEARCH/)
  for (const block of blocks) {
    if (!block.trim()) continue
    const parts = block.split(/=======\n?/)
    const search = (parts[0] ?? '').replace(/^\n/, '').replace(/\n?\+{7}\s*REPLACE[\s\S]*$/, '')
    const replacePart = parts[1] ?? ''
    const replace = replacePart
      .replace(/\n?\+{7}\s*REPLACE\s*\n?/, '')
      .replace(/\n?<<<<<<<+\s*$/, '')
    for (const line of search.split('\n')) {
      if (line.trim() === '' && lines.length === 0) continue
      lines.push({ type: 'del', text: line })
    }
    for (const line of replace.split('\n')) {
      if (line.includes('+++++++')) continue
      lines.push({ type: 'add', text: line })
    }
  }
  return lines.filter((line, index, all) => !(line.text === '' && index === all.length - 1))
}

function countDiff(lines: DiffLine[]): { additions: number; deletions: number } {
  let additions = 0
  let deletions = 0
  for (const line of lines) {
    if (line.type === 'add') additions += 1
    if (line.type === 'del') deletions += 1
  }
  return { additions, deletions }
}

function looksLikePath(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || trimmed === 'file' || trimmed === 'done' || trimmed === 'failed') return false
  // Reject prose / tool names; accept paths with separators or extensions.
  if (/\s/.test(trimmed) && !trimmed.includes('/') && !trimmed.includes('\\')) return false
  return (
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('.') ||
    trimmed.startsWith('Project') ||
    trimmed.startsWith('Sources')
  )
}

/** Strip diff preview suffixes from sidecar summaries like `path.json +{ + "version"...`. */
export function normalizePathCandidate(value: string): string {
  const trimmed = value.trim().replace(/\\/g, '/')
  if (!trimmed) return trimmed

  const fromPatch = trimmed.match(/^\*\*\*\s*(?:Update|Add|Delete)\s+File:\s*([^\n*]+)/i)
  if (fromPatch?.[1]?.trim()) return fromPatch[1].trim()

  const pathBeforeDiff = trimmed.match(/^(\S+(?:\/\S+)*)\s+(?=[+-])/)
  if (pathBeforeDiff?.[1] && looksLikePath(pathBeforeDiff[1])) return pathBeforeDiff[1]

  if (looksLikePath(trimmed)) return trimmed
  return trimmed.split(/\s+/)[0] ?? trimmed
}

/** Recover a path from truncated JSON or apply_patch text when JSON.parse fails. */
function extractPathFromRaw(raw?: string): string | null {
  if (!raw?.trim()) return null
  const patterns = [
    /"path"\s*:\s*"((?:\\.|[^"\\])*)"/,
    /"file_path"\s*:\s*"((?:\\.|[^"\\])*)"/,
    /"filePath"\s*:\s*"((?:\\.|[^"\\])*)"/,
    /"target_file"\s*:\s*"((?:\\.|[^"\\])*)"/,
    /\*\*\*\s*(?:Update|Add|Delete)\s+File:\s*([^\n*]+)/i,
  ]
  for (const pattern of patterns) {
    const match = raw.match(pattern)
    const captured = match?.[1]?.trim()
    if (!captured) continue
    let cleaned = captured
    try {
      cleaned = JSON.parse(`"${captured}"`) as string
    } catch {
      cleaned = captured.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\')
    }
    cleaned = cleaned.trim().replace(/\\/g, '/')
    if (looksLikePath(cleaned)) return cleaned
  }
  return null
}

function pathFromApplyPatch(text: string): string | null {
  const match = text.match(/\*\*\*\s*(?:Update|Add|Delete)\s+File:\s*([^\n*]+)/i)
  const path = match?.[1]?.trim()
  return path && looksLikePath(path) ? path.replace(/\\/g, '/') : null
}

function pickPath(
  record: Record<string, unknown>,
  fallbackSummary?: string,
  rawInput?: string
): string {
  for (const key of ['path', 'file_path', 'filePath', 'target_file']) {
    const value = record[key]
    if (typeof value === 'string' && looksLikePath(value)) return value.replace(/\\/g, '/')
  }
  // Only treat `file` as a path when it looks like one (avoid false positives).
  if (typeof record.file === 'string' && looksLikePath(record.file)) {
    return record.file.replace(/\\/g, '/')
  }
  if (typeof record.input === 'string') {
    const fromPatch = pathFromApplyPatch(record.input)
    if (fromPatch) return fromPatch
  }
  const fromRaw = extractPathFromRaw(rawInput)
  if (fromRaw) return normalizePathCandidate(fromRaw)
  if (fallbackSummary) {
    const normalized = normalizePathCandidate(fallbackSummary)
    if (looksLikePath(normalized)) return normalized
  }
  return 'file'
}

/** Parse `N | text` / `N|text` numbered dump from read_file tools. */
function linesFromNumberedDump(
  raw: string,
  fallbackStart = 1
): Array<{ number: number; text: string }> {
  const text = unescapeNewlines(raw)
  const lines: Array<{ number: number; text: string }> = []
  let inferred = fallbackStart
  for (const line of text.split('\n')) {
    const match = line.match(/^\s*(\d+)\s*\|\s?(.*)$/)
    if (match) {
      const number = Number(match[1])
      lines.push({ number, text: match[2] ?? '' })
      inferred = number + 1
      continue
    }
    lines.push({ number: inferred, text: line })
    inferred += 1
  }
  return lines.slice(0, 400)
}

function pathFromReadQuery(query: string): string {
  const trimmed = query.trim()
  // Common shapes: "path/to/file", "path (1-40)", "read path:1-40"
  const range = trimmed.match(/^(.+?)\s*(?:\(|:)\s*\d+\s*[-–]\s*\d+\s*\)?\s*$/)
  if (range?.[1]) return range[1].trim().replace(/\\/g, '/')
  if (trimmed.includes('/') || trimmed.includes('.')) return trimmed.replace(/\\/g, '/')
  return trimmed
}

export function parseReadTool(
  input?: string,
  output?: string,
  error?: string
): ParsedReadTool | null {
  const inputRecord = asRecord(tryParseJson(input))
  const requested: Array<{ path: string; startLine?: number; endLine?: number }> = []

  if (inputRecord) {
    const files = inputRecord.files
    if (Array.isArray(files)) {
      for (const item of files) {
        const record = asRecord(item)
        if (!record) continue
        const path = pickPath(record)
        if (path === 'file') continue
        const startLine =
          typeof record.start_line === 'number'
            ? record.start_line
            : typeof record.startLine === 'number'
              ? record.startLine
              : undefined
        const endLine =
          typeof record.end_line === 'number'
            ? record.end_line
            : typeof record.endLine === 'number'
              ? record.endLine
              : undefined
        requested.push({ path, startLine, endLine })
      }
    } else {
      const path = pickPath(inputRecord)
      if (path !== 'file') {
        requested.push({
          path,
          startLine:
            typeof inputRecord.start_line === 'number' ? inputRecord.start_line : undefined,
          endLine: typeof inputRecord.end_line === 'number' ? inputRecord.end_line : undefined,
        })
      }
    }
  }

  const byPath = new Map<string, ReadFileSnippet>()
  for (const req of requested) {
    byPath.set(req.path, {
      path: req.path,
      startLine: req.startLine,
      endLine: req.endLine,
      lines: [],
    })
  }

  const outputRaw = tryParseJson(output) ?? output
  const blocks = Array.isArray(outputRaw) ? outputRaw : outputRaw ? [outputRaw] : []

  for (const item of blocks) {
    const record = asRecord(item)
    if (!record) continue
    const resultText =
      typeof record.result === 'string'
        ? record.result
        : typeof record.content === 'string'
          ? record.content
          : typeof record.text === 'string'
            ? record.text
            : ''
    if (!resultText.trim() && typeof item === 'string') continue

    let path = ''
    if (typeof record.path === 'string') path = record.path.replace(/\\/g, '/')
    else if (typeof record.query === 'string') path = pathFromReadQuery(record.query)
    if (!path && requested[0]) path = requested[0].path
    if (!path) continue

    const existing = byPath.get(path)
    const start = existing?.startLine ?? 1
    const lines = linesFromNumberedDump(resultText || '', start)
    byPath.set(path, {
      path,
      startLine: existing?.startLine ?? lines[0]?.number,
      endLine: existing?.endLine ?? lines[lines.length - 1]?.number,
      lines,
    })
  }

  // Still show requested files while the tool is running (empty preview).
  if (byPath.size === 0 && requested.length === 0) {
    if (!error?.trim() && !output?.trim() && !input?.trim()) return null
    // Last resort: treat whole output as a single anonymous snippet.
    if (
      typeof output === 'string' &&
      output.trim() &&
      !output.trim().startsWith('{') &&
      !output.trim().startsWith('[')
    ) {
      return {
        kind: 'read',
        files: [
          {
            path: 'file',
            lines: linesFromNumberedDump(output),
          },
        ],
      }
    }
    if (requested.length === 0) return null
  }

  const files = [...byPath.values()]
  if (files.length === 0) return null
  return { kind: 'read', files }
}

export function parseEditTool(
  name: string,
  input?: string,
  output?: string,
  summary?: string
): ParsedEditTool | null {
  const parsed = asRecord(tryParseJson(input)) ?? {}
  const path = pickPath(parsed, summary, input)
  if (path === 'file' && !input?.trim()) return null

  // Cline `editor` tool uses old_text/new_text; others use *string / content.
  const content =
    (typeof parsed.content === 'string' && parsed.content) ||
    (typeof parsed.new_text === 'string' && parsed.new_text) ||
    (typeof parsed.new_string === 'string' && parsed.new_string) ||
    (typeof parsed.new_str === 'string' && parsed.new_str) ||
    (typeof parsed.proposed === 'string' && parsed.proposed) ||
    ''
  const oldContent =
    (typeof parsed.old_text === 'string' && parsed.old_text) ||
    (typeof parsed.old_string === 'string' && parsed.old_string) ||
    (typeof parsed.old_str === 'string' && parsed.old_str) ||
    (typeof parsed.original === 'string' && parsed.original) ||
    ''
  const applyPatchText =
    (typeof parsed.input === 'string' &&
    /(\*\*\*\s*(?:Begin Patch|Update File|Add File|Delete File))/i.test(parsed.input)
      ? parsed.input
      : '') ||
    (typeof input === 'string' &&
    !input.trim().startsWith('{') &&
    /\*\*\*\s*(?:Begin Patch|Update File)/i.test(input)
      ? input
      : '')
  const diffText =
    (typeof parsed.diff === 'string' && parsed.diff) ||
    (typeof parsed.patch === 'string' && parsed.patch) ||
    applyPatchText ||
    (typeof output === 'string' && /-------\s*SEARCH|\+\+\+ |--- |\*\*\*\s*Update File/.test(output)
      ? output
      : '') ||
    ''

  let lines: DiffLine[] = []
  let original = oldContent || undefined
  let proposed = content || undefined
  const lower = name.toLowerCase()
  const isCreate =
    (/create|new|write_to_file|write_file/.test(lower) || /\*\*\*\s*Add File:/i.test(diffText)) &&
    !oldContent
  const isFragmentEdit = Boolean(oldContent) && !isCreate

  if (diffText.includes('------- SEARCH') || diffText.includes('+++++++ REPLACE')) {
    lines = withSequentialLineNumbers(linesFromSearchReplace(diffText))
  } else if (
    diffText.includes('*** Update File:') ||
    diffText.includes('*** Add File:') ||
    diffText.includes('*** Delete File:') ||
    diffText.includes('*** Begin Patch')
  ) {
    lines = withSequentialLineNumbers(linesFromApplyPatch(diffText))
  } else if (
    diffText.includes('\n+') ||
    diffText.includes('\n-') ||
    diffText.startsWith('+') ||
    diffText.startsWith('-')
  ) {
    lines = linesFromUnified(diffText)
  } else if (oldContent || content) {
    if (oldContent && content) {
      lines = diffLinesFromTexts(oldContent, content, { fragment: isFragmentEdit })
    } else if (content) {
      lines = diffLinesFromTexts('', content)
      proposed = content
    } else if (oldContent) {
      lines = diffLinesFromTexts(oldContent, '', { fragment: isFragmentEdit })
      original = oldContent
    }
  } else if (typeof input === 'string' && input.trim() && !input.trim().startsWith('{')) {
    if (input.includes('\n+') || input.includes('\n-') || /^\+\S/m.test(input)) {
      lines = linesFromUnified(input)
    } else {
      for (const line of input.split('\n').slice(0, 80)) {
        lines.push({ type: 'context', text: line })
      }
    }
  }

  lines = filterDiffNoise(lines, path)
  if (lines.some((line) => line.lineNumber != null)) {
    lines = withSequentialLineNumbers(lines.map(({ lineNumber: _n, ...line }) => line))
  }

  if (lines.length === 0) {
    const label =
      path !== 'file'
        ? path
        : summary && summary !== 'done' && summary !== 'failed'
          ? summary
          : name
    lines = [{ type: 'context', text: label }]
  }

  const { additions, deletions } = countDiff(lines)
  const action: ParsedEditTool['action'] =
    /delete/.test(lower) || /\*\*\*\s*Delete File:/i.test(diffText)
      ? 'delete'
      : isCreate
        ? 'add'
        : 'update'

  return {
    kind: 'edit',
    path,
    action,
    lines: lines.slice(0, 200),
    additions,
    deletions,
    original,
    proposed,
  }
}

function xmlTag(text: string, tag: string): string {
  const match = text.match(new RegExp(`<${tag}>([\\s\\S]*?)(?:</${tag}>|$)`, 'i'))
  return match?.[1]?.trim() ?? ''
}

function skillFieldFromRaw(raw: string | undefined, key: string): string {
  if (!raw) return ''
  const match = raw.match(new RegExp(`"${key}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`))
  if (!match?.[1]) return ''
  try {
    return unescapeNewlines(JSON.parse(`"${match[1]}"`) as string)
  } catch {
    return unescapeNewlines(match[1])
  }
}

function firstSkillDescription(instructions: string): string {
  const withoutFences = instructions.replace(/```[\s\S]*?```/g, '').trim()
  const beforeHeading = withoutFences.split(/\n(?=#{1,6}\s)/)[0] ?? withoutFences
  return beforeHeading
    .replace(/\s+/g, ' ')
    .replace(/^description:\s*/i, '')
    .trim()
    .slice(0, 240)
}

function xmlFromSkillOutput(output?: string): string {
  if (!output?.trim()) return ''
  if (/<command-name>|<command-instructions>|<command-args>/i.test(output)) return output
  const parsed = tryParseJson(output)
  if (typeof parsed === 'string') return xmlFromSkillOutput(parsed)
  const record = asRecord(parsed)
  if (!record) return output
  for (const key of ['result', 'output', 'content', 'text']) {
    const value = record[key]
    if (typeof value === 'string' && /<command-(?:name|instructions|args)>/i.test(value)) {
      return value
    }
  }
  return output
}

export function parseSkillTool(input?: string, output?: string): ParsedSkillTool | null {
  const parsed = asRecord(tryParseJson(input)) ?? {}
  let name = typeof parsed.skill === 'string' ? parsed.skill.trim() : ''
  let args = typeof parsed.args === 'string' ? parsed.args.trim() : ''
  if (!name) name = skillFieldFromRaw(input, 'skill')
  if (!args) args = skillFieldFromRaw(input, 'args')

  const xml = xmlFromSkillOutput(output)
  const fromName = xmlTag(xml, 'command-name')
  const fromArgs = xmlTag(xml, 'command-args')
  const instructions = xmlTag(xml, 'command-instructions')
  if (!name && fromName) name = fromName
  if (!args && fromArgs) args = fromArgs
  const description = instructions ? firstSkillDescription(instructions) : ''

  if (!name && !args && !description) return null
  return { kind: 'skill', name, args, description }
}

function collectQuestionOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const options: string[] = []
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) {
      options.push(item.trim())
      continue
    }
    const record = asRecord(item)
    if (!record) continue
    for (const key of ['label', 'text', 'option', 'value', 'title']) {
      const label = record[key]
      if (typeof label === 'string' && label.trim()) {
        options.push(label.trim())
        break
      }
    }
  }
  return options
}

function parseQuestionAnswer(output?: string): string | undefined {
  if (!output?.trim()) return undefined
  const trimmed = output.trim()
  const asJson = tryParseJson(trimmed)
  if (typeof asJson === 'string' && asJson.trim()) return asJson.trim()
  const record = asRecord(asJson)
  if (record) {
    for (const key of ['answer', 'selected', 'selection', 'result', 'response', 'text']) {
      const value = record[key]
      if (typeof value === 'string' && value.trim()) return value.trim()
      if (Array.isArray(value)) {
        const joined = value
          .filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
          .join(', ')
        if (joined) return joined
      }
    }
  }
  return trimmed
}

export function parseAskQuestionTool(
  input?: string,
  output?: string
): ParsedAskQuestionTool | null {
  const parsed = asRecord(tryParseJson(input))
  if (!parsed) return null
  const question =
    (typeof parsed.question === 'string' && parsed.question.trim()) ||
    (typeof parsed.prompt === 'string' && parsed.prompt.trim()) ||
    ''
  const options = collectQuestionOptions(parsed.options ?? parsed.choices)
  const answer = parseQuestionAnswer(output)
  if (!question && options.length === 0 && !answer) return null
  return {
    kind: 'question',
    question,
    options,
    answer,
  }
}

export function classifyTool(
  name: string,
  input?: string,
  output?: string,
  summary?: string
): ToolKind {
  const byName = classifyToolName(name)
  if (byName !== 'generic') return byName
  const parsed = asRecord(tryParseJson(input))
  const out = asRecord(tryParseJson(output))
  if (
    out &&
    Array.isArray(out.files) &&
    (typeof out.ok === 'boolean' || typeof out.lspConnected === 'boolean')
  ) {
    return 'validate'
  }
  if (!parsed) return 'generic'
  if (
    (typeof parsed.question === 'string' && parsed.question.trim()) ||
    Array.isArray(parsed.options) ||
    Array.isArray(parsed.choices)
  ) {
    return 'question'
  }
  if (typeof parsed.skill === 'string' && parsed.skill.trim()) return 'skill'
  if (collectCommands(parsed).length > 0) return 'command'
  if (Array.isArray(parsed.files)) return 'read'
  if (pickPath(parsed, summary) !== 'file') {
    if (
      typeof parsed.start_line === 'number' ||
      typeof parsed.end_line === 'number' ||
      typeof parsed.startLine === 'number'
    ) {
      return 'read'
    }
    return 'edit'
  }
  if (output && /-------\s*SEARCH|\+\+\+ /.test(output)) return 'edit'
  return 'generic'
}
