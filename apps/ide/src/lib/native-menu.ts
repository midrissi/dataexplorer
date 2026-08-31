import { emitOpenAboutDialog } from './about-dialog'
import {
  applyDesktopZoomAction,
  ZOOM_IN_ITEM_ID,
  ZOOM_OUT_ITEM_ID,
  ZOOM_RESET_ITEM_ID,
} from './zoom'

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export const IDE_CLOSE_ACTIVE_TAB_EVENT = 'ide://close-active-tab'

export type IdeNativeMenuLabels = {
  /** Short app name for the macOS app menu (e.g. "Code"). */
  appName: string
  file: string
  window: string
  view: string
  help: string
  closeTab: string
  closeWindow: string
  about: string
  reload: string
  zoomIn: string
  zoomOut: string
  actualSize: string
  services: string
  hide: string
  hideOthers: string
  showAll: string
  quit: string
}

const CLOSE_TAB_ID = 'ide-close-active-tab'
const CLOSE_WINDOW_ID = 'ide-close-window'
const ABOUT_ITEM_ID = 'open-about-dialog'
const RELOAD_ITEM_ID = 'reload-interface'
const CLOSE_TAB_ACCELERATOR = 'CmdOrCtrl+W'
const CLOSE_WINDOW_ACCELERATOR = 'CmdOrCtrl+Shift+W'
const ABOUT_ACCELERATOR = 'CmdOrCtrl+Shift+A'
/** Matches workbench ⇧⌘R / Ctrl+Shift+R — not CmdOrCtrl+R (shell reverse-i-search). */
const RELOAD_ACCELERATOR = 'CmdOrCtrl+Shift+R'
const ZOOM_IN_ACCELERATOR = 'CmdOrCtrl+Plus'
const ZOOM_OUT_ACCELERATOR = 'CmdOrCtrl+-'
const ZOOM_RESET_ACCELERATOR = 'CmdOrCtrl+0'
const VIEW_ITEM_IDS = [
  RELOAD_ITEM_ID,
  ZOOM_IN_ITEM_ID,
  ZOOM_OUT_ITEM_ID,
  ZOOM_RESET_ITEM_ID,
] as const

let setupPromise: Promise<void> | null = null
let lastSignature: string | null = null
let reloadHandler: (() => void) | null = null

export function setIdeNativeMenuReloadHandler(handler: (() => void) | null): void {
  reloadHandler = handler
}

function isMacOS(): boolean {
  return navigator.userAgent.toLowerCase().includes('mac')
}

function withAppName(template: string, appName: string): string {
  return template.replace(/\{appName\}/g, appName)
}

function emitCloseActiveTab(): void {
  window.dispatchEvent(new CustomEvent(IDE_CLOSE_ACTIVE_TAB_EVENT))
}

function emitReload(): void {
  reloadHandler?.()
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

async function removeExistingMenuItemsById(
  submenu: Awaited<ReturnType<typeof import('@tauri-apps/api/menu')['Submenu']['new']>>,
  ids: readonly string[]
) {
  const wanted = new Set(ids)
  const items = await submenu.items()
  for (const item of items) {
    if (wanted.has(item.id)) {
      await submenu.remove(item)
    }
  }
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

async function removeExistingAboutItems(
  helpSubmenu: Awaited<ReturnType<typeof import('@tauri-apps/api/menu')['Submenu']['new']>>,
  aboutText: string
) {
  const items = await helpSubmenu.items()
  const wanted = aboutText.trim().toLowerCase()
  for (const item of items) {
    if (item.id === ABOUT_ITEM_ID) {
      await helpSubmenu.remove(item)
      continue
    }
    if (item.kind !== 'MenuItem') continue
    try {
      const text = (await (item as { text: () => Promise<string> }).text()).trim().toLowerCase()
      if (text === wanted || text.startsWith('about ')) {
        await helpSubmenu.remove(item)
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Native menus: File (close tab), View (reload + zoom), Help (About), Window (close window).
 * macOS app menu uses the short name "Code" (not IDE).
 */
export async function setupIdeNativeMenu(labels: IdeNativeMenuLabels): Promise<void> {
  if (!isTauri) return

  const signature = JSON.stringify(labels)
  if (setupPromise && signature === lastSignature) return setupPromise
  lastSignature = signature

  setupPromise = (async () => {
    const { Menu, MenuItem, Submenu } = await import('@tauri-apps/api/menu')
    const menu = await Menu.default()
    const aboutText = withAppName(labels.about, labels.appName)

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

    const aboutItem = await MenuItem.new({
      id: ABOUT_ITEM_ID,
      text: aboutText,
      accelerator: ABOUT_ACCELERATOR,
      action: () => {
        emitOpenAboutDialog()
      },
    })

    const reloadItem = await MenuItem.new({
      id: RELOAD_ITEM_ID,
      text: labels.reload,
      accelerator: RELOAD_ACCELERATOR,
      action: () => {
        emitReload()
      },
    })

    const zoomInItem = await MenuItem.new({
      id: ZOOM_IN_ITEM_ID,
      text: labels.zoomIn,
      accelerator: ZOOM_IN_ACCELERATOR,
      action: () => {
        void applyDesktopZoomAction('in')
      },
    })
    const zoomOutItem = await MenuItem.new({
      id: ZOOM_OUT_ITEM_ID,
      text: labels.zoomOut,
      accelerator: ZOOM_OUT_ACCELERATOR,
      action: () => {
        void applyDesktopZoomAction('out')
      },
    })
    const zoomResetItem = await MenuItem.new({
      id: ZOOM_RESET_ITEM_ID,
      text: labels.actualSize,
      accelerator: ZOOM_RESET_ACCELERATOR,
      action: () => {
        void applyDesktopZoomAction('reset')
      },
    })

    if (isMacOS()) {
      try {
        const appSubmenu = await Submenu.new({
          id: 'app-menu',
          text: labels.appName,
          items: [
            { item: 'Services', text: labels.services },
            { item: 'Separator' },
            { item: 'Hide', text: withAppName(labels.hide, labels.appName) },
            { item: 'HideOthers', text: labels.hideOthers },
            { item: 'ShowAll', text: labels.showAll },
            { item: 'Separator' },
            { item: 'Quit', text: withAppName(labels.quit, labels.appName) },
          ],
        })
        await menu.removeAt(0)
        await menu.insert(appSubmenu, 0)
      } catch (err) {
        console.error('[ide] failed to customize app submenu:', err)
      }
    }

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
      'Archivo',
      'Bestand',
    ])
    if (fileSubmenu) {
      await removeNativeCloseWindowItems(fileSubmenu)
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

    try {
      let viewSubmenu = await findSubmenuByLabels(menu, [
        labels.view,
        'View',
        'Affichage',
        'Ansicht',
        'Vista',
        'Visualizza',
        'Weergave',
      ])
      if (viewSubmenu) {
        await removeExistingMenuItemsById(viewSubmenu, VIEW_ITEM_IDS)
        await viewSubmenu.prepend(zoomResetItem)
        await viewSubmenu.prepend(zoomOutItem)
        await viewSubmenu.prepend(zoomInItem)
        await viewSubmenu.prepend(reloadItem)
      } else {
        viewSubmenu = await Submenu.new({
          id: 'view-menu',
          text: labels.view,
          items: [reloadItem, zoomInItem, zoomOutItem, zoomResetItem],
        })
        const insertAt = Math.min(isMacOS() ? 2 : 1, (await menu.items()).length)
        await menu.insert(viewSubmenu, insertAt)
      }
    } catch (err) {
      console.error('[ide] failed to customize view submenu:', err)
    }

    try {
      let helpSubmenu = await findSubmenuByLabels(menu, [
        labels.help,
        'Help',
        'Aide',
        'Hilfe',
        'Ayuda',
        'Aiuto',
        'Help',
      ])
      if (helpSubmenu) {
        await removeExistingAboutItems(helpSubmenu, aboutText)
        await helpSubmenu.prepend(aboutItem)
      } else {
        helpSubmenu = await Submenu.new({
          id: 'help-menu',
          text: labels.help,
          items: [aboutItem],
        })
        await menu.append(helpSubmenu)
      }
      if (isMacOS()) {
        await helpSubmenu.setAsHelpMenuForNSApp()
      }
    } catch (err) {
      console.error('[ide] failed to customize help submenu:', err)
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
