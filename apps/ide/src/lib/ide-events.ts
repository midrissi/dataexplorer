import type { ProjectTreeNode } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import type { DocumentManager, ProjectManager } from '@4d/ide-project'
import type { createTauriBridge } from './tauri-bridge'

interface WireIdeEventsOptions {
  bridge: ReturnType<typeof createTauriBridge>
  projectManager: ProjectManager
  documentManager: DocumentManager
  executeCommand: (id: string, ...args: unknown[]) => Promise<unknown>
  getProjectTree: () => ProjectTreeNode[]
  chat: (messages: unknown[]) => Promise<string>
}

export function wireIdeEvents(options: WireIdeEventsOptions): () => void {
  const onTreeRequest = (event: Event) => {
    const detail = (event as CustomEvent).detail as { requestId: string }
    window.dispatchEvent(
      new CustomEvent('ide-tree-response', {
        detail: { requestId: detail.requestId, tree: options.getProjectTree() },
      }),
    )
  }

  const onOpenFile = async (path: string) => {
    const uri = createUri(path)
    await options.documentManager.open(uri)
    const { useWorkbenchStore } = await import('@4d/ide-host')
    const doc = options.documentManager.get(uri)
    if (doc) useWorkbenchStore.getState().openTab(uri, doc.languageId)
  }

  const onCommandWithOpen = (event: Event) => {
    const detail = (event as CustomEvent).detail as { id: string; args?: unknown[] }
    if (detail.id === '4d.explorer.openFile' && typeof detail.args?.[0] === 'string') {
      void onOpenFile(detail.args[0])
      return
    }
    void options.executeCommand(detail.id, ...(detail.args ?? []))
  }

  const onAiRequest = async (event: Event) => {
    const detail = (event as CustomEvent).detail as {
      requestId: string
      messages: unknown[]
    }
    try {
      const response = await options.chat(detail.messages)
      window.dispatchEvent(
        new CustomEvent('ide-ai-response', {
          detail: { requestId: detail.requestId, ok: true, response },
        }),
      )
    } catch (error) {
      window.dispatchEvent(
        new CustomEvent('ide-ai-response', {
          detail: {
            requestId: detail.requestId,
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          },
        }),
      )
    }
  }

  window.addEventListener('ide-command', onCommandWithOpen)
  window.addEventListener('ide-tree-request', onTreeRequest)
  window.addEventListener('ide-ai-request', onAiRequest)

  return () => {
    window.removeEventListener('ide-command', onCommandWithOpen)
    window.removeEventListener('ide-tree-request', onTreeRequest)
    window.removeEventListener('ide-ai-request', onAiRequest)
  }
}
