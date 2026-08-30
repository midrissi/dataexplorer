import type {
  GitBranchInfo,
  GitChange,
  GitCommitEntry,
  GitCommitFile,
  GitFileStatus,
  GitStashEntry,
} from './git-types'

function letterStatus(code: string | null | undefined): GitFileStatus {
  switch (code) {
    case 'M':
      return 'modified'
    case 'A':
      return 'added'
    case 'D':
      return 'deleted'
    case 'R':
      return 'renamed'
    case 'C':
      return 'copied'
    case 'T':
      return 'typechange'
    case 'U':
      return 'unmerged'
    case '?':
      return 'untracked'
    case '!':
      return 'ignored'
    default:
      return 'unknown'
  }
}

function splitFields(line: string, count: number): { fields: string[]; rest: string } {
  const fields: string[] = []
  let remaining = line
  for (let i = 0; i < count; i++) {
    const sp = remaining.indexOf(' ')
    if (sp < 0) {
      fields.push(remaining)
      remaining = ''
      break
    }
    fields.push(remaining.slice(0, sp))
    remaining = remaining.slice(sp + 1)
  }
  return { fields, rest: remaining }
}

/**
 * Parse `git status --porcelain=v2 -b` output.
 * Returns raw change rows (a path may appear twice if staged + worktree dirty).
 */
export function parsePorcelainV2(output: string): {
  headOid: string | null
  branch: string | null
  upstream: string | null
  ahead: number
  behind: number
  detached: boolean
  changes: GitChange[]
} {
  let headOid: string | null = null
  let branch: string | null = null
  let upstream: string | null = null
  let ahead = 0
  let behind = 0
  let detached = false
  const changes: GitChange[] = []

  for (const raw of output.split('\n')) {
    const line = raw.replace(/\r$/, '')
    if (!line) continue

    if (line.startsWith('# branch.oid ')) {
      const oid = line.slice('# branch.oid '.length).trim()
      headOid = !oid || oid === '(initial)' ? null : oid
      continue
    }
    if (line.startsWith('# branch.head ')) {
      const head = line.slice('# branch.head '.length).trim()
      if (head === '(detached)') {
        detached = true
        branch = null
      } else {
        branch = head
      }
      continue
    }
    if (line.startsWith('# branch.upstream ')) {
      upstream = line.slice('# branch.upstream '.length).trim()
      continue
    }
    if (line.startsWith('# branch.ab ')) {
      const match = /# branch\.ab \+(\d+) -(\d+)/.exec(line)
      if (match) {
        ahead = Number(match[1])
        behind = Number(match[2])
      }
      continue
    }
    if (line.startsWith('#')) continue

    if (line.startsWith('? ')) {
      const path = line.slice(2).replace(/\\/g, '/').replace(/\/+$/, '')
      changes.push({
        path,
        status: 'untracked',
        index: null,
        worktree: '?',
        staged: false,
        untracked: true,
        conflict: false,
      })
      continue
    }
    if (line.startsWith('! ')) continue

    if (line.startsWith('u ')) {
      const { fields, rest } = splitFields(line.slice(2), 9)
      const xy = fields[0] ?? 'UU'
      changes.push({
        path: rest || fields.at(-1) || '',
        status: 'unmerged',
        index: xy[0] ?? 'U',
        worktree: xy[1] ?? 'U',
        staged: false,
        untracked: false,
        conflict: true,
      })
      continue
    }

    if (line.startsWith('1 ')) {
      // 1 <XY> <sub> <mH> <mI> <mW> <hH> <hI> <path>
      const { fields, rest } = splitFields(line.slice(2), 7)
      const xy = fields[0] ?? '..'
      const index = xy[0] === '.' ? null : (xy[0] ?? null)
      const worktree = xy[1] === '.' ? null : (xy[1] ?? null)
      const path = rest
      pushXyChanges(changes, path, undefined, index, worktree)
      continue
    }

    if (line.startsWith('2 ')) {
      // 2 <XY> <sub> <mH> <mI> <mW> <hH> <hI> <X><score> <path>\t<origPath>
      const { fields, rest } = splitFields(line.slice(2), 8)
      const xy = fields[0] ?? '..'
      const index = xy[0] === '.' ? null : (xy[0] ?? null)
      const worktree = xy[1] === '.' ? null : (xy[1] ?? null)
      const [path, origPath] = rest.split('\t')
      pushXyChanges(changes, path ?? '', origPath, index, worktree)
    }
  }

  return { headOid, branch, upstream, ahead, behind, detached, changes }
}

function pushXyChanges(
  changes: GitChange[],
  path: string,
  origPath: string | undefined,
  index: string | null,
  worktree: string | null
) {
  if (index) {
    changes.push({
      path,
      origPath,
      status: letterStatus(index),
      index,
      worktree: null,
      staged: true,
      untracked: false,
      conflict: false,
    })
  }
  if (worktree) {
    changes.push({
      path,
      origPath,
      status: letterStatus(worktree),
      index,
      worktree,
      staged: false,
      untracked: false,
      conflict: false,
    })
  }
}

export function categorizeChanges(changes: GitChange[]): {
  staged: GitChange[]
  working: GitChange[]
  untracked: GitChange[]
  conflicts: GitChange[]
} {
  const staged: GitChange[] = []
  const working: GitChange[] = []
  const untracked: GitChange[] = []
  const conflicts: GitChange[] = []

  for (const change of changes) {
    if (change.conflict) conflicts.push(change)
    else if (change.untracked) untracked.push(change)
    else if (change.staged) staged.push(change)
    else working.push(change)
  }
  return { staged, working, untracked, conflicts }
}

export function parseBranchList(output: string): GitBranchInfo[] {
  const branches: GitBranchInfo[] = []
  for (const raw of output.split('\n')) {
    const line = raw.trimEnd()
    if (!line) continue
    const current = line.startsWith('*')
    const body = line.replace(/^\*\s+/, '').replace(/^\s+/, '')
    if (body.includes('->')) continue
    const remote = body.startsWith('remotes/')
    const nameToken = body.split(/\s+/)[0] ?? body
    const name = remote ? nameToken.replace(/^remotes\//, '') : nameToken
    const upstreamMatch = /\[([^\]]+)\]/.exec(body)
    let upstream: string | undefined
    let ahead: number | undefined
    let behind: number | undefined
    if (upstreamMatch) {
      const meta = upstreamMatch[1]
      upstream = meta.split(':')[0]?.trim()
      const ab = meta.match(/ahead (\d+)/)
      const be = meta.match(/behind (\d+)/)
      if (ab) ahead = Number(ab[1])
      if (be) behind = Number(be[1])
    }
    branches.push({ name, current, remote, upstream, ahead, behind })
  }
  return branches
}

export function parseCommitLog(output: string): GitCommitEntry[] {
  if (!output.trim()) return []
  // Commits are separated by RS (\x1e). Bodies (%b) may contain newlines, so
  // never split the log on \n alone.
  const records = output.includes('\x1e')
    ? output.split('\x1e')
    : output.split('\n').filter(Boolean)

  const commits: GitCommitEntry[] = []
  for (const raw of records) {
    const record = raw.replace(/^\n+/, '').replace(/\n+$/, '')
    if (!record) continue
    const [hash, parents, author, email, date, subject, ...bodyParts] = record.split('\x1f')
    if (!hash || !/^[0-9a-f]{7,40}$/i.test(hash)) continue
    commits.push({
      hash,
      shortHash: hash.slice(0, 7),
      parents: (parents ?? '').split(' ').filter(Boolean),
      author: author ?? '',
      email: email ?? '',
      date: date ?? '',
      subject: subject ?? '',
      body: bodyParts.join('\x1f').replace(/\n+$/, ''),
    })
  }
  return commits
}

/** Parse `git show --shortstat` / `git diff-tree --shortstat` summary line. */
export function parseShortstat(output: string): {
  filesChanged: number
  insertions: number
  deletions: number
} | null {
  const line =
    output
      .split('\n')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .at(-1) ?? ''
  const filesMatch = /(\d+)\s+files?\s+changed/.exec(line)
  if (!filesMatch) return null
  const insertions = /(\d+)\s+insertions?\(\+\)/.exec(line)
  const deletions = /(\d+)\s+deletions?\(-\)/.exec(line)
  return {
    filesChanged: Number(filesMatch[1]),
    insertions: insertions ? Number(insertions[1]) : 0,
    deletions: deletions ? Number(deletions[1]) : 0,
  }
}

/** Parse `git diff-tree --name-status -r` lines into commit file rows. */
export function parseCommitNameStatus(output: string): GitCommitFile[] {
  const files: GitCommitFile[] = []
  for (const raw of output.split('\n')) {
    const line = raw.replace(/\r$/, '')
    if (!line) continue
    const tab = line.indexOf('\t')
    if (tab < 0) continue
    const code = line.slice(0, tab)
    const rest = line.slice(tab + 1)
    const letter = code[0] ?? '?'
    if (letter === 'R' || letter === 'C') {
      const [origPath, path] = rest.split('\t')
      files.push({
        path: path ?? origPath ?? rest,
        origPath,
        status: letterStatus(letter),
        statusLetter: letter,
      })
      continue
    }
    files.push({
      path: rest,
      status: letterStatus(letter),
      statusLetter: letter === '?' ? 'M' : letter,
    })
  }
  return files
}

export function parseStashList(output: string): GitStashEntry[] {
  const entries: GitStashEntry[] = []
  for (const line of output.split('\n')) {
    if (!line.trim()) continue
    const match = /^stash@\{(\d+)\}: (.+)$/.exec(line)
    if (!match) continue
    entries.push({
      index: Number(match[1]),
      message: match[2],
      hash: `stash@{${match[1]}}`,
    })
  }
  return entries
}

export function languageFromPath(path: string): string {
  const ext = path.includes('.') ? path.slice(path.lastIndexOf('.') + 1).toLowerCase() : ''
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    json: 'json',
    md: 'markdown',
    css: 'css',
    html: 'html',
    rs: 'rust',
    py: 'python',
    '4dm': '4d',
    '4dnotes': 'json',
    xml: 'xml',
    yaml: 'yaml',
    yml: 'yaml',
  }
  return map[ext] ?? 'plaintext'
}
