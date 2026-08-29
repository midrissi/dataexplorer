import { Blocks, icons, type LucideIcon } from 'lucide-react'

/** Convert Lucide kebab-case (`folder-tree`) to registry PascalCase (`FolderTree`). */
export function lucideIdToPascal(id: string): string {
  return id
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

/**
 * Resolve an extension manifest `icon` to a Lucide component.
 * Accepts kebab-case, PascalCase, or falls back to Blocks.
 * Data-URL / image paths are not rendered here (caller shows initials).
 */
export function resolveManifestIcon(icon: string | undefined): LucideIcon {
  if (!icon || icon.startsWith('data:') || icon.includes('/')) return Blocks
  const key = icon.includes('-') || /^[a-z]/.test(icon) ? lucideIdToPascal(icon) : icon
  return (icons[key as keyof typeof icons] as LucideIcon | undefined) ?? Blocks
}
