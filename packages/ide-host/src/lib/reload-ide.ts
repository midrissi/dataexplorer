/** Reload the 4D Code shell (webview / browser window). */

import { flushPendingProjectSession } from '../services/workbench-session-store'
import { flushTerminalSnapshot } from '../workbench/terminal'
import { markPreserveLspOnReload } from './preserve-lsp-on-reload'

export function reloadIde(): void {
  flushPendingProjectSession()
  flushTerminalSnapshot()
  markPreserveLspOnReload()
  window.location.reload()
}

export {
  clearPreserveLspOnReload,
  markPreserveLspOnReload,
  shouldPreserveLspOnUnload,
} from './preserve-lsp-on-reload'
