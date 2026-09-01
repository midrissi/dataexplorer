import type { ExtensionContext } from '@4d/ide-extension-api'
import { type ParsedEditTool, parseEditTool } from './chat-tool-parse'
import type { ChatTranscriptItem } from './chat-types'

export function collectEditsAfterMessage(removedItems: ChatTranscriptItem[]): ParsedEditTool[] {
  const edits: ParsedEditTool[] = []
  for (const item of removedItems) {
    if (item.kind !== 'tool') continue
    const parsed = parseEditTool(item.name, item.input, item.output, item.summary)
    if (parsed) edits.push(parsed)
  }
  return edits
}

export function truncateItemsFromMessage(
  items: ChatTranscriptItem[],
  messageId: string
): { kept: ChatTranscriptItem[]; removed: ChatTranscriptItem[] } {
  const index = items.findIndex((item) => item.id === messageId && item.kind === 'user')
  if (index < 0) return { kept: items, removed: [] }
  return {
    kept: items.slice(0, index),
    removed: items.slice(index),
  }
}

async function resolveAbsolutePath(
  ctx: ExtensionContext,
  relativePath: string
): Promise<string | null> {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\//, '')
  return ctx.project.resolveRelativePath(normalized) ?? (normalized ? normalized : null)
}

export async function revertEditsFromTools(
  ctx: ExtensionContext,
  edits: ParsedEditTool[]
): Promise<{ errors: string[] }> {
  const errors: string[] = []
  for (const edit of [...edits].reverse()) {
    const absolute = await resolveAbsolutePath(ctx, edit.path)
    if (!absolute) {
      errors.push(edit.path)
      continue
    }
    try {
      if (edit.action === 'add') {
        if (await ctx.fs.exists(absolute)) {
          await ctx.fs.remove(absolute)
        }
        continue
      }
      if (edit.action === 'delete') {
        let original = edit.original ?? ''
        if (!original && (await ctx.fs.exists(absolute))) {
          original = await ctx.fs.readTextFile(absolute)
        }
        await ctx.fs.writeTextFile(absolute, original)
        continue
      }
      let original = edit.original ?? ''
      if (!original && (await ctx.fs.exists(absolute))) {
        original = await ctx.fs.readTextFile(absolute)
      }
      await ctx.fs.writeTextFile(absolute, original)
    } catch {
      errors.push(edit.path)
    }
  }
  return { errors }
}
