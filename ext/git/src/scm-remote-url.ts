/**
 * Map a git remote URL + commit hash to a web commit page for known SCM hosts
 * (cloud and self-hosted).
 */

export type ScmProviderId =
  | 'github'
  | 'gitlab'
  | 'bitbucket'
  | 'bitbucket-server'
  | 'azure-devops'
  | 'gitea'
  | 'sourcehut'
  | 'git'

export interface ScmCommitLink {
  provider: ScmProviderId
  /** Human label, e.g. "GitHub". */
  providerLabel: string
  /** e.g. "owner/repo". */
  repoLabel: string
  url: string
  /** Git remote name when known (`origin`, `upstream`, …). */
  remoteName?: string
}

export interface GitRemoteUrl {
  name: string
  url: string
}

/** Normalize `git@host:path`, `ssh://`, `https://`, `git://` remotes to https origin + path. */
export function normalizeGitRemoteUrl(raw: string): { host: string; path: string } | null {
  let url = raw.trim()
  if (!url) return null

  // git@host:owner/repo.git
  const scp = /^git@([^:]+):(.+)$/.exec(url)
  if (scp) {
    return {
      host: scp[1].toLowerCase(),
      path: stripGitSuffix(scp[2]),
    }
  }

  // ssh://git@host/owner/repo.git  |  git://host/…  |  https://…
  url = url.replace(/^git\+/, '')
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
    url = `https://${url}`
  }

  try {
    const parsed = new URL(url)
    const host = parsed.hostname.toLowerCase()
    const path = stripGitSuffix(parsed.pathname.replace(/^\/+/, ''))
    // Azure DevOps HTTPS often embeds org in path: /org/project/_git/repo
    if (!path) return null
    return { host, path }
  } catch {
    return null
  }
}

function stripGitSuffix(path: string): string {
  return path.replace(/\.git$/i, '').replace(/\/+$/, '')
}

function detectProvider(host: string, path: string, remoteName?: string): ScmProviderId {
  // Known cloud / branded hosts win over remote-name hints.
  if (host === 'github.com' || host.endsWith('.github.com')) return 'github'
  if (host === 'gitlab.com' || host.startsWith('gitlab.') || host.includes('gitlab')) {
    return 'gitlab'
  }
  if (host === 'bitbucket.org') return 'bitbucket'
  if (host.includes('bitbucket') || path.startsWith('scm/')) return 'bitbucket-server'
  if (host === 'dev.azure.com' || host.endsWith('.visualstudio.com') || host.includes('azure')) {
    return 'azure-devops'
  }
  if (host === 'git.sr.ht' || host.endsWith('.sr.ht')) return 'sourcehut'
  if (
    host === 'codeberg.org' ||
    host.includes('gitea') ||
    host.includes('forgejo') ||
    host.includes('gogs')
  ) {
    return 'gitea'
  }

  const hint = remoteNameHint(remoteName)
  if (hint) return hint

  // GitLab nested groups are group/sub/…/project (≥3 segments). GitHub is owner/repo.
  const segments = path.split('/').filter(Boolean)
  if (segments.length >= 3 && !path.includes('/_git/')) return 'gitlab'

  // Self-hosted GitHub Enterprise / unknown default
  return 'github'
}

/** Infer provider from common remote names (`glab`, `gitlab`, `gh`, …). */
function remoteNameHint(remoteName: string | undefined): ScmProviderId | null {
  if (!remoteName) return null
  const name = remoteName.toLowerCase()
  if (name === 'glab' || name.startsWith('gitlab') || name.includes('gitlab')) return 'gitlab'
  if (name === 'gh' || name.startsWith('github') || name.includes('github')) return 'github'
  if (name === 'bb' || name.startsWith('bitbucket') || name.includes('bitbucket')) {
    return name.includes('server') ? 'bitbucket-server' : 'bitbucket'
  }
  if (name.includes('azure') || name === 'ado' || name === 'azdo') return 'azure-devops'
  if (name.includes('gitea') || name.includes('forgejo') || name.includes('codeberg'))
    return 'gitea'
  if (name.includes('sr.ht') || name.includes('sourcehut') || name === 'srht') return 'sourcehut'
  return null
}

function providerLabel(id: ScmProviderId): string {
  switch (id) {
    case 'github':
      return 'GitHub'
    case 'gitlab':
      return 'GitLab'
    case 'bitbucket':
    case 'bitbucket-server':
      return 'Bitbucket'
    case 'azure-devops':
      return 'Azure DevOps'
    case 'gitea':
      return 'Gitea'
    case 'sourcehut':
      return 'SourceHut'
    default:
      return 'Git'
  }
}

function buildCommitUrl(
  provider: ScmProviderId,
  host: string,
  path: string,
  hash: string
): string | null {
  const base = `https://${host}`
  switch (provider) {
    case 'github':
    case 'gitea':
      return `${base}/${path}/commit/${hash}`
    case 'gitlab':
      return `${base}/${path}/-/commit/${hash}`
    case 'bitbucket':
      return `${base}/${path}/commits/${hash}`
    case 'bitbucket-server': {
      // https://host/scm/project/repo.git → /projects/PROJECT/repos/repo/commits/HASH
      const scm = /^scm\/([^/]+)\/([^/]+)$/i.exec(path)
      if (scm) {
        return `${base}/projects/${scm[1].toUpperCase()}/repos/${scm[2]}/commits/${hash}`
      }
      const parts = path.split('/')
      if (parts.length >= 2) {
        const project = parts[parts.length - 2]
        const repo = parts[parts.length - 1]
        return `${base}/projects/${project.toUpperCase()}/repos/${repo}/commits/${hash}`
      }
      return `${base}/${path}/commits/${hash}`
    }
    case 'azure-devops': {
      // dev.azure.com/org/project/_git/repo
      // org.visualstudio.com/project/_git/repo
      if (path.includes('/_git/')) {
        return `${base}/${path}/commit/${hash}`
      }
      const parts = path.split('/').filter(Boolean)
      if (host.endsWith('.visualstudio.com') && parts.length >= 2) {
        return `${base}/${parts[0]}/_git/${parts[1]}/commit/${hash}`
      }
      if (parts.length >= 3) {
        return `${base}/${parts[0]}/${parts[1]}/_git/${parts[2]}/commit/${hash}`
      }
      return null
    }
    case 'sourcehut': {
      // git.sr.ht/~user/repo
      return `${base}/${path}/commit/${hash}`
    }
    default:
      return `${base}/${path}/commit/${hash}`
  }
}

function repoLabelFor(provider: ScmProviderId, path: string): string {
  if (provider === 'bitbucket-server') {
    const scm = /^scm\/([^/]+)\/([^/]+)$/i.exec(path)
    if (scm) return `${scm[1]}/${scm[2]}`
  }
  if (provider === 'azure-devops' && path.includes('/_git/')) {
    return path.replace('/_git/', '/')
  }
  return path
}

/**
 * Build a browser URL for viewing `hash` on the hosting provider inferred from `remoteUrl`.
 */
export function resolveScmCommitLink(
  remoteUrl: string,
  hash: string,
  remoteName?: string
): ScmCommitLink | null {
  const normalized = normalizeGitRemoteUrl(remoteUrl)
  if (!normalized || !hash) return null
  const provider = detectProvider(normalized.host, normalized.path, remoteName)
  const url = buildCommitUrl(provider, normalized.host, normalized.path, hash)
  if (!url) return null
  return {
    provider,
    providerLabel: providerLabel(provider),
    repoLabel: repoLabelFor(provider, normalized.path),
    url,
    ...(remoteName ? { remoteName } : {}),
  }
}

/** Parse unique remotes from `git remote -v` (one entry per name; prefers fetch URL). */
export function listRemoteUrls(remoteVOutput: string): GitRemoteUrl[] {
  const byName = new Map<string, GitRemoteUrl>()
  for (const raw of remoteVOutput.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const match = /^(\S+)\s+(\S+)\s+\((fetch|push)\)$/.exec(line)
    if (!match) continue
    const name = match[1]
    const url = match[2]
    const kind = match[3]
    const existing = byName.get(name)
    if (!existing) {
      byName.set(name, { name, url })
      continue
    }
    // Prefer fetch URL when both are listed
    if (kind === 'fetch') byName.set(name, { name, url })
  }

  return [...byName.values()].sort((a, b) => {
    if (a.name === 'origin') return -1
    if (b.name === 'origin') return 1
    return a.name.localeCompare(b.name)
  })
}

/** Prefer `origin`, else first remote URL from `git remote -v` output. */
export function pickPreferredRemoteUrl(remoteVOutput: string): string | null {
  return listRemoteUrls(remoteVOutput)[0]?.url ?? null
}

/**
 * Resolve commit web links for every remote. Dedupes by final browser URL
 * (keeps the first remote name when several remotes share a host/path).
 */
export function resolveScmCommitLinks(remoteVOutput: string, hash: string): ScmCommitLink[] {
  const links: ScmCommitLink[] = []
  const seenUrls = new Set<string>()
  for (const remote of listRemoteUrls(remoteVOutput)) {
    const link = resolveScmCommitLink(remote.url, hash, remote.name)
    if (!link || seenUrls.has(link.url)) continue
    seenUrls.add(link.url)
    links.push(link)
  }
  return links
}
