import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import { create4dLspProvider } from './create-4d-lsp-provider'

export const contributes: ExtensionManifest = {
  id: '4d.lsp',
  displayName: '4D Language Server',
  contributes: {
    languageServers: [
      {
        id: '4d.tool4d',
        languages: ['4d'],
        label: '4D Language Server (tool4d)',
      },
    ],
  },
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  ctx.subscriptions.push(ctx.lsp.registerProvider(create4dLspProvider(ctx)))
}

export function deactivate(): void {}
