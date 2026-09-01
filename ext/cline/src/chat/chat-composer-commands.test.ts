import { describe, expect, it } from 'bun:test'
import type { AiPackDescriptor } from '@4d/ide-extension-api'
import {
  expandSkillPrompt,
  findSlashTokenAtOffset,
  listContributedSkillsFromPacks,
  listSlashCommandSuggestions,
  parseModeFromSlashArgs,
  parseSkillFrontmatter,
  parseSlashInvocation,
  prepareOutgoingPrompt,
} from './chat-composer-commands'

describe('parseSlashInvocation', () => {
  it('parses skill name and args', () => {
    expect(parseSlashInvocation('/roles admin')).toEqual({
      name: 'roles',
      args: 'admin',
      rest: '',
    })
  })

  it('returns null for plain text', () => {
    expect(parseSlashInvocation('hello /roles')).toBeNull()
  })
})

describe('expandSkillPrompt', () => {
  const skills = [{ name: 'roles', description: 'Roles skill' }]

  it('expands known skills', () => {
    const invocation = parseSlashInvocation('/roles admin')
    expect(invocation).not.toBeNull()
    if (!invocation) return
    const expanded = expandSkillPrompt(invocation, skills)
    expect(expanded).toContain('Use the skills tool with skill "roles" and args "admin"')
  })
})

describe('prepareOutgoingPrompt', () => {
  it('leaves unknown slash commands unchanged', () => {
    const result = prepareOutgoingPrompt('/unknown args', [])
    expect(result.expanded).toBe(false)
    expect(result.prompt).toBe('/unknown args')
  })

  it('expands known skill invocations', () => {
    const result = prepareOutgoingPrompt('/roles', [{ name: 'roles', description: 'Roles' }])
    expect(result.expanded).toBe(true)
    expect(result.prompt).toContain('skills tool')
  })
})

describe('parseSkillFrontmatter', () => {
  it('reads name and description from YAML', () => {
    expect(
      parseSkillFrontmatter(`---\nname: roles\ndescription: Manage roles\n---\n# Body`)
    ).toEqual({ name: 'roles', description: 'Manage roles' })
  })
})

describe('listContributedSkillsFromPacks', () => {
  it('collects skills from embedded pack files', () => {
    const packs: AiPackDescriptor[] = [
      {
        id: 'test',
        extensionId: 'user.test',
        priority: 1,
        files: [
          {
            relativePath: 'skills/roles/SKILL.md',
            content: '---\nname: roles\ndescription: Roles pack\n---\n',
          },
        ],
      },
    ]
    expect(listContributedSkillsFromPacks(packs)).toEqual([
      {
        name: 'roles',
        description: 'Roles pack',
        relativePath: 'skills/roles/SKILL.md',
        content: '---\nname: roles\ndescription: Roles pack\n---\n',
        packKey: 'user.test::test',
      },
    ])
  })
})

describe('listSlashCommandSuggestions', () => {
  it('includes local commands and skills', () => {
    const suggestions = listSlashCommandSuggestions([{ name: 'roles', description: 'Roles' }], '')
    expect(suggestions.some((entry) => entry.kind === 'local' && entry.name === 'new')).toBe(true)
    expect(suggestions.some((entry) => entry.kind === 'local' && entry.name === 'clear')).toBe(true)
    expect(suggestions.some((entry) => entry.kind === 'local' && entry.name === 'compact')).toBe(
      true
    )
    expect(suggestions.some((entry) => entry.kind === 'skill' && entry.name === 'roles')).toBe(true)
  })
})

describe('findSlashTokenAtOffset', () => {
  it('detects skill tokens at the caret', () => {
    const skills = [
      {
        name: 'roles',
        description: 'Roles',
        relativePath: 'skills/roles/SKILL.md',
        content: '# roles',
        packKey: 'user.test::test',
      },
    ]
    const token = findSlashTokenAtOffset('/roles admin', 3, skills)
    expect(token?.kind).toBe('skill')
    expect(token?.name).toBe('roles')
  })

  it('detects local commands', () => {
    const token = findSlashTokenAtOffset('/mode plan', 2, [])
    expect(token?.kind).toBe('local')
    expect(token?.name).toBe('mode')
  })
})

describe('parseModeFromSlashArgs', () => {
  it('accepts valid modes', () => {
    expect(parseModeFromSlashArgs('plan')).toBe('plan')
    expect(parseModeFromSlashArgs('nope')).toBeNull()
  })
})
