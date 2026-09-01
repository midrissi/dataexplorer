import { type ThemeName, themes } from '@4d/ui'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import {
  getStoredThemeMode,
  getStoredThemeName,
  type IdeThemeMode,
  saveThemeMode,
  saveThemeName,
} from '../lib/ide-storage'
import { configurationStore } from '../services/configuration-store'

interface ThemeNameContextValue {
  themeName: ThemeName
  setThemeName: (theme: ThemeName) => void
  availableThemes: typeof themes
}

const ThemeNameContext = createContext<ThemeNameContextValue | undefined>(undefined)

interface ThemeContextValue {
  theme: IdeThemeMode
  setTheme: (theme: IdeThemeMode) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

/** Keep `<html>` in sync before child effects read CSS variables (e.g. xterm). */
function syncDocumentTheme(themeName: ThemeName, mode: IdeThemeMode): void {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-theme', themeName)
  document.documentElement.classList.toggle('dark', mode === 'dark')
}

export function IdeThemeProvider({ children }: { children: ReactNode }) {
  const [themeName, setThemeNameState] = useState<ThemeName>(() => getStoredThemeName())
  const [theme, setThemeState] = useState<IdeThemeMode>(() => getStoredThemeMode())

  // Sync during render so terminal/theme consumers never read stale CSS vars.
  syncDocumentTheme(themeName, theme)

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (event.key === 'workbench.colorTheme' && typeof event.value === 'string') {
        setThemeNameState(event.value as ThemeName)
      }
      if (
        event.key === 'workbench.themeMode' &&
        (event.value === 'light' || event.value === 'dark')
      ) {
        setThemeState(event.value)
      }
    })
  }, [])

  return (
    <ThemeNameContext.Provider
      value={{
        themeName,
        setThemeName: (next) => {
          setThemeNameState(next)
          saveThemeName(next)
        },
        availableThemes: themes,
      }}
    >
      <ThemeContext.Provider
        value={{
          theme,
          setTheme: (next) => {
            setThemeState(next)
            saveThemeMode(next)
          },
          toggleTheme: () => {
            setThemeState((prev) => {
              const next = prev === 'light' ? 'dark' : 'light'
              saveThemeMode(next)
              return next
            })
          },
        }}
      >
        {children}
      </ThemeContext.Provider>
    </ThemeNameContext.Provider>
  )
}

export function useIdeThemeName() {
  const context = useContext(ThemeNameContext)
  if (!context) throw new Error('useIdeThemeName must be used within IdeThemeProvider')
  return context
}

export function useIdeTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useIdeTheme must be used within IdeThemeProvider')
  return context
}
