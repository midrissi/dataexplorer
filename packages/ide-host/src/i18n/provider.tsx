import { createContext, useContext, useMemo } from 'react'
import { getIdeLocale, setIdeLocale, t, type IdeLocale } from './messages'

interface I18nContextValue {
  locale: IdeLocale
  setLocale: (locale: IdeLocale) => void
  t: typeof t
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function IdeI18nProvider({ children }: { children: React.ReactNode }) {
  const value = useMemo<I18nContextValue>(
    () => ({
      locale: getIdeLocale(),
      setLocale: setIdeLocale,
      t,
    }),
    [],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useIdeTranslation() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useIdeTranslation must be used within IdeI18nProvider')
  return ctx
}
