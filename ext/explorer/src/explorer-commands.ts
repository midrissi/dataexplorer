import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { useWorkbenchStore } from '@4d/ide-host'
import {
  defaultContentForPath,
  excludePatternForRelativePath,
  normalizeExcludeGlobs,
} from '@4d/ide-project'
import { canCreateUnder, explorerTreeRoot, getExplorerCapabilities } from './explorer-capabilities'
import {
  clearExplorerClipboard,
  getExplorerClipboard,
  setExplorerClipboard,
} from './explorer-clipboard'
import { topLevelExplorerPaths } from './explorer-selection'
import {
  baseName,
  classTemplate,
  joinPath,
  methodTemplate,
  normalizeCreateRelativePath,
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

function asPathList(pathOrPaths: unknown): string[] | null {
  if (typeof pathOrPaths === 'string' && pathOrPaths.length > 0) return [pathOrPaths]
  if (
    Array.isArray(pathOrPaths) &&
    pathOrPaths.length > 0 &&
    pathOrPaths.every((entry) => typeof entry === 'string' && entry.length > 0)
  ) {
    return pathOrPaths as string[]
  }
  return null
}

function kindMapFromArg(kindOrKinds: unknown, paths: string[]): Map<string, 'file' | 'directory'> {
  const map = new Map<string, 'file' | 'directory'>()
  if (kindOrKinds === 'directory' || kindOrKinds === 'file') {
    for (const path of paths) map.set(path, kindOrKinds)
    return map
  }
  if (Array.isArray(kindOrKinds)) {
    for (let i = 0; i < paths.length; i++) {
      const path = paths[i]
      if (!path) continue
      const kind = kindOrKinds[i]
      map.set(path, kind === 'directory' ? 'directory' : 'file')
    }
    return map
  }
  for (const path of paths) map.set(path, 'file')
  return map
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

function relativeToRoot(root: string, absolute: string): string | null {
  const base = root.replace(/\\/g, '/').replace(/\/+$/, '')
  const file = absolute.replace(/\\/g, '/').replace(/\/+$/, '')
  if (file === base) return ''
  if (!file.startsWith(`${base}/`)) return null
  return file.slice(base.length + 1)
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

  /**
   * Create a missing virtual-explorer entry (file or directory), then open files.
   */
  ctx.commands.registerCommand('4d.explorer.ensureEntry', async (path: unknown, kind?: unknown) => {
    if (typeof path !== 'string') return
    const nodeKind = kind === 'directory' ? 'directory' : 'file'
    const project = useWorkbenchStore.getState().project
    try {
      if (await ctx.fs.exists(path)) {
        if (nodeKind === 'file') {
          const isMethod = /\.4dm$/i.test(path)
          await ctx.window.openEditor(
            createUri(path),
            isMethod ? { editorId: '4d.method', languageId: '4d' } : undefined
          )
        }
        useWorkbenchStore.getState().revealInExplorer(path)
        return
      }

      if (nodeKind === 'directory') {
        await ctx.fs.mkdir(path, { recursive: true })
        await refresh(ctx)
        useWorkbenchStore.getState().revealInExplorer(path)
        return
      }

      const parent = parentPath(path)
      if (parent) await ctx.fs.mkdir(parent, { recursive: true })
      const content = defaultContentForPath(path, project?.name ?? 'Untitled')
      await ctx.fs.writeTextFile(path, content)
      await refresh(ctx)
      const isMethod = /\.4dm$/i.test(path)
      await ctx.window.openEditor(
        createUri(path),
        isMethod ? { editorId: '4d.method', languageId: '4d' } : undefined
      )
      useWorkbenchStore.getState().revealInExplorer(path)
    } catch (error) {
      ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
    }
  })

  ctx.commands.registerCommand('4d.explorer.copy', (pathOrPaths: unknown) => {
    const paths = asPathList(pathOrPaths)
    if (!paths) return
    setExplorerClipboard({ mode: 'copy', paths: [...paths] })
  })

  ctx.commands.registerCommand('4d.explorer.cut', (pathOrPaths: unknown, kindOrKinds?: unknown) => {
    const paths = asPathList(pathOrPaths)
    if (!paths) return
    const kinds = kindMapFromArg(kindOrKinds, paths)
    const cuttable = paths.filter((path) => capsFor(path, kinds.get(path) ?? 'file')?.canCut)
    if (cuttable.length === 0) return
    setExplorerClipboard({ mode: 'cut', paths: cuttable })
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
        for (const source of topLevelExplorerPaths(clip.paths)) {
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
    async (pathOrPaths: unknown, confirmed?: unknown, kindOrKinds?: unknown) => {
      const paths = asPathList(pathOrPaths)
      if (!paths) return
      if (confirmed !== true) return
      const kinds = kindMapFromArg(kindOrKinds, paths)
      const deletable = topLevelExplorerPaths(paths).filter(
        (path) => capsFor(path, kinds.get(path) ?? 'file')?.canDelete
      )
      if (deletable.length === 0) return
      try {
        for (const path of deletable) {
          await ctx.fs.remove(path, { recursive: true })
          useWorkbenchStore.getState().closeTabsMatchingPath(path, { force: true })
          ctx.documents.closeMatchingPath(path)
        }
        await refresh(ctx)
      } catch (error) {
        ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
      }
    }
  )

  ctx.commands.registerCommand(
    '4d.explorer.exclude',
    async (pathOrPaths: unknown, kindOrKinds?: unknown) => {
      const paths = asPathList(pathOrPaths)
      if (!paths) return
      const root = treeRoot()
      if (!root) return
      const kinds = kindMapFromArg(kindOrKinds, paths)
      const current = normalizeExcludeGlobs(ctx.configuration.get('4d.explorer.excludeGlobs'))
      const next = [...current]
      let changed = false

      for (const path of topLevelExplorerPaths(paths)) {
        const kind = kinds.get(path) ?? 'file'
        if (!capsFor(path, kind)?.canExclude) continue
        const relative = relativeToRoot(root, path)
        if (relative == null) continue
        const pattern = excludePatternForRelativePath(relative, kind)
        if (!pattern || next.includes(pattern)) continue
        next.push(pattern)
        changed = true
      }

      if (!changed) return
      try {
        await ctx.configuration.update('4d.explorer.excludeGlobs', next)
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
    const relative = typeof name === 'string' ? normalizeCreateRelativePath(name) : null
    if (!relative) return
    const path = joinPath(dir, relative)
    try {
      if (await ctx.fs.exists(path)) {
        ctx.window.showErrorMessage(`Already exists: ${relative}`)
        return
      }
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
    const relative = typeof name === 'string' ? normalizeCreateRelativePath(name) : null
    if (!relative) return
    const path = joinPath(dir, relative)
    try {
      if (await ctx.fs.exists(path)) {
        ctx.window.showErrorMessage(`Already exists: ${relative}`)
        return
      }
      const parentDir = parentPath(path)
      if (parentDir) await ctx.fs.mkdir(parentDir, { recursive: true })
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

  ctx.commands.registerCommand(
    '4d.explorer.move',
    async (fromOrFroms: unknown, toDir: unknown, kindOrKinds?: unknown) => {
      if (typeof toDir !== 'string') return
      const sources = asPathList(fromOrFroms)
      if (!sources) return
      const kinds = kindMapFromArg(kindOrKinds, sources)
      const moving = topLevelExplorerPaths(sources).filter((from) => {
        if (from === toDir || toDir.startsWith(`${from}/`)) return false
        const kind = kinds.get(from) ?? 'file'
        return Boolean(capsFor(from, kind)?.canCut)
      })
      if (moving.length === 0) return
      try {
        for (const from of moving) {
          const dest = joinPath(toDir, baseName(from))
          if (dest === from || dest.startsWith(`${from}/`)) continue
          if (await ctx.fs.exists(dest)) {
            ctx.window.showErrorMessage(`Already exists: ${baseName(from)}`)
            continue
          }
          useWorkbenchStore.getState().closeTabsMatchingPath(from)
          await ctx.fs.rename(from, dest)
        }
        await refresh(ctx)
        const last = moving[moving.length - 1]
        if (last) useWorkbenchStore.getState().revealInExplorer(joinPath(toDir, baseName(last)))
      } catch (error) {
        ctx.window.showErrorMessage(error instanceof Error ? error.message : String(error))
      }
    }
  )

  ctx.commands.registerCommand('4d.explorer.openWith', async (path: unknown, editorId: unknown) => {
    if (typeof path !== 'string') return
    await ctx.window.openEditor(createUri(path), {
      editorId: typeof editorId === 'string' ? editorId : undefined,
    })
  })
}
