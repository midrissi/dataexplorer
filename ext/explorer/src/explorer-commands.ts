import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { useWorkbenchStore } from '@4d/ide-host'
import { canCreateUnder, explorerTreeRoot, getExplorerCapabilities } from './explorer-capabilities'
import {
  clearExplorerClipboard,
  getExplorerClipboard,
  setExplorerClipboard,
} from './explorer-clipboard'
import {
  baseName,
  classTemplate,
  joinPath,
  methodTemplate,
  parentPath,
  sanitizeFourDIdentifier,
} from './explorer-templates'

function treeRoot(): string | null {
  const project = useWorkbenchStore.getState().project
  return project ? explorerTreeRoot(project) : null
}

function projectDir(): string | null {
  return useWorkbenchStore.getState().project?.projectDir ?? null
}

function sourcesPath(): string | null {
  return useWorkbenchStore.getState().project?.sourcesPath ?? null
}

function capsFor(path: string, kind: 'file' | 'directory') {
  const root = projectDir()
  if (!root) return null
  return getExplorerCapabilities({
    path,
    kind,
    projectDir: root,
    sourcesPath: sourcesPath(),
  })
}

function assertCanCreate(parent: string, kind: 'file' | 'directory' | 'method' | 'class'): boolean {
  const root = projectDir()
  if (!root) return false
  return canCreateUnder(parent, kind, root, sourcesPath())
}

async function refresh(ctx: ExtensionContext): Promise<void> {
  await ctx.project.refresh()
}

function targetDir(path: string | undefined, kind: 'file' | 'directory' | undefined): string {
  const root = treeRoot()
  if (!path || !root) return root ?? ''
  if (kind === 'directory') return path
  return parentPath(path)
}

async function uniqueDest(
  ctx: ExtensionContext,
  destDir: string,
  fileName: string
): Promise<string> {
  let dest = joinPath(destDir, fileName)
  let n = 1
  const dot = fileName.lastIndexOf('.')
  const stem = dot > 0 ? fileName.slice(0, dot) : fileName
  const ext = dot > 0 ? fileName.slice(dot) : ''
  while (await ctx.fs.exists(dest)) {
    dest = joinPath(destDir, `${stem} copy${n > 1 ? ` ${n}` : ''}${ext}`)
    n += 1
  }
  return dest
}

export function registerExplorerCommands(ctx: ExtensionContext): void {
  ctx.commands.registerCommand('4d.explorer.collapseAll', () => {
    useWorkbenchStore.getState().collapseAllExplorer()
  })

  ctx.commands.registerCommand('4d.explorer.ensureDir', async (path: unknown) => {
    if (typeof path !== 'string') return
    try {
      await ctx.fs.mkdir(path, { recursive: true })
      await refresh(ctx)
    } catch (error) {
      ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
    }
  })

  ctx.commands.registerCommand('4d.explorer.copy', (path: unknown) => {
    if (typeof path !== 'string') return
    setExplorerClipboard({ mode: 'copy', paths: [path] })
  })

  ctx.commands.registerCommand('4d.explorer.cut', (path: unknown, kind?: unknown) => {
    if (typeof path !== 'string') return
    const nodeKind = kind === 'directory' ? 'directory' : 'file'
    if (!capsFor(path, nodeKind)?.canCut) return
    setExplorerClipboard({ mode: 'cut', paths: [path] })
  })

  ctx.commands.registerCommand(
    '4d.explorer.paste',
    async (targetPath: unknown, targetKind?: unknown) => {
      const clip = getExplorerClipboard()
      if (!clip || clip.paths.length === 0) return
      const destDir = targetDir(
        typeof targetPath === 'string' ? targetPath : undefined,
        targetKind === 'directory' || targetKind === 'file' ? targetKind : undefined
      )
      if (!destDir) return

      try {
        for (const source of clip.paths) {
          const dest = await uniqueDest(ctx, destDir, baseName(source))
          if (clip.mode === 'cut') {
            useWorkbenchStore.getState().closeTabsMatchingPath(source)
            await ctx.fs.rename(source, dest)
          } else {
            await ctx.fs.copy(source, dest)
          }
        }
        if (clip.mode === 'cut') clearExplorerClipboard()
        await refresh(ctx)
      } catch (error) {
        ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
      }
    }
  )

  ctx.commands.registerCommand(
    '4d.explorer.delete',
    async (path: unknown, confirmed?: unknown, kind?: unknown) => {
      if (typeof path !== 'string') return
      if (confirmed !== true) return
      const nodeKind = kind === 'directory' ? 'directory' : 'file'
      if (!capsFor(path, nodeKind)?.canDelete) return
      try {
        await ctx.fs.remove(path, { recursive: true })
        ctx.documents.markDeletedMatchingPath(path)
        await refresh(ctx)
      } catch (error) {
        ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
      }
    }
  )

  ctx.commands.registerCommand(
    '4d.explorer.rename',
    async (from: unknown, toName: unknown, kind?: unknown) => {
      if (typeof from !== 'string' || typeof toName !== 'string') return
      const nodeKind = kind === 'directory' ? 'directory' : 'file'
      if (!capsFor(from, nodeKind)?.canRename) return
      const nextName = toName.trim()
      if (!nextName || nextName.includes('/') || nextName.includes('\\')) return
      const to = joinPath(parentPath(from), nextName)
      if (to === from) return
      try {
        if (await ctx.fs.exists(to)) {
          ctx.window.showErrorMessage(`Already exists: ${nextName}`)
          return
        }
        useWorkbenchStore.getState().closeTabsMatchingPath(from)
        await ctx.fs.rename(from, to)
        await refresh(ctx)
        useWorkbenchStore.getState().revealInExplorer(to)
      } catch (error) {
        ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
      }
    }
  )

  ctx.commands.registerCommand('4d.explorer.newFolder', async (parent: unknown, name?: unknown) => {
    const dir = typeof parent === 'string' ? parent : treeRoot()
    if (!dir) return
    if (!assertCanCreate(dir, 'directory')) return
    const folderName = typeof name === 'string' ? name.trim() : null
    if (!folderName || folderName.includes('/') || folderName.includes('\\')) return
    const path = joinPath(dir, folderName)
    try {
      await ctx.fs.mkdir(path, { recursive: true })
      await refresh(ctx)
      useWorkbenchStore.getState().revealInExplorer(path)
    } catch (error) {
      ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
    }
  })

  ctx.commands.registerCommand('4d.explorer.newFile', async (parent: unknown, name?: unknown) => {
    const dir = typeof parent === 'string' ? parent : treeRoot()
    if (!dir) return
    if (!assertCanCreate(dir, 'file')) return
    const fileName = typeof name === 'string' ? name.trim() : null
    if (!fileName || fileName.includes('/') || fileName.includes('\\')) return
    const path = joinPath(dir, fileName)
    try {
      if (await ctx.fs.exists(path)) {
        ctx.window.showErrorMessage(`Already exists: ${fileName}`)
        return
      }
      await ctx.fs.writeTextFile(path, '')
      await refresh(ctx)
      await ctx.window.openEditor(createUri(path))
      useWorkbenchStore.getState().revealInExplorer(path)
    } catch (error) {
      ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
    }
  })

  ctx.commands.registerCommand(
    '4d.explorer.newMethod',
    async (_parentHint?: unknown, nameHint?: unknown) => {
      const sources = sourcesPath()
      if (!sources) return
      const methodsDir = joinPath(sources, 'Methods')
      const nameRaw = typeof nameHint === 'string' ? nameHint : null
      const name = nameRaw ? sanitizeFourDIdentifier(nameRaw) : null
      if (!name) {
        if (nameRaw) ctx.window.showErrorMessage('Invalid method name')
        return
      }
      const path = joinPath(methodsDir, `${name}.4dm`)
      try {
        await ctx.fs.mkdir(methodsDir, { recursive: true })
        if (await ctx.fs.exists(path)) {
          ctx.window.showErrorMessage(`Already exists: ${name}.4dm`)
          return
        }
        await ctx.fs.writeTextFile(path, methodTemplate(name))
        await refresh(ctx)
        await ctx.window.openEditor(createUri(path), { editorId: '4d.method', languageId: '4d' })
        useWorkbenchStore.getState().revealInExplorer(path)
      } catch (error) {
        ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
      }
    }
  )

  ctx.commands.registerCommand(
    '4d.explorer.newClass',
    async (_parentHint?: unknown, nameHint?: unknown) => {
      const sources = sourcesPath()
      if (!sources) return
      const classesDir = joinPath(sources, 'Classes')
      const nameRaw = typeof nameHint === 'string' ? nameHint : null
      const name = nameRaw ? sanitizeFourDIdentifier(nameRaw) : null
      if (!name) {
        if (nameRaw) ctx.window.showErrorMessage('Invalid class name')
        return
      }
      const path = joinPath(classesDir, `${name}.4dm`)
      try {
        await ctx.fs.mkdir(classesDir, { recursive: true })
        if (await ctx.fs.exists(path)) {
          ctx.window.showErrorMessage(`Already exists: ${name}.4dm`)
          return
        }
        await ctx.fs.writeTextFile(path, classTemplate(name))
        await refresh(ctx)
        await ctx.window.openEditor(createUri(path), { editorId: '4d.method', languageId: '4d' })
        useWorkbenchStore.getState().revealInExplorer(path)
      } catch (error) {
        ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
      }
    }
  )

  ctx.commands.registerCommand('4d.explorer.move', async (from: unknown, toDir: unknown) => {
    if (typeof from !== 'string' || typeof toDir !== 'string') return
    const dest = joinPath(toDir, baseName(from))
    if (dest === from || dest.startsWith(`${from}/`)) return
    try {
      if (await ctx.fs.exists(dest)) {
        ctx.window.showErrorMessage(`Already exists: ${baseName(from)}`)
        return
      }
      useWorkbenchStore.getState().closeTabsMatchingPath(from)
      await ctx.fs.rename(from, dest)
      await refresh(ctx)
      useWorkbenchStore.getState().revealInExplorer(dest)
    } catch (error) {
      ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
    }
  })

  ctx.commands.registerCommand('4d.explorer.openWith', async (path: unknown, editorId: unknown) => {
    if (typeof path !== 'string') return
    await ctx.window.openEditor(createUri(path), {
      editorId: typeof editorId === 'string' ? editorId : undefined,
    })
  })
}
