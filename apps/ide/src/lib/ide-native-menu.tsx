import { useIdeTranslation, useWorkbenchStore } from '@4d/ide-host'
import { useEffect } from 'react'
import {
  onIdeCloseActiveTab,
  setIdeNativeMenuReloadHandler,
  setupIdeNativeMenu,
} from './native-menu'
import { bindDesktopZoomInput, restoreDesktopZoom } from './zoom'

/** Installs native menus (File / View / Help) and zoom + close-tab wiring. */
export function IdeNativeMenu() {
  const { t, locale } = useIdeTranslation()

  useEffect(() => {
    void locale
    // Short macOS app-menu name (like VS Code → "Code"), not "IDE".
    const shortName = 'Code'
    void setupIdeNativeMenu({
      appName: shortName,
      file: t('workbench.fileMenu'),
      window: t('workbench.windowMenu'),
      view: t('workbench.viewMenu'),
      help: t('workbench.helpMenu'),
      closeTab: t('workbench.closeTab'),
      closeWindow: t('workbench.closeWindow'),
      about: t('workbench.about'),
      reload: t('workbench.reload'),
      zoomIn: t('workbench.zoomIn'),
      zoomOut: t('workbench.zoomOut'),
      actualSize: t('workbench.actualSize'),
      services: t('workbench.services'),
      hide: t('workbench.hide'),
      hideOthers: t('workbench.hideOthers'),
      showAll: t('workbench.showAll'),
      quit: t('workbench.quit'),
    })
  }, [t, locale])

  useEffect(() => {
    setIdeNativeMenuReloadHandler(() => {
      void useWorkbenchStore.getState().executeCommand('workbench.reload')
    })
    return () => setIdeNativeMenuReloadHandler(null)
  }, [])

  useEffect(() => {
    return onIdeCloseActiveTab(() => {
      void useWorkbenchStore.getState().executeCommand('workbench.closeTab')
    })
  }, [])

  useEffect(() => {
    void restoreDesktopZoom()
    return bindDesktopZoomInput()
  }, [])

  // WKWebView/Chromium still treat ⌘R / Ctrl+R as "reload page". Cancel that default
  // without running workbench.reload — app reload is ⇧⌘R / Ctrl+Shift+R, and Ctrl+R
  // must reach the integrated terminal (shell reverse-i-search).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return
      if (event.altKey || event.shiftKey) return
      if (event.key.toLowerCase() !== 'r') return
      if (!(event.metaKey || event.ctrlKey)) return

      const inTerminal =
        event.target instanceof Element &&
        Boolean(event.target.closest('.xterm') || event.target.closest('[data-terminal-session]'))

      if (event.metaKey) {
        // macOS webview accelerator — always suppress page reload.
        event.preventDefault()
        return
      }

      // Ctrl+R: allow through when a terminal has focus; otherwise block browser reload.
      if (!inTerminal) {
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  return null
}
