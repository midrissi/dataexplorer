/** Shared About dialog open event (native Help menu + command). */

export const OPEN_ABOUT_DIALOG_EVENT = 'ide://open-about-dialog'

const aboutOpenListeners = new Set<() => void>()

export function emitOpenAboutDialog(): void {
  for (const listener of aboutOpenListeners) {
    try {
      listener()
    } catch (err) {
      console.error('About dialog listener failed:', err)
    }
  }
  window.dispatchEvent(new Event(OPEN_ABOUT_DIALOG_EVENT))
}

export function onOpenAboutDialog(listener: () => void): () => void {
  aboutOpenListeners.add(listener)
  return () => {
    aboutOpenListeners.delete(listener)
  }
}
