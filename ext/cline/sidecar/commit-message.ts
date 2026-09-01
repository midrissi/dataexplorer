/** Conventional Commits helpers for the Cline sidecar. */

export type StagedPath = { path: string; status: string }

const MAX_DIFF_CHARS = 24_000

const COMMIT_TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
] as const

type CommitType = (typeof COMMIT_TYPES)[number]

const CONVENTIONAL_SUBJECT_RE =
  /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([^)]+\))?(!)?:\s+.+/

export function looksLikeApiErrorText(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return true
  if (/^Unsupported value:/i.test(trimmed)) return true
  if (/^Error:/i.test(trimmed)) return true
  if (/\bis not supported with the\b/i.test(trimmed)) return true
  return false
}

function basename(path: string): string {
  const parts = path.replace(/\\/g, '/').split('/').filter(Boolean)
  return parts[parts.length - 1] ?? path
}

function dirnameScope(path: string): string | null {
  const parts = path.replace(/\\/g, '/').split('/').filter(Boolean)
  if (parts.length >= 2) return parts[parts.length - 2] ?? null
  return null
}

function isAddedStatus(status: string): boolean {
  return /^(A|added|\?\?|untracked)$/i.test(status.trim())
}

function detectInitialProjectSetup(staged: StagedPath[]): boolean {
  if (staged.length < 4) return false
  const allAdded = staged.every((item) => isAddedStatus(item.status))
  if (!allAdded) return false
  const names = staged.map((item) => basename(item.path).toLowerCase())
  const hasProject = names.some(
    (name) =>
      name.endsWith('.4dproject') ||
      name === 'package.json' ||
      name === 'qodlyapp.json' ||
      name.endsWith('.xcodeproj') ||
      name === 'cargo.toml' ||
      name === 'go.mod'
  )
  const hasScaffold = names.some((name) =>
    [
      '.gitignore',
      'readme.md',
      'catalog.4dcatalog',
      'settings.4dsettings',
      'roles.json',
      'menus.json',
      'index.html',
    ].includes(name)
  )
  return hasProject || (hasScaffold && staged.length >= 8)
}

function inferScope(staged: StagedPath[]): string | undefined {
  if (staged.length === 0) return undefined
  if (staged.length === 1) {
    return dirnameScope(staged[0]?.path) ?? undefined
  }
  const roots = new Set(
    staged.map((item) => {
      const parts = item.path.replace(/\\/g, '/').split('/').filter(Boolean)
      return parts[0] ?? 'project'
    })
  )
  if (roots.size === 1) {
    const root = [...roots][0]
    if (root == null) return 'project'
    if (root === 'Project' || root === 'WebFolder') return 'project'
    return root.toLowerCase().replace(/[^a-z0-9_-]/gi, '') || undefined
  }
  if ([...roots].some((root) => root === 'ext' || root.startsWith('ext'))) return 'ext'
  return 'project'
}

function inferType(staged: StagedPath[], diff: string): CommitType {
  if (detectInitialProjectSetup(staged)) return 'chore'
  const paths = staged.map((item) => item.path.toLowerCase()).join('\n')
  if (/\bBREAKING CHANGE\b|^\s*\w+(\([^)]*\))?!:/m.test(diff)) return 'feat'
  if (/\bfix\b|\bbug\b|\bhotfix\b/i.test(diff) && !/fixture/i.test(diff)) return 'fix'
  if (
    /(^|\/)(test|tests|__tests__|spec)(\/|$)/i.test(paths) ||
    /\.(test|spec)\.[a-z]+$/i.test(paths)
  ) {
    return 'test'
  }
  if (
    /\.(md|mdx|txt)$/i.test(paths) &&
    staged.every((item) => /\.(md|mdx|txt)$/i.test(item.path))
  ) {
    return 'docs'
  }
  if (/refactor/i.test(diff)) return 'refactor'
  if (/perf|performance|optimiz/i.test(diff)) return 'perf'
  if (/package\.json|bun\.lock|pnpm-lock|yarn\.lock|Cargo\.toml|go\.mod/i.test(paths)) {
    return 'build'
  }
  if (/\.github\/workflows|\.gitlab-ci|Jenkinsfile/i.test(paths)) return 'ci'
  const allDeleted = staged.every((item) => /^(D|deleted)$/i.test(item.status))
  if (allDeleted) return 'chore'
  const mostlyAdded =
    staged.filter((item) => isAddedStatus(item.status)).length >= staged.length * 0.7
  if (mostlyAdded) return 'feat'
  return 'feat'
}

function projectNameHint(staged: StagedPath[]): string | null {
  for (const item of staged) {
    const name = basename(item.path)
    const match = name.match(/^(.+)\.4DProject$/i)
    if (match?.[1]) return match[1]
  }
  for (const item of staged) {
    if (basename(item.path).toLowerCase() === 'qodlyapp.json') {
      const parent = dirnameScope(item.path)
      if (parent && parent !== 'Sources') return parent
    }
  }
  return null
}

function summarizePaths(staged: StagedPath[]): string {
  if (staged.length === 0) return 'project files'
  if (staged.length === 1) return basename(staged[0]?.path)
  const dirs = new Set(
    staged.map((item) => {
      const parts = item.path.replace(/\\/g, '/').split('/').filter(Boolean)
      return parts.length > 1 ? parts.slice(0, -1).join('/') : '.'
    })
  )
  if (dirs.size === 1) {
    const dir = [...dirs][0]
    if (dir == null) return `${staged.length} files`
    return dir === '.' ? `${staged.length} files` : `${basename(dir)} (${staged.length} files)`
  }
  return `${staged.length} files`
}

/** Offline fallback when the LLM is unavailable. */
export function conventionalCommitFromDiff(
  staged: StagedPath[],
  diff: string,
  _current: string
): string {
  const type = inferType(staged, diff)
  const scope = inferScope(staged)
  const breaking = /\bBREAKING CHANGE\b/i.test(diff)
  const project = projectNameHint(staged)

  let subject: string
  if (detectInitialProjectSetup(staged)) {
    subject = project ? `initial ${project} project setup` : 'initial project setup'
  } else if (staged.every((item) => isAddedStatus(item.status))) {
    subject = `add ${summarizePaths(staged)}`
  } else if (staged.every((item) => /^(D|deleted)$/i.test(item.status))) {
    subject = `remove ${summarizePaths(staged)}`
  } else {
    subject = `update ${summarizePaths(staged)}`
  }

  const scopePart = scope ? `(${scope})` : ''
  const bang = breaking ? '!' : ''
  const title = `${type}${scopePart}${bang}: ${subject}`

  const bodyLines: string[] = []
  if (detectInitialProjectSetup(staged)) {
    bodyLines.push(
      'Add the initial project scaffold (settings, catalog, shared assets, and web entrypoints).'
    )
  } else if (staged.length > 1 && staged.length <= 12) {
    bodyLines.push('Touched:')
    for (const item of staged.slice(0, 12)) {
      bodyLines.push(`- ${item.path} (${item.status})`)
    }
  }
  if (breaking) {
    bodyLines.push('', 'BREAKING CHANGE: review callers before merging.')
  }

  return bodyLines.length > 0 ? `${title}\n\n${bodyLines.join('\n')}` : title
}

export function buildCommitMessagePrompt(staged: StagedPath[], diff: string): string {
  const fileList = staged.map((item) => `- ${item.status}\t${item.path}`).join('\n')
  const clippedDiff = diff.slice(0, MAX_DIFF_CHARS)
  const initial = detectInitialProjectSetup(staged)

  return [
    'Analyze the staged git changes and write a Conventional Commits message.',
    '',
    'Requirements:',
    '- Subject line: `<type>(optional-scope)!: <imperative summary>` (max ~72 chars).',
    '- Types: feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert.',
    '- Use `!` and/or a `BREAKING CHANGE:` footer only for breaking changes.',
    '- Add a blank line, then a short body (2–6 bullets or short paragraphs) explaining what changed and why.',
    '- Be specific: name the feature/area (e.g. EmpComp, Qodly app, roles). Do NOT write vague lines like "update N files".',
    '- Infer intent: initial project setup, new feature, bug fix, refactor, docs, chore, etc.',
    initial
      ? '- These paths look like an initial project scaffold — prefer `chore`/`feat` with subject about initial setup.'
      : '- If this is clearly an initial scaffold, say so in the subject/body.',
    '- Reply with ONLY the commit message (subject + optional body). No markdown fences, no preface.',
    '',
    '### Staged files',
    fileList || '(none)',
    '',
    '### Staged diff',
    clippedDiff || '(empty diff)',
  ].join('\n')
}

/** Keep a full Conventional Commits message (subject + body), not only the first line. */
export function sanitizeCommitMessage(raw: string): string {
  let text = raw.trim()
  if (!text || looksLikeApiErrorText(text)) return ''

  text = text
    .replace(/^```(?:\w+)?\n?/i, '')
    .replace(/\n?```$/i, '')
    .replace(/^(Here(?:'s| is)|Commit message:)\s*/i, '')
    .trim()

  const lines = text.split(/\r?\n/)
  const subjectIndex = lines.findIndex((line) => CONVENTIONAL_SUBJECT_RE.test(line.trim()))
  if (subjectIndex < 0) {
    // Accept a plain imperative subject if the model omitted the type prefix.
    const first = lines[0]?.trim() ?? ''
    if (!first || looksLikeApiErrorText(first)) return ''
    if (/^update \d+ files$/i.test(first)) return ''
    return text
  }

  const kept = lines.slice(subjectIndex).join('\n').trim()
  if (/^[\w]+(\([^)]*\))?!?:\s*update \d+ files$/i.test(kept.split('\n')[0] ?? '')) {
    return ''
  }
  return kept
}

export const COMMIT_MESSAGE_SYSTEM_PROMPT = [
  'You are an expert at writing Conventional Commits messages for a 4D / Qodly / TypeScript monorepo.',
  'Read the staged file list and diff carefully.',
  'Produce a precise subject and a useful body; never invent unrelated work.',
  'Output only the commit message.',
].join(' ')
