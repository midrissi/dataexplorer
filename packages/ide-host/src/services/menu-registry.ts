import type { ExtensionManifest, MenuItemContribution } from '@4d/ide-extension-api'

export type ExplorerMenuContext = {
  path: string
  kind: 'file' | 'directory'
}

export type ResolvedMenuCommand = {
  commandId: string
  extensionId: string
  title: string
  category?: string
  group: string
  order: number
}

/**
 * Evaluate a simple when-clause against an explorer resource.
 * Supported: `explorerResourceIsFolder`, `resourceExtname == .ext`, `&&`, `!`.
 */
export function matchMenuWhen(when: string | undefined, ctx: ExplorerMenuContext): boolean {
  if (!when?.trim()) return true

  for (const raw of when.split('&&')) {
    const clause = raw.trim()
    if (!clause) continue
    const negated = clause.startsWith('!')
    const expr = (negated ? clause.slice(1) : clause).trim()
    const matched = evaluateClause(expr, ctx)
    if (negated ? matched : !matched) return false
  }
  return true
}

function evaluateClause(expr: string, ctx: ExplorerMenuContext): boolean {
  if (expr === 'explorerResourceIsFolder') return ctx.kind === 'directory'

  const extMatch = /^resourceExtname\s*==\s*(.+)$/.exec(expr)
  if (extMatch) {
    const expected = stripQuotes(extMatch[1].trim())
    const lower = ctx.path.toLowerCase()
    const needle = expected.toLowerCase()
    return needle.startsWith('.') ? lower.endsWith(needle) : lower.endsWith(`.${needle}`)
  }

  return false
}

function stripQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1)
  }
  return value
}

/** Collect explorer context-menu commands contributed by enabled manifests. */
export function listExplorerContextMenuCommands(
  manifests: ExtensionManifest[],
  ctx: ExplorerMenuContext
): ResolvedMenuCommand[] {
  const commandTitles = new Map<string, { title: string; category?: string }>()
  for (const manifest of manifests) {
    for (const cmd of manifest.contributes.commands ?? []) {
      commandTitles.set(cmd.id, { title: cmd.title, category: cmd.category })
    }
  }

  const items: ResolvedMenuCommand[] = []
  for (const manifest of manifests) {
    const menus = manifest.contributes.menus?.['explorer/context'] ?? []
    for (const entry of menus) {
      if (!matchMenuWhen(entry.when, ctx)) continue
      const meta = commandTitles.get(entry.command)
      if (!meta) continue
      items.push({
        commandId: entry.command,
        extensionId: manifest.id,
        title: meta.title,
        category: meta.category,
        group: entry.group ?? 'navigation',
        order: entry.order ?? 0,
      })
    }
  }

  return [...items].sort((a, b) => {
    if (a.group !== b.group) return a.group.localeCompare(b.group)
    if (a.order !== b.order) return a.order - b.order
    return a.title.localeCompare(b.title)
  })
}

export type { MenuItemContribution }
