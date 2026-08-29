import { describe, expect, test } from 'bun:test'
import {
  CODE_EDITOR_COMMAND_PALETTE_EVENT,
  dispatchCodeEditorCommandPalette,
  wrapCommandRun,
} from './monaco-command-palette-bridge'

if (typeof globalThis.window === 'undefined') {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: globalThis,
  })
}

describe('wrapCommandRun', () => {
  test('skips the original run when onOpen returns true', () => {
    let originalRan = false
    const action = {
      run: () => {
        originalRan = true
      },
    }
    wrapCommandRun(action, () => true)
    action.run()
    expect(originalRan).toBe(false)
  })

  test('falls back to the original run when onOpen returns false', () => {
    let originalRan = false
    const action = {
      run: () => {
        originalRan = true
      },
    }
    wrapCommandRun(action, () => false)
    action.run()
    expect(originalRan).toBe(true)
  })
})

describe('dispatchCodeEditorCommandPalette', () => {
  test('returns true when a listener preventDefault()s', () => {
    const handler = (event: Event) => event.preventDefault()
    window.addEventListener(CODE_EDITOR_COMMAND_PALETTE_EVENT, handler)
    expect(dispatchCodeEditorCommandPalette()).toBe(true)
    window.removeEventListener(CODE_EDITOR_COMMAND_PALETTE_EVENT, handler)
  })

  test('returns false when nobody handles the event', () => {
    expect(dispatchCodeEditorCommandPalette()).toBe(false)
  })
})
