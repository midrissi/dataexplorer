import type { ConfigurationTarget } from '@4d/ide-extension-api'
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react'

interface SettingsScopeContextValue {
  scope: ConfigurationTarget
  setScope: (scope: ConfigurationTarget) => void
}

const SettingsScopeContext = createContext<SettingsScopeContextValue | null>(null)

export function SettingsScopeProvider({
  children,
  initialScope = 'user',
}: {
  children: ReactNode
  initialScope?: ConfigurationTarget
}) {
  const [scope, setScope] = useState<ConfigurationTarget>(initialScope)
  const value = useMemo(() => ({ scope, setScope }), [scope])
  return <SettingsScopeContext.Provider value={value}>{children}</SettingsScopeContext.Provider>
}

export function useSettingsScope(): SettingsScopeContextValue {
  const ctx = useContext(SettingsScopeContext)
  if (!ctx) {
    return {
      scope: 'user',
      setScope: () => {},
    }
  }
  return ctx
}
