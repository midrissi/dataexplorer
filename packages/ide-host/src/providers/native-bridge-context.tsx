import { createContext, useContext, type ReactNode } from 'react'
import type { NativeBridge } from '../services/native-bridge'

const NativeBridgeContext = createContext<NativeBridge | null>(null)

export function IdeNativeBridgeProvider({
  bridge,
  children,
}: {
  bridge: NativeBridge
  children: ReactNode
}) {
  return <NativeBridgeContext.Provider value={bridge}>{children}</NativeBridgeContext.Provider>
}

export function useNativeBridge(): NativeBridge | null {
  return useContext(NativeBridgeContext)
}
