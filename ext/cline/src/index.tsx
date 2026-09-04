import type { ExtensionContext } from '@4d/ide-extension-api'
import { configurationStore, useWorkbenchStore } from '@4d/ide-host'
import { addFileMentionToClineChat } from './chat/chat-add-mention'
import { addSelectionToClineChat } from './chat/chat-add-selection'
import { chatSessionStore } from './chat/chat-session-store'
import { flattenProjectFiles } from './chat/chat-types'
import { ClineSidebarView } from './chat-sidebar-view'
import {
  COMMIT_MESSAGE_PROVIDER_ID,
  contributes,
  EXT_ID,
  REVIEW_EDITOR_ID,
  SIDEBAR_ID,
} from './manifest'
import type { AgentMode } from './protocol'
import { ClineReviewEditorPane } from './review-editor-pane'
import {
  ClineSettingsSection,
  createClineRuntime,
  normalizeClineProviderId,
  readClineConfig,
  setClineRuntime,
} from './runtime-state'
import { ClineSidecarClient } from './sidecar-client'

export { contributes }

let client: ClineSidecarClient | null = null

export async function activate(ctx: ExtensionContext): Promise<void> {
  const storedProvider = configurationStore.get<string>(`${EXT_ID}.provider`)
  const normalized = normalizeClineProviderId(storedProvider)
  if (storedProvider && storedProvider !== normalized) {
    await configurationStore.update(`${EXT_ID}.provider`, normalized, 'user')
  }

  client = new ClineSidecarClient(ctx)
  const runtime = createClineRuntime(ctx, client)
  setClineRuntime(runtime)
  chatSessionStore.ensureProject(ctx.workspace.getProject()?.rootPath ?? null)

  ctx.subscriptions.push(
    ctx.window.registerViewProvider('sidebar', SIDEBAR_ID, ClineSidebarView),
    ctx.window.registerEditorProvider(REVIEW_EDITOR_ID, ClineReviewEditorPane),
    ctx.settings.registerSection(EXT_ID, ClineSettingsSection),
    ctx.commands.registerCommand('user.cline.focusSidebar', () => {
      useWorkbenchStore.getState().setActiveSidebarView(SIDEBAR_ID)
    }),
    ctx.commands.registerCommand('user.cline.newSession', () => {
      chatSessionStore.createSession()
      useWorkbenchStore.getState().setActiveSidebarView(SIDEBAR_ID)
    }),
    ctx.commands.registerCommand('user.cline.addToChat', (arg1, arg2) => {
      if (typeof arg2 === 'string' && (arg2 === 'file' || arg2 === 'directory')) {
        if (arg2 === 'directory' || typeof arg1 !== 'string') return
        const project = ctx.workspace.getProject()
        let files: Array<{ path: string; name: string }> = []
        try {
          files = flattenProjectFiles(ctx.project.getTree())
        } catch {
          /* ignore */
        }
        if (
          !addFileMentionToClineChat({
            path: arg1,
            projectRoot: project?.rootPath,
            files,
          })
        ) {
          return
        }
        useWorkbenchStore.getState().setActiveSidebarView(SIDEBAR_ID)
        return
      }
      if (typeof arg1 !== 'string' || !addSelectionToClineChat(arg1)) return
      useWorkbenchStore.getState().setActiveSidebarView(SIDEBAR_ID)
    }),
    ctx.scm.registerCommitMessageProvider(COMMIT_MESSAGE_PROVIDER_ID, {
      provideCommitMessage: async (context, signal) => {
        const project = ctx.workspace.getProject()
        if (!project) return undefined
        await client?.ensureStarted({
          workspaceRoot: project.rootPath,
          ...readClineConfig(),
          mode: 'act' satisfies AgentMode,
        })
        const requestId = `cm-${Date.now()}`
        return await new Promise<string | undefined>((resolve, reject) => {
          if (!client) {
            resolve(undefined)
            return
          }
          let unsubscribe: (() => void) | undefined
          const cleanup = () => {
            unsubscribe?.()
          }
          const onAbort = () => {
            cleanup()
            resolve(undefined)
          }
          unsubscribe = client.subscribe((message) => {
            if (message.type !== 'commitMessageResult' || message.requestId !== requestId) return
            cleanup()
            signal?.removeEventListener('abort', onAbort)
            if (message.error) reject(new Error(message.error))
            else resolve(message.message)
          })
          signal?.addEventListener('abort', onAbort, { once: true })
          client.send({
            type: 'commitMessage',
            requestId,
            stagedDiff: context.stagedDiff,
            staged: context.staged,
            currentMessage: context.currentMessage,
          })
        })
      },
    })
  )
}

export function deactivate(): void {
  void client?.dispose()
  client = null
  setClineRuntime(null)
}
