import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { getStoredLocale, saveLocale } from '../lib/ide-storage'
import { getIdeLocale, type IdeLocale, setIdeLocale, t } from './messages'

interface I18nContextValue {
  locale: IdeLocale
  setLocale: (locale: IdeLocale) => void
  t: typeof t
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function IdeI18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<IdeLocale>(() => {
    const stored = getStoredLocale()
    setIdeLocale(stored)
    return stored
  })

  const setLocale = useCallback((next: IdeLocale) => {
    setIdeLocale(next)
    saveLocale(next)
    setLocaleState(next)
  }, [])

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key, params) => t(key, params),
    }),
    [locale, setLocale]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useIdeTranslation() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useIdeTranslation must be used within IdeI18nProvider')
  return ctx
}

export { getIdeLocale }
