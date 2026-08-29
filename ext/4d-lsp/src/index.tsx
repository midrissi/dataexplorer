import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import { ConfigurationForm, configurationStore, Tool4dSessionsSettings } from '@4d/ide-host'
import readme from '../README.md?raw'
import { create4dLspProvider } from './create-4d-lsp-provider'

export const contributes: ExtensionManifest = {
  id: '4d.lsp',
  displayName: '4D Language Server',
  description: 'Connects the IDE to tool4d for IntelliSense and diagnostics.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'server',
  readme,
  contributes: {
    languageServers: [
      {
        id: '4d.tool4d',
        languages: ['4d'],
        label: '4D Language Server (tool4d)',
      },
    ],
    settings: [
      {
        id: '4d.lsp.tool4d',
        title: 'tool4d',
        description: 'Binary path and language server processes',
        order: 20,
      },
    ],
    configuration: {
      title: 'Language Server',
      properties: {
        tool4dPath: {
          type: 'string',
          default: '',
          description: 'Custom path to tool4d or tool4d.app (leave empty for auto-discovery)',
          order: 0,
          editor: 'executable-path',
        },
        autoStartLsp: {
          type: 'boolean',
          default: true,
          description: 'Start the language server when a project is opened',
          order: 1,
        },
        outputVerbosity: {
          type: 'string',
          enum: ['off', 'info', 'verbose', 'trace'],
          enumLabels: ['Off', 'Info', 'Verbose', 'Trace'],
          default: 'info',
          description: 'How much LSP traffic is written to the Output panel',
          order: 10,
        },
      },
    },
  },
}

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

export async function activate(ctx: ExtensionContext): Promise<void> {
  migrateLegacyPreferences()
  ctx.settings.registerSection('4d.lsp.tool4d', () => <Tool4dSettings />)
  ctx.subscriptions.push(ctx.lsp.registerProvider(create4dLspProvider(ctx)))
}

export function deactivate(): void {}
