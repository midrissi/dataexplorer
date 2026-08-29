import type { Disposable, ExtensionContext } from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import { ConfigurationForm, configurationStore, Tool4dSessionsSettings } from '@4d/ide-host'
import { create4dLspProvider } from './create-4d-lsp-provider'

export { contributes } from './manifest'

const TOOL4D_STATUS_ID = '4d.lsp.tool4d'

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
  return (
    <div className="space-y-10">
      <ConfigurationForm
        extensionId="4d.lsp"
        title="tool4d"
        includeKeys={['tool4dPath', 'autoStartLsp']}
      />
      <Tool4dSessionsSettings />
    </div>
  )
}

function publishTool4dStatus(ctx: ExtensionContext): Disposable {
  let item: Disposable | undefined

  const set = (text: string, severity: 'default' | 'warning' = 'default', tooltip?: string) => {
    item?.dispose()
    item = ctx.window.setStatusBarItem(TOOL4D_STATUS_ID, text, {
      alignment: 'right',
      priority: 100,
      severity,
      tooltip,
    })
  }

  const refresh = async () => {
    const configured = configurationStore.get<string>('4d.lsp.tool4dPath')?.trim()
    if (configured) {
      const valid = await ctx.env.validateTool4dPath(configured)
      set(
        valid ? `tool4d: ${configured}` : 'tool4d: invalid path',
        valid ? 'default' : 'warning',
        configured
      )
      return
    }

    const result = await ctx.env.discoverTool4d()
    if (result.path) {
      set(`tool4d: ${result.version ?? 'ready'}`, 'default', result.path)
      return
    }
    set('tool4d: not found', 'warning')
  }

  void refresh()
  const unsubscribe = configurationStore.onDidChangeConfiguration((event) => {
    if (event.key === '4d.lsp.tool4dPath') void refresh()
  })

  return toDisposable(() => {
    unsubscribe()
    item?.dispose()
  })
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  migrateLegacyPreferences()
  ctx.settings.registerSection('4d.lsp.tool4d', () => <Tool4dSettings />)
  ctx.subscriptions.push(publishTool4dStatus(ctx))
  ctx.subscriptions.push(ctx.lsp.registerProvider(create4dLspProvider(ctx)))
}

export function deactivate(): void {}
