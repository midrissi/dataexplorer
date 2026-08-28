import { IdeThemeProvider } from '@4d/ide-host'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { IdeApp } from './App'
import { ToastProviderBridge } from './providers/toast-provider-bridge'
import './index.css'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Failed to find the root element')

createRoot(rootElement).render(
  <StrictMode>
    <IdeThemeProvider>
      <ToastProviderBridge>
        <IdeApp />
      </ToastProviderBridge>
    </IdeThemeProvider>
  </StrictMode>
)
