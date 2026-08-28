import type { LspClient } from '@4d/ide-protocol'
import type * as Monaco from 'monaco-editor'
import { parseMarkdownCommandUri } from './lsp-monaco-mappers'

const COMMAND_URI_PREFIX = 'command:'

function getFocusedModelPath(monaco: typeof Monaco): string | null {
  const editors = monaco.editor.getEditors?.() ?? []
  const focused = editors.find((editor) => editor.hasTextFocus()) ?? editors[0]
  const model = focused?.getModel()
  if (!model) return null
  if (model.uri.path && model.uri.path !== '/') return model.uri.path
  return model.uri.fsPath || null
}

function toFileUri(path: string): string {
  return path.startsWith('file://') ? path : `file://${path}`
}

async function executeHoverCommand(
  client: LspClient,
  command: string,
  args: unknown[],
  documentPath: string | null,
): Promise<void> {
  try {
    await client.executeWorkspaceCommand(command, args)
    return
  } catch {
    // Some tool4d commands use custom request names instead.
  }

  if (!documentPath) return
  try {
    await client.sendCommand(command, toFileUri(documentPath), args.length === 1 ? args[0] : args)
  } catch (error) {
    console.error(`Hover command failed (${command})`, error)
  }
}

export function createMonacoHoverCommandRegistry(
  monaco: typeof Monaco,
  getClient: () => LspClient | null,
): {
  ensureRegistered: (commandIds: string[]) => void
  dispose: () => void
} {
  const registered = new Set<string>()
  const disposables: Monaco.IDisposable[] = []

  const ensureRegistered = (commandIds: string[]): void => {
    for (const commandId of commandIds) {
      if (registered.has(commandId)) continue
      registered.add(commandId)
      disposables.push(
        monaco.editor.registerCommand(commandId, (_accessor, ...args) => {
          const client = getClient()
          if (!client) return
          void executeHoverCommand(client, commandId, args, getFocusedModelPath(monaco))
        }),
      )
    }
  }

  disposables.push(
    monaco.editor.registerLinkOpener({
      open: (resource) => {
        const href = resource.toString()

        if (href.startsWith(COMMAND_URI_PREFIX)) {
          const parsed = parseMarkdownCommandUri(href)
          if (!parsed) return false
          ensureRegistered([parsed.command])
          const client = getClient()
          if (!client) return false
          void executeHoverCommand(
            client,
            parsed.command,
            parsed.args,
            getFocusedModelPath(monaco),
          )
          return true
        }

        if (resource.scheme === 'http' || resource.scheme === 'https') {
          window.open(href, '_blank', 'noopener,noreferrer')
          return true
        }

        return false
      },
    }),
  )

  return {
    ensureRegistered,
    dispose: () => {
      for (const disposable of disposables) disposable.dispose()
      registered.clear()
    },
  }
}
