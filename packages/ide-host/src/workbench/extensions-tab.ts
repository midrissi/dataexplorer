/** Stable virtual path for the Extensions manager editor tab. */
export const EXTENSIONS_TAB_PATH = '/4d-ide/Extensions'

/** Built-in editor contribution id for {@link ExtensionManagerSettings}. */
export const EXTENSIONS_EDITOR_ID = 'workbench.extensions'

export function isExtensionsTabPath(path: string): boolean {
  return path === EXTENSIONS_TAB_PATH
}
