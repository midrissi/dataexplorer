import { useCallback, useEffect } from 'react'
import { useIdeTheme } from '../providers/theme-provider'
import { activeEditorHasDocumentHistory } from '../services/document-history-ops'
import { listContributedKeybindings, matchKeybinding } from '../services/keybinding-registry'
import type { PaletteMode } from '../workbench/command-palette'
import { useTerminalStore } from '../workbench/terminal/terminal-store'
import { getTerminalXtermHost } from '../workbench/terminal/terminal-xterm-host'
import { useWorkbenchStore } from '../workbench/workbench-store'

function isModKey(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey
}

function isMacPlatform(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
}

function isTerminalFocused(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return Boolean(target.closest('.xterm') || target.closest('[data-terminal-session]'))
}

export function useIdeShortcuts(options: {
  onOpenPalette: (mode?: PaletteMode) => void
  onOpenProject: () => void
  onSaveAll: () => void
  onSaveActive?: () => void
  onCloseActiveTab?: () => void
  onUndo?: () => void
  onRedo?: () => void
}) {
  const { toggleTheme } = useIdeTheme()
  const closeTab = useWorkbenchStore((s) => s.closeTab)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const tabs = useWorkbenchStore((s) => s.tabs)
  const setActiveTab = useWorkbenchStore((s) => s.setActiveTab)
  const togglePanel = useWorkbenchStore((s) => s.togglePanel)
  const manifests = useWorkbenchStore((s) => s.manifests)

  const togglePinTab = useWorkbenchStore((s) => s.togglePinTab)

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const terminalFocused = isTerminalFocused(event.target)

      // Ctrl/Cmd+` toggles the Terminal panel (works even while xterm is focused).
      if (
        isModKey(event) &&
        !event.shiftKey &&
        !event.altKey &&
        (event.key === '`' || event.code === 'Backquote')
      ) {
        event.preventDefault()
        event.stopPropagation()
        void useWorkbenchStore.getState().executeCommand('workbench.toggleTerminal')
        return
      }

      // Mod+J still toggles the bottom panel while a terminal has focus.
      if (
        terminalFocused &&
        isModKey(event) &&
        event.key.toLowerCase() === 'j' &&
        !event.shiftKey
      ) {
        event.preventDefault()
        togglePanel()
        return
      }

      // Mod+L with a terminal selection → add selection to Cline chat (VS Code-style).
      // Only when text is selected so Ctrl+L can still clear the shell on Win/Linux.
      if (
        terminalFocused &&
        isModKey(event) &&
        event.key.toLowerCase() === 'l' &&
        !event.shiftKey &&
        !event.altKey
      ) {
        const sessionId = useTerminalStore.getState().activeSessionId
        const host = sessionId ? getTerminalXtermHost(sessionId) : null
        const selection = host?.getSelection() ?? ''
        if (selection.trim()) {
          event.preventDefault()
          event.stopPropagation()
          void useWorkbenchStore
            .getState()
            .executeCommand('user.cline.addToChat', selection)
            .catch(() => {
              // Cline may be disabled / not registered.
            })
          return
        }
      }

      // Do not steal keystrokes meant for the shell.
      if (terminalFocused) return

      if (event.key === 'F1') {
        event.preventDefault()
        event.stopPropagation()
        options.onOpenPalette('commands')
        return
      }

      const isMac = isMacPlatform()
      const contributed = listContributedKeybindings(manifests)
      for (const binding of contributed) {
        if (!matchKeybinding(event, binding, isMac)) continue
        event.preventDefault()
        event.stopPropagation()
        void useWorkbenchStore.getState().executeCommand(binding.command)
        return
      }

      if (!isModKey(event)) {
        // VS Code / Visual Studio: Alt+← / Alt+→ navigate history (Windows default).
        if (event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
          if (event.key === 'ArrowLeft') {
            event.preventDefault()
            void useWorkbenchStore.getState().executeCommand('workbench.navigateBack')
            return
          }
          if (event.key === 'ArrowRight') {
            event.preventDefault()
            void useWorkbenchStore.getState().executeCommand('workbench.navigateForward')
            return
          }
        }
        return
      }

      const key = event.key.toLowerCase()

      // Custom UI editors with documentHistory — do not steal Monaco's native undo.
      if (key === 'z' && activeEditorHasDocumentHistory()) {
        event.preventDefault()
        event.stopPropagation()
        if (event.shiftKey) {
          options.onRedo?.()
        } else {
          options.onUndo?.()
        }
        return
      }

      if (key === 'y' && !event.shiftKey && activeEditorHasDocumentHistory()) {
        event.preventDefault()
        event.stopPropagation()
        options.onRedo?.()
        return
      }

      if (key === 'k' && !event.shiftKey) {
        event.preventDefault()
        options.onOpenPalette('home')
        return
      }

      if (key === 'p' && event.shiftKey) {
        event.preventDefault()
        options.onOpenPalette('commands')
        return
      }

      if (key === 'p' && !event.shiftKey && !event.altKey) {
        event.preventDefault()
        options.onOpenPalette('files')
        return
      }

      if (key === '\\' || event.code === 'Backslash') {
        event.preventDefault()
        useWorkbenchStore.getState().splitEditorRight()
        return
      }

      if (key === 's' && event.shiftKey) {
        event.preventDefault()
        options.onSaveAll()
        return
      }

      if (key === 's' && !event.shiftKey) {
        event.preventDefault()
        options.onSaveActive?.()
        return
      }

      if (key === 'o' && !event.shiftKey) {
        event.preventDefault()
        options.onOpenProject()
        return
      }

      if (key === 'w') {
        event.preventDefault()
        event.stopPropagation()
        if (options.onCloseActiveTab) {
          options.onCloseActiveTab()
          return
        }
        const active = tabs.find((t) => t.uri.path === activeTabUri)
        if (active && !active.isPinned) closeTab(active.uri)
        return
      }

      if (key === '-' || key === '_') {
        event.preventDefault()
        if (event.shiftKey) {
          void useWorkbenchStore.getState().executeCommand('workbench.navigateForward')
        } else {
          void useWorkbenchStore.getState().executeCommand('workbench.navigateBack')
        }
        return
      }

      if (key === 'j') {
        event.preventDefault()
        togglePanel()
        return
      }

      if (key === 'l' && event.shiftKey) {
        event.preventDefault()
        toggleTheme()
        return
      }

      if (key === 'r' && event.shiftKey) {
        event.preventDefault()
        void useWorkbenchStore.getState().executeCommand('workbench.reload')
        return
      }

      if (key === 'p' && event.altKey) {
        event.preventDefault()
        const active = tabs.find((item) => item.uri.path === activeTabUri)
        if (active) togglePinTab(active.uri)
        return
      }

      if (key === 'tab') {
        event.preventDefault()
        if (tabs.length < 2) return
        const index = tabs.findIndex((t) => t.uri.path === activeTabUri)
        const next = event.shiftKey
          ? tabs[(index - 1 + tabs.length) % tabs.length]
          : tabs[(index + 1) % tabs.length]
        if (next) setActiveTab(next.uri)
      }
    },
    [
      closeTab,
      activeTabUri,
      tabs,
      setActiveTab,
      togglePanel,
      toggleTheme,
      togglePinTab,
      manifests,
      options,
    ]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [handleKeyDown])
}
