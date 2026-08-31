import type { ExtensionContext } from '@4d/ide-extension-api'

export { contributes } from './manifest'

export async function activate(_ctx: ExtensionContext): Promise<void> {}

export function deactivate(): void {}
