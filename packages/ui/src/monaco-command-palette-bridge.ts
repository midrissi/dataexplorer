import type * as Monaco from 'monaco-editor'
import { CODE_EDITOR_COMMAND_PALETTE_EVENT } from './code-editor-events'

export { CODE_EDITOR_COMMAND_PALETTE_EVENT } from './code-editor-events'

const QUICK_COMMAND_ID = 'editor.action.quickCommand'

type Runnable = { run: (...args: never[]) => unknown }

let gotoLinePatched = false

export function wrapCommandRun(target: Runnable, onOpen: () => boolean): void {
  const originalRun = target.run
  target.run = function (this: unknown, ...args: never[]) {
    if (onOpen()) return
    return originalRun.apply(this, args)
  }
}

function patchGotoLineAction(onOpen: () => boolean): void {
  void import(
    'monaco-editor/esm/vs/editor/standalone/browser/quickAccess/standaloneCommandsQuickAccess.js'
  )
    .then((mod) => {
      const GotoLineAction = (mod as { GotoLineAction?: { prototype: Runnable } }).GotoLineAction
      if (GotoLineAction?.prototype) wrapCommandRun(GotoLineAction.prototype, onOpen)
    })
    .catch(() => {
      /* bun tests and some bundlers never load this Monaco path */
    })
}

/**
 * Route Monaco's F1 / context-menu "Command Palette" through `onOpen`.
 * Return true to swallow the built-in quick-command overlay.
 */
export function installMonacoCommandPaletteBridge(
  editor: Monaco.editor.IStandaloneCodeEditor,
  _monaco: typeof Monaco,
  onOpen: () => boolean
): void {
  const action = editor.getAction(QUICK_COMMAND_ID)
  if (action) wrapCommandRun(action, onOpen)

  if (gotoLinePatched) return
  gotoLinePatched = true
  patchGotoLineAction(onOpen)
}

export function dispatchCodeEditorCommandPalette(): boolean {
  const event = new CustomEvent(CODE_EDITOR_COMMAND_PALETTE_EVENT, {
    cancelable: true,
    bubbles: true,
  })
  window.dispatchEvent(event)
  return event.defaultPrevented
}
