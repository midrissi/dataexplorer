import { type ThemeName, themes } from '@4d/ui'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import {
  getStoredThemeMode,
  getStoredThemeName,
  saveThemeMode,
  saveThemeName,
  type IdeThemeMode,
} from '../lib/ide-storage'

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

export function IdeThemeProvider({ children }: { children: ReactNode }) {
  const [themeName, setThemeNameState] = useState<ThemeName>(() => getStoredThemeName())
  const [theme, setThemeState] = useState<IdeThemeMode>(() => getStoredThemeMode())

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeName)
    saveThemeName(themeName)
  }, [themeName])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    saveThemeMode(theme)
  }, [theme])

  return (
    <ThemeNameContext.Provider
      value={{
        themeName,
        setThemeName: setThemeNameState,
        availableThemes: themes,
      }}
    >
      <ThemeContext.Provider
        value={{
          theme,
          setTheme: setThemeState,
          toggleTheme: () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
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
