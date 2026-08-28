import { createUri } from '@4d/ide-extension-api'
import type { IdeServices } from '@4d/ide-host'
import { dispatchEditorReveal, lspService, setPendingEditorReveal, useWorkbenchStore } from '@4d/ide-host'
import type { createTauriBridge } from './tauri-bridge'

interface WireIdeEventsOptions {
  bridge: ReturnType<typeof createTauriBridge>
  getServices: () => IdeServices | null
  executeCommand: (id: string, ...args: unknown[]) => Promise<unknown>
  chat: (messages: unknown[]) => Promise<string>
  onDocumentsOpened?: () => void
}

export function wireIdeEvents(options: WireIdeEventsOptions): () => void {
  const onTreeRequest = (event: Event) => {
    const detail = (event as CustomEvent).detail as { requestId: string }
    const tree = options.getServices()?.projectManager.getTree() ?? []
    window.dispatchEvent(
      new CustomEvent('ide-tree-response', {
        detail: { requestId: detail.requestId, tree },
      }),
    )
  }

  const onOpenFile = async (path: string, reveal?: { line: number; column: number }) => {
    const services = options.getServices()
    if (!services) return
    const uri = createUri(path)
    const doc = await services.documentManager.open(uri)
    await lspService.didOpen(doc)
    const wasOpen = useWorkbenchStore.getState().tabs.some((tab) => tab.uri.path === path)
    useWorkbenchStore.getState().openTab(uri, doc.languageId)
    options.onDocumentsOpened?.()
    if (reveal) {
      if (wasOpen) {
        dispatchEditorReveal(path, reveal.line, reveal.column)
      } else {
        setPendingEditorReveal(path, reveal.line, reveal.column)
      }
    }
  }

  const onGotoLocation = (event: Event) => {
    const detail = (event as CustomEvent).detail as { path: string; line: number; column: number }
    void onOpenFile(detail.path, { line: detail.line, column: detail.column })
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
  window.addEventListener('ide-goto-location', onGotoLocation)

  return () => {
    window.removeEventListener('ide-command', onCommandWithOpen)
    window.removeEventListener('ide-tree-request', onTreeRequest)
    window.removeEventListener('ide-ai-request', onAiRequest)
    window.removeEventListener('ide-goto-location', onGotoLocation)
  }
}
