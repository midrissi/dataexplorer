import { ToastProvider } from '@4d/ui'
import type { ReactNode } from 'react'

export function ToastProviderBridge({ children }: { children: ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>
}
