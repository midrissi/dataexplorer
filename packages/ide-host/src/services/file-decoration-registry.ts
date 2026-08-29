import type { FileDecoration, FileDecorationProvider } from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'

type Listener = () => void

class FileDecorationRegistry {
  private providers = new Map<string, FileDecorationProvider>()
  private unsubscribers = new Map<string, () => void>()
  private listeners = new Set<Listener>()
  private revision = 0

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getRevision(): number {
    return this.revision
  }

  private notify() {
    this.revision += 1
    for (const listener of this.listeners) listener()
  }

  register(extensionId: string, provider: FileDecorationProvider): { dispose: () => void } {
    this.unregister(extensionId)
    this.providers.set(extensionId, provider)
    if (provider.onDidChangeFileDecorations) {
      const sub = provider.onDidChangeFileDecorations(() => this.notify())
      this.unsubscribers.set(extensionId, () => sub.dispose())
    }
    this.notify()
    return toDisposable(() => this.unregister(extensionId))
  }

  private unregister(extensionId: string) {
    if (!this.providers.has(extensionId)) return
    this.providers.delete(extensionId)
    this.unsubscribers.get(extensionId)?.()
    this.unsubscribers.delete(extensionId)
    this.notify()
  }

  resolve(relativePath: string, kind: 'file' | 'directory'): FileDecoration | undefined {
    const normalized = relativePath.replace(/\\/g, '/')
    let best: FileDecoration | undefined
    for (const provider of this.providers.values()) {
      const next = provider.provideFileDecoration(normalized, kind)
      if (!next) continue
      // Prefer non-propagated (direct) decorations over rollups.
      if (!best || (best.propagated && !next.propagated)) {
        best = next
      }
    }
    return best
  }
}

export const fileDecorationRegistry = new FileDecorationRegistry()

/** SCM colors — keep distinct from warning (`amber`) / error (`destructive`). */
export const FILE_DECORATION_COLOR_CLASS: Record<string, string> = {
  modified: 'text-[#9a7b2f] dark:text-[#e2c08d]',
  added: 'text-emerald-700 dark:text-emerald-400',
  deleted: 'text-red-700 dark:text-red-400',
  untracked: 'text-emerald-700 dark:text-emerald-400',
  conflict: 'text-red-700 dark:text-red-400',
  renamed: 'text-sky-700 dark:text-sky-400',
  ignored: 'text-muted-foreground/70',
}
