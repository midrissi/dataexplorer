import type {
  Disposable,
  ScmCommitMessageProvider,
  ScmCommitMessageProviderEntry,
} from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'

type Listener = () => void

class ScmCommitMessageRegistry {
  private readonly providers = new Map<string, ScmCommitMessageProviderEntry>()
  private readonly listeners = new Set<Listener>()

  register(
    extensionId: string,
    id: string,
    title: string,
    priority: number,
    provider: ScmCommitMessageProvider
  ): Disposable {
    const key = `${extensionId}:${id}`
    this.providers.set(key, { id, extensionId, title, priority, provider })
    this.emit()
    return toDisposable(() => {
      if (this.providers.delete(key)) this.emit()
    })
  }

  list(): ScmCommitMessageProviderEntry[] {
    return [...this.providers.values()].sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority
      return a.title.localeCompare(b.title)
    })
  }

  subscribe(listener: Listener): Disposable {
    this.listeners.add(listener)
    return toDisposable(() => this.listeners.delete(listener))
  }

  private emit() {
    for (const listener of this.listeners) listener()
  }
}

export const scmCommitMessageRegistry = new ScmCommitMessageRegistry()
