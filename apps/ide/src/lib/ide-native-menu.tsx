import { useIdeTranslation, useWorkbenchStore } from '@4d/ide-host'
import { useEffect } from 'react'
import { onIdeCloseActiveTab, setupIdeNativeMenu } from './native-menu'

/** Installs native menu accelerators (⌘W → close tab) and wires the close-tab event. */
export function IdeNativeMenu() {
  const { t, locale } = useIdeTranslation()

  useEffect(() => {
    void locale
    void setupIdeNativeMenu({
      file: t('workbench.fileMenu'),
      window: t('workbench.windowMenu'),
      closeTab: t('workbench.closeTab'),
      closeWindow: t('workbench.closeWindow'),
    })
  }, [t, locale])

  useEffect(() => {
    return onIdeCloseActiveTab(() => {
      void useWorkbenchStore.getState().executeCommand('workbench.closeTab')
    })
  }, [])

  return null
}
