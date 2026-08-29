import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getStoredLocale, saveLocale } from '../lib/ide-storage'
import { LanguageSwitchOverlay } from './language-switch-overlay'
import { getIdeLocale, type IdeLocale, setIdeLocale, t } from './messages'

/** Same delay as Data Explorer’s language switch overlay. */
export const LANGUAGE_SWITCH_DELAY_MS = 2000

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
  const [pendingLocale, setPendingLocale] = useState<IdeLocale | null>(null)

  const setLocale = useCallback(
    (next: IdeLocale) => {
      if (next === locale) {
        setPendingLocale(null)
        return
      }
      setPendingLocale(next)
    },
    [locale]
  )

  useEffect(() => {
    if (pendingLocale === null) return
    const timer = setTimeout(() => {
      setIdeLocale(pendingLocale)
      saveLocale(pendingLocale)
      setLocaleState(pendingLocale)
      setPendingLocale(null)
    }, LANGUAGE_SWITCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [pendingLocale])

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key, params) => t(key, params),
    }),
    [locale, setLocale]
  )

  return (
    <I18nContext.Provider value={value}>
      {children}
      {pendingLocale !== null ? <LanguageSwitchOverlay /> : null}
    </I18nContext.Provider>
  )
}

export function useIdeTranslation() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useIdeTranslation must be used within IdeI18nProvider')
  return ctx
}

export { getIdeLocale }
