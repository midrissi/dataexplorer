import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useCallback } from 'react'
import { BinaryHexPane } from './binary-hex-pane'
import { useWorkbenchStore } from './workbench-store'

/** Always-on hex dump editor — available for any path via Open With / Reopen With. */
export function HexEditorPane({ document, onViewStateChange }: EditorPaneProps) {
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)

  const openAsText = useCallback(() => {
    // Clear force-text so TextEditorPane shows the binary notice (not empty Monaco).
    onViewStateChange?.({ openBinary: false, binaryView: false })
    void executeCommand('workbench.setTabEditor', document.uri, 'workbench.text')
  }, [document.uri, executeCommand, onViewStateChange])

  return <BinaryHexPane path={document.uri.path} onOpenAsText={openAsText} />
}
