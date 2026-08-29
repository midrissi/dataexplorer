import type { ExtensionManifest, KeybindingContribution } from '@4d/ide-extension-api'

export type ParsedKeybinding = {
  command: string
  key: string
  meta: boolean
  ctrl: boolean
  alt: boolean
  shift: boolean
}

/** Parse VS Code–style key chords like `cmd+shift+n` / `ctrl+alt+key`. */
export function parseKeybindingKey(key: string): Omit<ParsedKeybinding, 'command'> | null {
  const parts = key
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) return null

  let meta = false
  let ctrl = false
  let alt = false
  let shift = false
  let main: string | null = null

  for (const part of parts) {
    if (part === 'cmd' || part === 'meta' || part === 'command') {
      meta = true
      continue
    }
    if (part === 'ctrl' || part === 'control') {
      ctrl = true
      continue
    }
    if (part === 'alt' || part === 'option') {
      alt = true
      continue
    }
    if (part === 'shift') {
      shift = true
      continue
    }
    if (part === 'mod') {
      // Platform-agnostic modifier — treated as meta on mac / ctrl elsewhere at match time.
      meta = true
      ctrl = true
      continue
    }
    main = part
  }

  if (!main) return null
  return { key: main, meta, ctrl, alt, shift }
}

export function listContributedKeybindings(manifests: ExtensionManifest[]): ParsedKeybinding[] {
  const out: ParsedKeybinding[] = []
  for (const manifest of manifests) {
    for (const entry of manifest.contributes.keybindings ?? []) {
      const parsed = parseKeybindingKey(entry.key)
      if (!parsed) continue
      out.push({ command: entry.command, ...parsed })
    }
  }
  return out
}

export function matchKeybinding(
  event: KeyboardEvent,
  binding: ParsedKeybinding,
  isMac: boolean
): boolean {
  const key = event.key.toLowerCase()
  if (key !== binding.key && event.code.toLowerCase() !== `key${binding.key}`) return false

  let modOk: boolean
  if (binding.meta && binding.ctrl) {
    // `mod` — platform primary modifier
    modOk = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
  } else if (binding.meta) {
    // `cmd` / `meta` — treated as primary modifier (⌘ mac / Ctrl win/linux)
    modOk = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
  } else if (binding.ctrl) {
    modOk = event.ctrlKey && !event.metaKey
  } else {
    modOk = !event.metaKey && !event.ctrlKey
  }

  if (!modOk) return false
  if (binding.alt !== event.altKey) return false
  if (binding.shift !== event.shiftKey) return false
  return true
}

export type { KeybindingContribution }
