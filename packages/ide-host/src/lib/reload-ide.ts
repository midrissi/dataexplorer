/** Reload the IDE shell (webview / browser window). */
import { markPreserveLspOnReload } from './preserve-lsp-on-reload'

export function reloadIde(): void {
  markPreserveLspOnReload()
  window.location.reload()
}

export {
  clearPreserveLspOnReload,
  markPreserveLspOnReload,
  shouldPreserveLspOnUnload,
} from './preserve-lsp-on-reload'
