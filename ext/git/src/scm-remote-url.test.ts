import { describe, expect, test } from 'bun:test'
import {
  listRemoteUrls,
  normalizeGitRemoteUrl,
  pickPreferredRemoteUrl,
  resolveScmCommitLink,
  resolveScmCommitLinks,
} from './scm-remote-url'

describe('normalizeGitRemoteUrl', () => {
  test('parses scp-style github', () => {
    expect(normalizeGitRemoteUrl('git@github.com:4D/dataexplorer.git')).toEqual({
      host: 'github.com',
      path: '4D/dataexplorer',
    })
  })

  test('parses https gitlab self-hosted', () => {
    expect(normalizeGitRemoteUrl('https://gitlab.example.com/group/sub/repo.git')).toEqual({
      host: 'gitlab.example.com',
      path: 'group/sub/repo',
    })
  })

  test('parses ssh:// bitbucket server scm path', () => {
    expect(normalizeGitRemoteUrl('ssh://git@bitbucket.corp.local/scm/prj/app.git')).toEqual({
      host: 'bitbucket.corp.local',
      path: 'scm/prj/app',
    })
  })
})

describe('resolveScmCommitLink', () => {
  const hash = 'abc1234deadbeef'

  test('github.com', () => {
    const link = resolveScmCommitLink('git@github.com:acme/app.git', hash)
    expect(link?.provider).toBe('github')
    expect(link?.url).toBe(`https://github.com/acme/app/commit/${hash}`)
  })

  test('gitlab.com and self-hosted', () => {
    expect(resolveScmCommitLink('https://gitlab.com/acme/app.git', hash)?.url).toBe(
      `https://gitlab.com/acme/app/-/commit/${hash}`
    )
    expect(resolveScmCommitLink('https://gitlab.example.com/g/p.git', hash)?.url).toBe(
      `https://gitlab.example.com/g/p/-/commit/${hash}`
    )
  })

  test('bitbucket.org', () => {
    expect(resolveScmCommitLink('https://bitbucket.org/acme/app.git', hash)?.url).toBe(
      `https://bitbucket.org/acme/app/commits/${hash}`
    )
  })

  test('bitbucket server scm', () => {
    const link = resolveScmCommitLink('https://bitbucket.corp/scm/prj/app.git', hash)
    expect(link?.provider).toBe('bitbucket-server')
    expect(link?.url).toBe(`https://bitbucket.corp/projects/PRJ/repos/app/commits/${hash}`)
  })

  test('azure devops', () => {
    expect(resolveScmCommitLink('https://dev.azure.com/org/project/_git/repo', hash)?.url).toBe(
      `https://dev.azure.com/org/project/_git/repo/commit/${hash}`
    )
  })

  test('gitea / codeberg', () => {
    expect(resolveScmCommitLink('https://codeberg.org/user/repo.git', hash)?.url).toBe(
      `https://codeberg.org/user/repo/commit/${hash}`
    )
  })

  test('sourcehut', () => {
    expect(resolveScmCommitLink('https://git.sr.ht/~user/repo', hash)?.url).toBe(
      `https://git.sr.ht/~user/repo/commit/${hash}`
    )
  })

  test('unknown host defaults to github-compatible commit path', () => {
    const link = resolveScmCommitLink('https://git.mycompany.io/team/app.git', hash)
    expect(link?.provider).toBe('github')
    expect(link?.url).toBe(`https://git.mycompany.io/team/app/commit/${hash}`)
  })

  test('nested path on unknown host is treated as GitLab', () => {
    const link = resolveScmCommitLink(
      'https://git.example.com/4d/web-studio/misc/dataexplorer.git',
      hash
    )
    expect(link?.provider).toBe('gitlab')
    expect(link?.url).toBe(
      `https://git.example.com/4d/web-studio/misc/dataexplorer/-/commit/${hash}`
    )
  })

  test('remote name glab forces GitLab even with short path', () => {
    const link = resolveScmCommitLink('https://git.corp.local/acme/app.git', hash, 'glab')
    expect(link?.provider).toBe('gitlab')
    expect(link?.providerLabel).toBe('GitLab')
    expect(link?.url).toBe(`https://git.corp.local/acme/app/-/commit/${hash}`)
  })
})

describe('listRemoteUrls / pickPreferredRemoteUrl', () => {
  const multi = [
    'upstream\thttps://github.com/up/repo.git (fetch)',
    'upstream\thttps://github.com/up/repo.git (push)',
    'origin\tgit@github.com:me/repo.git (fetch)',
    'origin\tgit@github.com:me/repo.git (push)',
    'fork\tgit@github.com:other/repo.git (fetch)',
    'fork\tgit@github.com:other/repo.git (push)',
  ].join('\n')

  test('lists unique remotes with origin first', () => {
    expect(listRemoteUrls(multi).map((r) => r.name)).toEqual(['origin', 'fork', 'upstream'])
  })

  test('prefers origin', () => {
    expect(pickPreferredRemoteUrl(multi)).toBe('git@github.com:me/repo.git')
  })
})

describe('resolveScmCommitLinks', () => {
  const hash = 'abc1234deadbeef'

  test('returns a link per distinct remote URL', () => {
    const out = [
      'upstream\thttps://github.com/up/repo.git (fetch)',
      'upstream\thttps://github.com/up/repo.git (push)',
      'origin\tgit@github.com:me/repo.git (fetch)',
      'origin\tgit@github.com:me/repo.git (push)',
    ].join('\n')
    const links = resolveScmCommitLinks(out, hash)
    expect(links).toHaveLength(2)
    expect(links[0]).toMatchObject({
      remoteName: 'origin',
      repoLabel: 'me/repo',
      url: `https://github.com/me/repo/commit/${hash}`,
    })
    expect(links[1]).toMatchObject({
      remoteName: 'upstream',
      repoLabel: 'up/repo',
      url: `https://github.com/up/repo/commit/${hash}`,
    })
  })

  test('dedupes remotes that resolve to the same web URL', () => {
    const out = [
      'origin\tgit@github.com:acme/app.git (fetch)',
      'origin\tgit@github.com:acme/app.git (push)',
      'mirror\thttps://github.com/acme/app.git (fetch)',
      'mirror\thttps://github.com/acme/app.git (push)',
    ].join('\n')
    const links = resolveScmCommitLinks(out, hash)
    expect(links).toHaveLength(1)
    expect(links[0]?.remoteName).toBe('origin')
  })
})
