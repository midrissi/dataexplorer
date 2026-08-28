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
    if (stored === 'en' || stored === 'fr' || stored === 'nl' || stored === 'de' || stored === 'es' || stored === 'it') {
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
