/**
 * Resolve and load AI packs contributed by extensions (Cline + others).
 * Pack roots come from CLINE_4D_AI_PACKS (JSON string array of absolute dirs).
 */
import { access, readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

export type AiPackPaths = {
  root: string
  instructionsDir: string
  rulesDir: string
  skillsDir: string
}

const FALLBACK_SYSTEM_PROMPT =
  'You are Cline inside 4D Code. Prefer project-aware edits under Project/Sources. Follow contributed extension AI rules for roles, catalog, HTTP handlers, .4dm, forms, and settings. Use Conventional Commits when asked for commit messages.'

function parsePackRootsFromEnv(): string[] {
  const raw = process.env.CLINE_4D_AI_PACKS?.trim()
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        return parsed
          .filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
          .map((entry) => entry.trim())
      }
    } catch {
      /* fall through */
    }
  }
  const extensionPath = process.env.CLINE_4D_EXTENSION_PATH?.trim()
  if (extensionPath) return [join(extensionPath, 'ai')]
  return []
}

export function resolveAiPackPathsList(): AiPackPaths[] {
  return parsePackRootsFromEnv().map((root) => ({
    root,
    instructionsDir: join(root, 'instructions'),
    rulesDir: join(root, 'rules'),
    skillsDir: join(root, 'skills'),
  }))
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function readMarkdownFiles(dir: string): Promise<string[]> {
  if (!(await pathExists(dir))) return []
  try {
    const entries = await readdir(dir, { withFileTypes: true })
    const mdFiles = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
      .map((entry) => entry.name)
      .toSorted()
    const texts: string[] = []
    for (const name of mdFiles) {
      const text = (await readFile(join(dir, name), 'utf8')).trim()
      if (text) texts.push(text)
    }
    return texts
  } catch {
    return []
  }
}

/** Concatenate instructions/*.md from every pack (priority already reflected in pack order). */
export async function loadSystemPromptFromPack(): Promise<string> {
  const packs = resolveAiPackPathsList()
  const parts: string[] = []
  for (const pack of packs) {
    parts.push(...(await readMarkdownFiles(pack.instructionsDir)))
  }
  const combined = parts.join('\n\n').trim()
  return combined || FALLBACK_SYSTEM_PROMPT
}

export type UserInstructionServiceHandle = {
  service: {
    start: () => Promise<void>
    stop: () => void
  }
  stop: () => void
}

/**
 * Start Cline user-instruction service pointed at all contributed rules + skills dirs.
 */
export async function startAiUserInstructionService(sdk: {
  createUserInstructionConfigService?:
    | ((options?: {
        skills?: { directories?: ReadonlyArray<string> }
        rules?: { directories?: ReadonlyArray<string> }
      }) => {
        start: () => Promise<void>
        stop: () => void
      })
    | undefined
}): Promise<UserInstructionServiceHandle | null> {
  const packs = resolveAiPackPathsList()
  if (packs.length === 0) return null

  const create = sdk.createUserInstructionConfigService
  if (typeof create !== 'function') return null

  const rulesDirs: string[] = []
  const skillsDirs: string[] = []
  for (const pack of packs) {
    if (await pathExists(pack.rulesDir)) rulesDirs.push(pack.rulesDir)
    if (await pathExists(pack.skillsDir)) skillsDirs.push(pack.skillsDir)
  }
  if (rulesDirs.length === 0 && skillsDirs.length === 0) return null

  const service = create({
    ...(skillsDirs.length > 0 ? { skills: { directories: skillsDirs } } : {}),
    ...(rulesDirs.length > 0 ? { rules: { directories: rulesDirs } } : {}),
  })
  await service.start()
  return {
    service,
    stop: () => {
      try {
        service.stop()
      } catch {
        /* ignore */
      }
    },
  }
}

export { FALLBACK_SYSTEM_PROMPT }
