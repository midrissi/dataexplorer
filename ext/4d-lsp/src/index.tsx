import type { ExtensionContext } from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import {
  ConfigurationForm,
  configurationStore,
  Tool4dSessionsSettings,
  useIdeTranslation,
  useWorkbenchStore,
} from '@4d/ide-host'
import { create4dLspProvider } from './create-4d-lsp-provider'
import { LspStatusIndicator } from './lsp-status-indicator'
import { getLspStatus, patchLspStatus } from './lsp-status-store'
import { registerLspAiPack } from './register-ai-pack'

export { contributes } from './manifest'

const LSP_STATUS_ID = '4d.lsp'
const TOOL4D_SETTINGS_SECTION = '4d.lsp.tool4d'
const OPEN_TOOL4D_SETTINGS = '4d.lsp.openTool4dSettings'
const START_TOOL4D_SESSION = '4d.lsp.startSession'
const PICK_TOOL4D_PATH = '4d.lsp.pickTool4dPath'

function migrateLegacyPreferences(): void {
  try {
    const raw = localStorage.getItem('4d-ide:configuration')
    if (!raw) return
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const migrations: Array<[from: string, to: string]> = [
      ['4d.preferences.tool4dPath', '4d.lsp.tool4dPath'],
      ['4d.preferences.autoStartLsp', '4d.lsp.autoStartLsp'],
    ]
    for (const [from, to] of migrations) {
      if (!(from in parsed) || to in parsed) continue
      void configurationStore.update(to, parsed[from])
    }
  } catch {
    /* ignore */
  }
}

function Tool4dSettings() {
  const { t } = useIdeTranslation()
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{t('tool4d.sessionsTitle')}</h2>
        <p className="text-muted-foreground mt-1 max-w-xl text-sm leading-relaxed">
          {t('tool4d.sessionsDescription')}
        </p>
      </div>
      <ConfigurationForm
        extensionId="4d.lsp"
        showHeading={false}
        includeKeys={['tool4dPath', 'autoStartLsp']}
      />
      <Tool4dSessionsSettings showHeading={false} />
    </div>
  )
}

function publishTool4dPath(
  ctx: ExtensionContext,
  options: { onPathReady?: () => void | Promise<void> }
) {
  const refresh = async (opts?: { startIfReady?: boolean }) => {
    const configured = configurationStore.get<string>('4d.lsp.tool4dPath')?.trim()
    if (configured) {
      const valid = await ctx.env.validateTool4dPath(configured)
      patchLspStatus({
        tool4dPath: configured,
        tool4dOk: valid,
        tool4dVersion: null,
      })
      if (valid && opts?.startIfReady) await options.onPathReady?.()
      return
    }

    const result = await ctx.env.discoverTool4d()
    if (result.path) {
      patchLspStatus({
        tool4dPath: result.path,
        tool4dOk: true,
        tool4dVersion: result.version ?? null,
      })
      if (opts?.startIfReady) await options.onPathReady?.()
      return
    }
    patchLspStatus({
      tool4dPath: null,
      tool4dOk: false,
      tool4dVersion: null,
    })
  }

  void refresh()
  return configurationStore.onDidChangeConfiguration((event) => {
    if (event.key === '4d.lsp.tool4dPath') void refresh({ startIfReady: true })
  })
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  registerLspAiPack(ctx)
  migrateLegacyPreferences()
  ctx.settings.registerSection(TOOL4D_SETTINGS_SECTION, () => <Tool4dSettings />)
  ctx.subscriptions.push(
    ctx.commands.registerCommand(OPEN_TOOL4D_SETTINGS, () => {
      void useWorkbenchStore
        .getState()
        .executeCommand('4d.preferences.open', TOOL4D_SETTINGS_SECTION)
    })
  )
  ctx.subscriptions.push(
    ctx.window.registerStatusBarItem(LSP_STATUS_ID, LspStatusIndicator, {
      alignment: 'right',
      priority: 100,
    })
  )
  const { provider, startSession } = create4dLspProvider(ctx)

  const tryStartAfterTool4dReady = async () => {
    if (!ctx.workspace.getProject()) return
    const status = getLspStatus()
    if (!status.tool4dOk) return
    if (status.connection === 'connected' || status.connection === 'connecting') return
    useWorkbenchStore.getState().dismissToast('4d.lsp.tool4d-missing')
    await startSession()
  }

  ctx.subscriptions.push(
    ctx.commands.registerCommand(PICK_TOOL4D_PATH, async () => {
      const path = await ctx.env.pickTool4dFile()
      if (!path) return
      const valid = await ctx.env.validateTool4dPath(path)
      if (!valid) {
        ctx.window.showErrorMessage(ctx.i18n.t('toast.invalidTool4d'))
        return
      }
      patchLspStatus({
        tool4dPath: path,
        tool4dOk: true,
        tool4dVersion: null,
      })
      await configurationStore.update('4d.lsp.tool4dPath', path)
      await tryStartAfterTool4dReady()
    })
  )

  ctx.subscriptions.push(
    toDisposable(publishTool4dPath(ctx, { onPathReady: tryStartAfterTool4dReady }))
  )
  ctx.subscriptions.push(ctx.commands.registerCommand(START_TOOL4D_SESSION, () => startSession()))
  ctx.subscriptions.push(ctx.lsp.registerProvider(provider))
}

export function deactivate(): void {}
