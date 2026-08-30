import type { ThemeName } from '@4d/ui'
import { defaultTheme } from '@4d/ui'
import type { IdeLocale } from '../i18n/messages'
import { configurationStore } from '../services/configuration-store'

export type IdeThemeMode = 'light' | 'dark'

export function getStoredThemeMode(): IdeThemeMode {
  const value = configurationStore.get<unknown>('workbench.themeMode')
  return value === 'dark' ? 'dark' : 'light'
}

export function saveThemeMode(theme: IdeThemeMode): void {
  void configurationStore.update('workbench.themeMode', theme, 'user')
}

export function getStoredThemeName(): ThemeName {
  const value = configurationStore.get<unknown>('workbench.colorTheme')
  if (typeof value === 'string' && value.length > 0) return value as ThemeName
  return defaultTheme
}

export function saveThemeName(themeName: ThemeName): void {
  void configurationStore.update('workbench.colorTheme', themeName, 'user')
}

export function getStoredLocale(): IdeLocale {
  const value = configurationStore.get<unknown>('workbench.locale')
  if (
    value === 'en' ||
    value === 'fr' ||
    value === 'nl' ||
    value === 'de' ||
    value === 'es' ||
    value === 'it'
  ) {
    return value
  }
  return 'en'
}

export function saveLocale(locale: IdeLocale): void {
  void configurationStore.update('workbench.locale', locale, 'user')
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
