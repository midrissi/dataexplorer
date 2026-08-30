import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getStoredLocale, saveLocale } from '../lib/ide-storage'
import { configurationStore } from '../services/configuration-store'
import { LanguageSwitchOverlay } from './language-switch-overlay'
import { getIdeLocale, type IdeLocale, setIdeLocale, t } from './messages'

/** Same delay as Data Explorer’s language switch overlay. */
export const LANGUAGE_SWITCH_DELAY_MS = 2000

function isIdeLocale(value: unknown): value is IdeLocale {
  return (
    value === 'en' ||
    value === 'fr' ||
    value === 'nl' ||
    value === 'de' ||
    value === 'es' ||
    value === 'it'
  )
}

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
  const skipConfigEcho = useRef(false)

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
    return configurationStore.onDidChangeConfiguration((event) => {
      if (event.key !== 'workbench.locale' || skipConfigEcho.current) return
      if (!isIdeLocale(event.value)) return
      if (event.value === locale || event.value === pendingLocale) return
      setPendingLocale(event.value)
    })
  }, [locale, pendingLocale])

  useEffect(() => {
    if (pendingLocale === null) return
    const timer = setTimeout(() => {
      skipConfigEcho.current = true
      setIdeLocale(pendingLocale)
      saveLocale(pendingLocale)
      setLocaleState(pendingLocale)
      setPendingLocale(null)
      queueMicrotask(() => {
        skipConfigEcho.current = false
      })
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
