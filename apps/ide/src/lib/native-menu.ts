const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export const IDE_CLOSE_ACTIVE_TAB_EVENT = 'ide://close-active-tab'

export type IdeNativeMenuLabels = {
  file: string
  window: string
  closeTab: string
  closeWindow: string
}

const CLOSE_TAB_ID = 'ide-close-active-tab'
const CLOSE_WINDOW_ID = 'ide-close-window'
const CLOSE_TAB_ACCELERATOR = 'CmdOrCtrl+W'
const CLOSE_WINDOW_ACCELERATOR = 'CmdOrCtrl+Shift+W'

let setupPromise: Promise<void> | null = null
let lastSignature: string | null = null

function isMacOS(): boolean {
  return navigator.userAgent.toLowerCase().includes('mac')
}

function emitCloseActiveTab(): void {
  window.dispatchEvent(new CustomEvent(IDE_CLOSE_ACTIVE_TAB_EVENT))
}

async function closeMainWindow(): Promise<void> {
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  await getCurrentWindow().close()
}

async function findSubmenuByLabels(
  menu: Awaited<ReturnType<typeof import('@tauri-apps/api/menu')['Menu']['default']>>,
  labels: string[]
) {
  const wanted = new Set(labels.map((label) => label.trim().toLowerCase()))
  const items = await menu.items()
  for (const item of items) {
    if (item.kind !== 'Submenu') continue
    const submenu = item as Awaited<
      ReturnType<typeof import('@tauri-apps/api/menu')['Submenu']['new']>
    >
    const text = (await submenu.text()).trim().toLowerCase()
    if (wanted.has(text)) return submenu
  }
  return null
}

async function removeNativeCloseWindowItems(
  submenu: Awaited<ReturnType<typeof import('@tauri-apps/api/menu')['Submenu']['new']>>
) {
  const items = await submenu.items()
  for (const item of items) {
    if (item.id === CLOSE_TAB_ID || item.id === CLOSE_WINDOW_ID) {
      await submenu.remove(item)
      continue
    }
    if (item.kind !== 'Predefined') continue
    try {
      const text = (await (item as { text: () => Promise<string> }).text()).trim().toLowerCase()
      // Default macOS / Tauri “Close” / “Close Window” (and common locales).
      if (
        text === 'close' ||
        text.startsWith('close ') ||
        text.startsWith('fermer') ||
        text.includes('schließen') ||
        text.startsWith('chiudi') ||
        text.startsWith('cerrar') ||
        text.startsWith('sluiten')
      ) {
        await submenu.remove(item)
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Rebind ⌘/Ctrl+W to close the active editor tab (VS Code-style).
 * Native Close Window moves to ⌘/Ctrl+Shift+W so 4D Code is not closed by accident.
 */
export async function setupIdeNativeMenu(labels: IdeNativeMenuLabels): Promise<void> {
  if (!isTauri) return

  const signature = JSON.stringify(labels)
  if (setupPromise && signature === lastSignature) return setupPromise
  lastSignature = signature

  setupPromise = (async () => {
    const { Menu, MenuItem, Submenu } = await import('@tauri-apps/api/menu')
    const menu = await Menu.default()

    const closeTabItem = await MenuItem.new({
      id: CLOSE_TAB_ID,
      text: labels.closeTab,
      accelerator: CLOSE_TAB_ACCELERATOR,
      action: () => {
        emitCloseActiveTab()
      },
    })

    const closeWindowItem = await MenuItem.new({
      id: CLOSE_WINDOW_ID,
      text: labels.closeWindow,
      accelerator: CLOSE_WINDOW_ACCELERATOR,
      action: () => {
        void closeMainWindow()
      },
    })

    // Strip OS “Close Window” (⌘W) from Window menu so our Close Tab can own ⌘W.
    const windowSubmenu = await findSubmenuByLabels(menu, [
      labels.window,
      'Window',
      'Fenêtre',
      'Fenster',
      'Finestra',
      'Ventana',
      'Venster',
    ])
    if (windowSubmenu) {
      await removeNativeCloseWindowItems(windowSubmenu)
      await windowSubmenu.prepend(closeWindowItem)
    }

    let fileSubmenu = await findSubmenuByLabels(menu, [
      labels.file,
      'File',
      'Fichier',
      'Datei',
      'File',
      'Archivo',
      'Bestand',
    ])
    if (fileSubmenu) {
      await removeNativeCloseWindowItems(fileSubmenu)
      // Remove prior Close Tab inserts on re-setup.
      const fileItems = await fileSubmenu.items()
      for (const item of fileItems) {
        if (item.id === CLOSE_TAB_ID || item.id === CLOSE_WINDOW_ID) {
          await fileSubmenu.remove(item)
        }
      }
      await fileSubmenu.prepend(closeTabItem)
      if (!windowSubmenu) {
        await fileSubmenu.insert(closeWindowItem, 1)
      }
    } else {
      fileSubmenu = await Submenu.new({
        id: 'ide-file-menu',
        text: labels.file,
        items: windowSubmenu ? [closeTabItem] : [closeTabItem, closeWindowItem],
      })
      const insertAt = isMacOS() ? 1 : 0
      await menu.insert(fileSubmenu, Math.min(insertAt, (await menu.items()).length))
    }

    await menu.setAsAppMenu()
  })().catch((error) => {
    console.error('[ide] failed to set up native menu:', error)
    lastSignature = null
  })

  return setupPromise
}

export function onIdeCloseActiveTab(handler: () => void): () => void {
  const listener = () => handler()
  window.addEventListener(IDE_CLOSE_ACTIVE_TAB_EVENT, listener)
  return () => window.removeEventListener(IDE_CLOSE_ACTIVE_TAB_EVENT, listener)
}
