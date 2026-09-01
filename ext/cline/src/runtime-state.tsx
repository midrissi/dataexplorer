import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { ConfigurationForm, configurationStore } from '@4d/ide-host'
import { EXT_ID, REVIEW_EDITOR_ID } from './manifest'
import type { SidecarServerMessage } from './protocol'
import type { ClineSidecarClient } from './sidecar-client'

export type ClineRuntime = {
  ctx: ExtensionContext
  client: ClineSidecarClient
  mirrorCommand: (command: string) => Promise<void>
  handleHostTool: (message: Extract<SidecarServerMessage, { type: 'hostTool' }>) => Promise<void>
  openReviewFiles: (
    files: Array<{ path: string; original?: string; proposed: string }>
  ) => Promise<void>
}

let runtime: ClineRuntime | null = null

export function getClineRuntime(): ClineRuntime | null {
  return runtime
}

export function setClineRuntime(next: ClineRuntime | null) {
  runtime = next
}

export function createClineRuntime(
  ctx: ExtensionContext,
  client: ClineSidecarClient
): ClineRuntime {
  return {
    ctx,
    client,
    async mirrorCommand(command) {
      const project = ctx.workspace.getProject()
      if (!project) return
      try {
        const terminal = await ctx.terminal.createTerminal({
          name: 'Cline',
          cwd: project.rootPath,
        })
        terminal.show(true)
        terminal.sendText(command, true)
      } catch {
        ctx.output.createOutputChannel('Cline').appendLine(`$ ${command}`)
      }
    },
    async openReviewFiles(files) {
      for (const file of files) {
        let original = file.original ?? ''
        if (!original) {
          const absolute = ctx.project.resolveRelativePath(file.path)
          if (absolute && (await ctx.fs.exists(absolute))) {
            original = await ctx.fs.readTextFile(absolute)
          }
        }
        const uri = createUri(`cline-review://${file.path}`)
        await ctx.window.openEditor(uri, {
          editorId: REVIEW_EDITOR_ID,
          content: JSON.stringify({
            path: file.path,
            original,
            proposed: file.proposed,
          }),
          label: `Review: ${file.path}`,
          preview: true,
        })
      }
    },
    async handleHostTool(message) {
      try {
        const result = await runHostTool(ctx, message.name, message.args)
        client.send({
          type: 'toolResult',
          requestId: message.requestId,
          ok: true,
          result,
        })
      } catch (error) {
        client.send({
          type: 'toolResult',
          requestId: message.requestId,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    },
  }
}

async function runHostTool(
  ctx: ExtensionContext,
  name: string,
  args: Record<string, unknown>
): Promise<unknown> {
  switch (name) {
    case 'validateFiles': {
      const rawFiles = args.files
      if (!Array.isArray(rawFiles)) return []
      const requests = rawFiles.flatMap((entry) => {
        if (!entry || typeof entry !== 'object') return []
        const record = entry as Record<string, unknown>
        const path = typeof record.path === 'string' ? record.path : ''
        const content = typeof record.content === 'string' ? record.content : ''
        if (!path) return []
        return [{ path, content }]
      })
      return ctx.fileValidation.validateFiles(requests)
    }
    case 'diagnostics': {
      const path = String(args.path ?? '')
      const absolute = ctx.project.resolveRelativePath(path) ?? path
      const uri = createUri(absolute)
      return ctx.lsp.getDiagnostics(uri, '4d')
    }
    case 'openFile': {
      const path = String(args.path ?? '')
      const absolute = ctx.project.resolveRelativePath(path) ?? path
      await ctx.commands.executeCommand('4d.explorer.openFile', absolute)
      return { ok: true }
    }
    case 'reveal': {
      const path = String(args.path ?? '')
      await ctx.commands.executeCommand('4d.explorer.reveal', path)
      return { ok: true }
    }
    case 'gitStatus': {
      return ctx.commands.executeCommand('4d.git.refresh')
    }
    case 'structureSummary': {
      const info = ctx.project.getInfo()
      return {
        name: info?.name ?? null,
        rootPath: info?.rootPath ?? null,
        sourcesPath: info?.sourcesPath ?? null,
      }
    }
    case 'formatMethod': {
      const path = String(args.path ?? '')
      await ctx.commands.executeCommand('4d.method.format', path)
      return { ok: true }
    }
    default:
      throw new Error(`Unknown host tool: ${name}`)
  }
}

export function ClineSettingsSection({ extensionId }: { extensionId: string }) {
  return <ConfigurationForm extensionId={extensionId} />
}

export function normalizeClineProviderId(provider: string | undefined): string {
  const normalized = (provider ?? 'anthropic').trim().toLowerCase()
  if (normalized === 'openai') return 'openai-native'
  if (normalized === 'openai-native' || normalized === 'openrouter' || normalized === 'anthropic') {
    return normalized
  }
  return provider?.trim() || 'anthropic'
}

export function readClineConfig() {
  const routingRaw = configurationStore.get<string>(`${EXT_ID}.routing`) ?? 'auto'
  const routing =
    routingRaw === 'alwaysStrong' ||
    routingRaw === 'alwaysFast' ||
    routingRaw === 'auto' ||
    routingRaw === 'fixed'
      ? routingRaw
      : 'auto'
  return {
    provider: normalizeClineProviderId(configurationStore.get<string>(`${EXT_ID}.provider`)),
    model: configurationStore.get<string>(`${EXT_ID}.model`) ?? 'claude-sonnet-4-6',
    apiKey: configurationStore.get<string>(`${EXT_ID}.apiKey`) ?? '',
    fastModel: configurationStore.get<string>(`${EXT_ID}.fastModel`) ?? '',
    routing: routing as 'auto' | 'alwaysStrong' | 'alwaysFast' | 'fixed',
    compaction: configurationStore.get<boolean>(`${EXT_ID}.compaction`) ?? true,
    showCost: configurationStore.get<boolean>(`${EXT_ID}.showCost`) ?? true,
  }
}
