/** Known acronyms that must stay uppercase in settings field titles. */
const SETTING_LABEL_ACRONYMS = new Set(['scm', 'lsp', 'ui', 'ai', 'json', 'xml', 'uri', 'url'])

/**
 * Turn a camelCase / PascalCase setting property id into a display title
 * (e.g. `scmViewAsTree` → `SCM View As Tree`).
 */
export function humanizeSettingLabel(label: string): string {
  const spaced = label
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .trim()
  if (!spaced) return label
  return spaced
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase()
      if (SETTING_LABEL_ACRONYMS.has(lower)) return lower.toUpperCase()
      return word.charAt(0).toUpperCase() + word.slice(1)
    })
    .join(' ')
}
