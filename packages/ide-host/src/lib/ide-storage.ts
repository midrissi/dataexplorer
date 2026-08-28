import type { ThemeName } from '@4d/ui'
import { defaultTheme } from '@4d/ui'
import type { IdeLocale } from '../i18n/messages'

const THEME_KEY = '4d-ide:theme'
const THEME_NAME_KEY = '4d-ide:themeName'
const LOCALE_KEY = '4d-ide:locale'

export type IdeThemeMode = 'light' | 'dark'

export function getStoredThemeMode(): IdeThemeMode {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    /* private browsing */
  }
  return 'light'
}

export function saveThemeMode(theme: IdeThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* ignore */
  }
}

export function getStoredThemeName(): ThemeName {
  try {
    const stored = localStorage.getItem(THEME_NAME_KEY)
    if (stored) return stored as ThemeName
  } catch {
    /* ignore */
  }
  return defaultTheme
}

export function saveThemeName(themeName: ThemeName): void {
  try {
    localStorage.setItem(THEME_NAME_KEY, themeName)
  } catch {
    /* ignore */
  }
}

export function getStoredLocale(): IdeLocale {
  try {
    const stored = localStorage.getItem(LOCALE_KEY)
    if (
      stored === 'en' ||
      stored === 'fr' ||
      stored === 'nl' ||
      stored === 'de' ||
      stored === 'es' ||
      stored === 'it'
    ) {
      return stored
    }
  } catch {
    /* ignore */
  }
  return 'en'
}

export function saveLocale(locale: IdeLocale): void {
  try {
    localStorage.setItem(LOCALE_KEY, locale)
  } catch {
    /* ignore */
  }
}

const RECENT_PROJECTS_KEY = '4d-ide:recent-projects'
const MAX_RECENT_PROJECTS = 10

export interface RecentProjectEntry {
  projectFilePath: string
  name: string
  openedAt: number
}

function normalizeProjectPath(path: string): string {
  return path.replace(/\\/g, '/')
}

export function getRecentProjects(): RecentProjectEntry[] {
  try {
    const raw = localStorage.getItem(RECENT_PROJECTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as RecentProjectEntry[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (entry) =>
        typeof entry.projectFilePath === 'string' &&
        typeof entry.name === 'string' &&
        typeof entry.openedAt === 'number'
    )
  } catch {
    return []
  }
}

export function getLastRecentProject(): RecentProjectEntry | null {
  return getRecentProjects()[0] ?? null
}

export function addRecentProject(projectFilePath: string, name: string): void {
  const normalized = normalizeProjectPath(projectFilePath)
  const deduped = getRecentProjects().filter((entry) => entry.projectFilePath !== normalized)
  const next: RecentProjectEntry[] = [
    { projectFilePath: normalized, name, openedAt: Date.now() },
    ...deduped,
  ].slice(0, MAX_RECENT_PROJECTS)

  try {
    localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }

  window.dispatchEvent(new CustomEvent('ide-recent-projects-changed'))
}

export function removeRecentProject(projectFilePath: string): void {
  const normalized = normalizeProjectPath(projectFilePath)
  const next = getRecentProjects().filter((entry) => entry.projectFilePath !== normalized)

  try {
    localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }

  window.dispatchEvent(new CustomEvent('ide-recent-projects-changed'))
}

export const RECENT_PROJECTS_CHANGED_EVENT = 'ide-recent-projects-changed'
