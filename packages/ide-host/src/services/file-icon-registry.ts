import type { ExtensionManifest, FileIconContribution } from '@4d/ide-extension-api'
import { matchGlob } from '../lib/match-glob'

export interface ResolvedFileIcon {
  icon: string
  color?: string
  extensionId: string
  pattern: string
}

interface RegisteredFileIcon extends FileIconContribution {
  extensionId: string
}

function matchesFileIconPattern(pattern: string, normalizedPath: string): boolean {
  if (matchGlob(pattern, normalizedPath)) return true
  if (pattern.endsWith('/**')) {
    const prefix = pattern.slice(0, -3)
    return normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
  }
  return false
}

class FileIconRegistry {
  private entries: RegisteredFileIcon[] = []

  clear(): void {
    this.entries = []
  }

  registerManifest(manifest: ExtensionManifest): void {
    const icons = manifest.contributes.fileIcons ?? []
    for (const entry of icons) {
      this.entries.push({ ...entry, extensionId: manifest.id })
    }
  }

  resolve(relativePath: string, kind: 'file' | 'directory'): ResolvedFileIcon | null {
    const normalized = relativePath.replace(/\\/g, '/')
    let best: { entry: RegisteredFileIcon; priority: number } | null = null

    for (const entry of this.entries) {
      const when = entry.when ?? 'file'
      if (when === 'file' && kind !== 'file') continue
      if (when === 'directory' && kind !== 'directory') continue
      if (!matchesFileIconPattern(entry.pattern, normalized)) continue

      const priority = entry.priority ?? 0
      if (!best || priority > best.priority) {
        best = { entry, priority }
      }
    }

    if (!best) return null
    return {
      icon: best.entry.icon,
      color: best.entry.color,
      extensionId: best.entry.extensionId,
      pattern: best.entry.pattern,
    }
  }
}

export const fileIconRegistry = new FileIconRegistry()
