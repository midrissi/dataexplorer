import { reloadIde } from '../lib/reload-ide'
import {
  installUserExtension,
  isExtensionEnabled,
  loadUnpackedExtensions,
  parsePreparedExtensionJson,
  setUnpackedExtension,
  type UnpackedExtensionRef,
} from './extension-state-store'
import type { NativeBridge } from './native-bridge'

const IGNORE_ALWAYS = new Set(['node_modules', '.git', '.DS_Store'])

/** Reload when the built runtime / manifest changes (sources alone are ignored). */
function shouldReloadForPath(path: string): boolean {
  const normalized = path.replace(/\\/g, '/')
  if (normalized.endsWith('.4de') || normalized.endsWith('.4dext')) return false
  const parts = normalized.split('/')
  if (parts.some((part) => IGNORE_ALWAYS.has(part))) return false

  const base = parts.at(-1) ?? ''
  if (
    base === 'extension.js' ||
    base === 'extension.manifest.json' ||
    base === '4dext.json' ||
    base === 'extension.json' ||
    base === 'package.json' ||
    base === 'README.md' ||
    base === 'readme.md' ||
    /^readme\.[a-z]{2}\.md$/i.test(base)
  ) {
    return true
  }
  // Any change under dist/ (rebuild output)
  return parts.includes('dist')
}

/**
 * Watch unpacked extension folders; when `dist/` (or static JSON manifest) changes,
 * re-read from disk and reload 4D Code. Rebuild sources with `4dext build` outside 4D Code.
 */
export function startUnpackedExtensionWatcher(bridge: NativeBridge): () => void {
  const refs = loadUnpackedExtensions().filter((ref) => isExtensionEnabled(ref.id))
  if (refs.length === 0) return () => {}

  const cleanups: Array<() => void> = []
  const timers = new Map<string, number>()
  let disposed = false
  let reloading = false

  const schedule = (ref: UnpackedExtensionRef, changedPath: string) => {
    if (disposed || reloading || !shouldReloadForPath(changedPath)) return
    const existing = timers.get(ref.id)
    if (existing != null) window.clearTimeout(existing)
    const timer = window.setTimeout(() => {
      timers.delete(ref.id)
      void refreshAndReload(ref)
    }, 450)
    timers.set(ref.id, timer)
  }

  const refreshAndReload = async (ref: UnpackedExtensionRef) => {
    if (disposed || reloading) return
    reloading = true
    try {
      const json = await bridge.prepareUnpackedExtension(ref.folderPath)
      const pkg = parsePreparedExtensionJson(json)
      if (pkg.id !== ref.id) {
        setUnpackedExtension({ id: pkg.id, folderPath: ref.folderPath })
      }
      installUserExtension({ ...pkg, binaries: undefined })
      console.info(`[extensions] reloaded unpacked ${pkg.id} from ${ref.folderPath}`)
      reloadIde()
    } catch (error) {
      reloading = false
      console.error(`[extensions] unpacked reload failed for ${ref.id}:`, error)
    }
  }

  for (const ref of refs) {
    const unwatch = bridge.watch(ref.folderPath, (event) => {
      schedule(ref, event.path)
    })
    cleanups.push(unwatch)
  }

  return () => {
    disposed = true
    for (const timer of timers.values()) window.clearTimeout(timer)
    timers.clear()
    for (const cleanup of cleanups) cleanup()
  }
}

/** Re-read every unpacked folder into the user-extension cache (startup). */
export async function refreshUnpackedExtensionsFromDisk(
  bridge: NativeBridge
): Promise<{ refreshed: string[]; errors: Array<{ id: string; error: string }> }> {
  const refreshed: string[] = []
  const errors: Array<{ id: string; error: string }> = []
  for (const ref of loadUnpackedExtensions()) {
    if (!isExtensionEnabled(ref.id)) continue
    try {
      const json = await bridge.prepareUnpackedExtension(ref.folderPath)
      const pkg = parsePreparedExtensionJson(json)
      setUnpackedExtension({ id: pkg.id, folderPath: ref.folderPath })
      installUserExtension({ ...pkg, binaries: undefined })
      refreshed.push(pkg.id)
    } catch (error) {
      errors.push({
        id: ref.id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return { refreshed, errors }
}
