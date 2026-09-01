import type { AiPackDescriptor } from '@4d/ide-extension-api'
import type { AgentMode } from '../protocol'
import { SLASH_TOKEN_RE } from './chat-types'

export type SlashCommandKind = 'local' | 'skill'

export type SlashCommandSuggestion = {
  kind: SlashCommandKind
  name: string
  description: string
}

export type ContributedSkill = {
  name: string
  description: string
  relativePath: string
  content: string
  packKey: string
}

export type LocalSlashCommand = 'new' | 'clear' | 'compact' | 'mode' | 'settings'

export type SlashInvocation = {
  name: string
  args: string
  rest: string
}

const LOCAL_COMMANDS: ReadonlyArray<{
  name: LocalSlashCommand
  description: string
}> = [
  { name: 'new', description: 'Start a new chat session' },
  { name: 'clear', description: 'Clear the conversation' },
  { name: 'compact', description: 'Compact older turns into a short summary' },
  { name: 'mode', description: 'Switch agent mode (act, plan, yolo, zen)' },
  { name: 'settings', description: 'Open Cline settings' },
]

const SKILL_PATH_RE = /^skills\/(.+)\/SKILL\.md$/i

export function parseSkillFrontmatter(content: string): { name?: string; description?: string } {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match?.[1]) return {}
  const block = match[1]
  const name = block.match(/^name:\s*(.+)$/m)?.[1]?.trim()
  const description = block.match(/^description:\s*(.+)$/m)?.[1]?.trim()
  return { name, description }
}

function skillFromRelativePath(
  relativePath: string,
  content: string
): Pick<ContributedSkill, 'name' | 'description'> | null {
  const pathMatch = relativePath.replace(/\\/g, '/').match(SKILL_PATH_RE)
  if (!pathMatch?.[1]) return null
  const dirName = pathMatch[1].split('/').pop() ?? pathMatch[1]
  const frontmatter = parseSkillFrontmatter(content)
  const name = frontmatter.name?.trim() || dirName
  if (!name) return null
  return {
    name,
    description: frontmatter.description?.trim() || name,
  }
}

function skillFromPackFile(
  pack: AiPackDescriptor,
  relativePath: string,
  content: string
): ContributedSkill | null {
  const skill = skillFromRelativePath(relativePath, content)
  if (!skill) return null
  return {
    ...skill,
    relativePath: relativePath.replace(/\\/g, '/'),
    content,
    packKey: `${pack.extensionId}::${pack.id}`,
  }
}

/** Scan embedded pack files for skills/STAR/SKILL.md paths. */
export function listContributedSkillsFromPacks(packs: AiPackDescriptor[]): ContributedSkill[] {
  const byName = new Map<string, ContributedSkill>()
  for (const pack of packs) {
    for (const file of pack.files ?? []) {
      const skill = skillFromPackFile(pack, file.relativePath, file.content)
      if (!skill) continue
      if (!byName.has(skill.name)) byName.set(skill.name, skill)
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function findContributedSkill(
  packs: AiPackDescriptor[],
  name: string
): ContributedSkill | null {
  return listContributedSkillsFromPacks(packs).find((skill) => skill.name === name) ?? null
}

export function skillNameSet(skills: ContributedSkill[]): Set<string> {
  return new Set(skills.map((skill) => skill.name))
}

export type SlashTokenKind = 'local' | 'skill' | 'unknown'

export function findSlashTokenAtOffset(
  text: string,
  offset: number,
  skills: ContributedSkill[]
): { name: string; kind: SlashTokenKind; start: number; end: number } | null {
  const skillNames = skillNameSet(skills)
  for (const match of text.matchAll(SLASH_TOKEN_RE)) {
    const raw = match[0] ?? ''
    const linePrefix = raw.startsWith('\n') ? 1 : 0
    const token = raw.slice(linePrefix)
    const name = token.slice(1)
    const start = (match.index ?? 0) + linePrefix
    const end = start + token.length
    if (offset < start || offset > end) continue
    const kind: SlashTokenKind = skillNames.has(name)
      ? 'skill'
      : isLocalSlashCommand(name)
        ? 'local'
        : 'unknown'
    return { name, kind, start, end }
  }
  return null
}

export function listLocalSlashCommands(): SlashCommandSuggestion[] {
  return LOCAL_COMMANDS.map((command) => ({
    kind: 'local' as const,
    name: command.name,
    description: command.description,
  }))
}

export function listSlashCommandSuggestions(
  skills: ContributedSkill[],
  query: string
): SlashCommandSuggestion[] {
  const q = query.trim().toLowerCase()
  const locals = listLocalSlashCommands().filter(
    (command) =>
      !q || command.name.toLowerCase().includes(q) || command.description.toLowerCase().includes(q)
  )
  const skillItems = skills
    .filter(
      (skill) =>
        !q || skill.name.toLowerCase().includes(q) || skill.description.toLowerCase().includes(q)
    )
    .map(
      (skill): SlashCommandSuggestion => ({
        kind: 'skill',
        name: skill.name,
        description: skill.description,
      })
    )
  return [...locals, ...skillItems].slice(0, 20)
}

export function isLocalSlashCommand(name: string): name is LocalSlashCommand {
  return LOCAL_COMMANDS.some((command) => command.name === name)
}

export function parseSlashInvocation(text: string): SlashInvocation | null {
  const trimmed = text.trim()
  const match = trimmed.match(/^\/([\w-]+)(?:\s+(.*))?$/s)
  if (!match?.[1]) return null
  const args = match[2]?.trim() ?? ''
  return { name: match[1], args, rest: '' }
}

export function expandSkillPrompt(
  invocation: SlashInvocation,
  skills: ContributedSkill[],
  userText?: string
): string | null {
  const skill = skills.find((entry) => entry.name === invocation.name)
  if (!skill) return null
  const argsClause = invocation.args ? ` and args "${invocation.args}"` : ''
  const extra = userText?.trim()
  const invokedArgs = invocation.args ? ` ${invocation.args}` : ''
  const lines = [
    `The user invoked /${invocation.name}${invokedArgs}.`,
    `Use the skills tool with skill "${invocation.name}"${argsClause} before any other action, then complete their request.`,
  ]
  if (extra) lines.push(extra)
  return lines.join('\n')
}

export function parseModeFromSlashArgs(args: string): AgentMode | null {
  const mode = args.trim().toLowerCase()
  if (mode === 'act' || mode === 'plan' || mode === 'yolo' || mode === 'zen') return mode
  return null
}

export function prepareOutgoingPrompt(
  prompt: string,
  skills: ContributedSkill[]
): { prompt: string; expanded: boolean } {
  const invocation = parseSlashInvocation(prompt)
  if (!invocation || isLocalSlashCommand(invocation.name)) {
    return { prompt, expanded: false }
  }
  const expanded = expandSkillPrompt(invocation, skills)
  if (!expanded) return { prompt, expanded: false }
  return { prompt: expanded, expanded: true }
}

export function removeSlashToken(value: string, caret: number): { value: string; caret: number } {
  const before = value.slice(0, caret)
  const after = value.slice(caret)
  const lineStart = before.lastIndexOf('\n') + 1
  const line = before.slice(lineStart)
  if (!/^\/[\w-]*$/.test(line)) return { value, caret }
  const nextBefore = before.slice(0, lineStart)
  return { value: `${nextBefore}${after}`, caret: nextBefore.length }
}
