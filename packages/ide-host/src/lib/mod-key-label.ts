/** Primary modifier label for shortcut chips (⌘ on Apple, Ctrl elsewhere). */
export function isApplePlatform(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform)
}

export function modKeyLabel(): string {
  return isApplePlatform() ? '⌘' : 'Ctrl'
}

/** Build a shortcut string like `⌘P` / `Ctrl+P` or `⇧⌘P` / `Ctrl+Shift+P`. */
export function formatModShortcut(options: {
  key: string
  shift?: boolean
  alt?: boolean
}): string {
  const mod = modKeyLabel()
  if (isApplePlatform()) {
    return `${options.alt ? '⌥' : ''}${options.shift ? '⇧' : ''}${mod}${options.key}`
  }
  const parts = [mod]
  if (options.alt) parts.push('Alt')
  if (options.shift) parts.push('Shift')
  parts.push(options.key)
  return parts.join('+')
}
