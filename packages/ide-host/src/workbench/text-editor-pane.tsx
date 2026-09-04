import { type EditorPaneProps, monacoModelUri } from '@4d/ide-extension-api'
import {
  formatByteSize,
  isLikelyBinaryPath,
  isTooLargeForTextEditor,
  MAX_TEXT_EDITOR_BYTES,
  shouldTreatAsBinary,
} from '@4d/ide-project'
import { CodeEditor, type CodeEditorInstance } from '@4d/ui/code-editor'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDocumentDiagnosticAnnotations } from '../hooks/use-document-diagnostic-annotations'
import { consumePendingEditorReveal, revealEditorPosition } from '../lib/pending-editor-reveal'
import { useNativeBridge } from '../providers/native-bridge-context'
import { attachEditorNavigationTracking } from '../services/editor-navigation'
import { switchTabEditor } from '../services/workbench-document-commands'
import { BinaryFileNotice } from './binary-file-notice'
import { LargeFileNotice } from './large-file-notice'
import { TextEditorAddonsHost } from './text-editor-addons-host'
import { useWorkbenchStore } from './workbench-store'

type TextViewState = {
  /** Force the text editor (legacy name kept for session compatibility). */
  openBinary?: boolean
  /** @deprecated Prefer the `workbench.hex` editor via Open With. */
  binaryView?: boolean
}

export function TextEditorPane({
  document,
  onChange,
  groupId,
  viewState,
  onViewStateChange,
}: EditorPaneProps) {
  const bridge = useNativeBridge()
  const annotations = useDocumentDiagnosticAnnotations(document.uri.path)
  const handleChange = useCallback((value: string) => onChange(value), [onChange])
  const state = (viewState ?? {}) as TextViewState
  const [textOverride, setTextOverride] = useState<string | null>(null)
  /** Size from a failed “open as text” probe when the document lacked tooLarge metadata. */
  const [probedTooLargeSize, setProbedTooLargeSize] = useState<number | null>(null)
  const [editor, setEditor] = useState<CodeEditorInstance | null>(null)
  const hasConflictMarkers = (textOverride ?? document.content).includes('<<<<<<<')
  const navDisposeRef = useRef<(() => void) | null>(null)

  const binaryPath = isLikelyBinaryPath(document.uri.path)
  // `openBinary: true` means “force text”, but never for empty binary stubs — that
  // left Monaco blank after Hex → Text or a stale session viewState.
  const hasForcedTextBody = textOverride != null || document.content.length > 0
  const forceText = state.openBinary === true && (!binaryPath || hasForcedTextBody)
  const knownSize = probedTooLargeSize ?? document.byteSize
  const exceedsTextLimit =
    probedTooLargeSize != null ||
    document.tooLargeForText === true ||
    (knownSize != null && isTooLargeForTextEditor(knownSize))
  // Prefer the large-file notice over binary/unsupported whenever the on-disk size
  // exceeds the text editor cap (including large media opened via Text).
  const tooLarge = exceedsTextLimit && !forceText && textOverride == null
  const binary =
    !forceText &&
    !tooLarge &&
    (binaryPath || shouldTreatAsBinary(document.uri.path, document.content))

  const handleMount = useCallback(
    (instance: CodeEditorInstance) => {
      navDisposeRef.current?.()
      navDisposeRef.current = attachEditorNavigationTracking(instance, document.uri.path)
      setEditor(instance)
      const pending = consumePendingEditorReveal(document.uri.path)
      if (pending) {
        requestAnimationFrame(() => {
          revealEditorPosition(instance, pending.line, pending.column)
        })
      }
    },
    [document.uri.path]
  )

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as {
        path: string
        line: number
        column: number
      }
      if (detail.path !== document.uri.path) return
      if (!editor) return
      revealEditorPosition(editor, detail.line, detail.column)
    }
    window.addEventListener('ide-reveal-position', handler)
    return () => window.removeEventListener('ide-reveal-position', handler)
  }, [document.uri.path, editor])

  useEffect(
    () => () => {
      navDisposeRef.current?.()
      navDisposeRef.current = null
    },
    []
  )

  // Reset local override when switching files.
  // biome-ignore lint/correctness/useExhaustiveDependencies: path identity is the trigger
  useEffect(() => {
    setTextOverride(null)
    setProbedTooLargeSize(null)
  }, [document.uri.path])

  // Migrate legacy binaryView tabs to the dedicated hex editor.
  useEffect(() => {
    if (state.binaryView !== true) return
    onViewStateChange?.({ ...state, binaryView: false })
    switchTabEditor(useWorkbenchStore, document.uri, 'workbench.hex')
  }, [document.uri, onViewStateChange, state])

  // Clear stale force-text flag when it would only show an empty binary buffer.
  useEffect(() => {
    if (state.openBinary !== true) return
    if (!binaryPath) return
    if (textOverride != null || document.content.length > 0) return
    onViewStateChange?.({ ...state, openBinary: false })
  }, [binaryPath, document.content.length, onViewStateChange, state, textOverride])

  const openAsText = useCallback(async () => {
    const readBytes = bridge?.readFileBytes
    if (readBytes && (binaryPath || !document.content)) {
      try {
        const probe = await readBytes(document.uri.path, { maxBytes: 0 })
        if (isTooLargeForTextEditor(probe.totalSize)) {
          // Stay on the text editor so LargeFileNotice can render.
          setTextOverride(null)
          setProbedTooLargeSize(probe.totalSize)
          onViewStateChange?.({ ...state, openBinary: false, binaryView: false })
          return
        }
        setProbedTooLargeSize(null)
        const { bytes } = await readBytes(document.uri.path, {
          maxBytes: MAX_TEXT_EDITOR_BYTES,
        })
        const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
        setTextOverride(text)
      } catch {
        setTextOverride(document.content)
      }
    }
    onViewStateChange?.({ ...state, openBinary: true, binaryView: false })
  }, [binaryPath, bridge, document.content, document.uri.path, onViewStateChange, state])

  const openAsBinary = useCallback(() => {
    setTextOverride(null)
    onViewStateChange?.({ ...state, openBinary: false, binaryView: false })
    switchTabEditor(useWorkbenchStore, document.uri, 'workbench.hex')
  }, [document.uri, onViewStateChange, state])

  if (state.binaryView === true) {
    return null
  }

  if (tooLarge) {
    return (
      <LargeFileNotice
        sizeLabel={formatByteSize(knownSize ?? 0)}
        limitLabel={formatByteSize(MAX_TEXT_EDITOR_BYTES)}
        onOpenAsBinary={bridge?.readFileBytes ? openAsBinary : undefined}
      />
    )
  }

  if (binary) {
    return (
      <BinaryFileNotice
        onOpenAsBinary={bridge?.readFileBytes ? openAsBinary : undefined}
        onOpenAsText={() => void openAsText()}
      />
    )
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0">
        <CodeEditor
          className="h-full rounded-none border-0"
          language={document.languageId}
          value={textOverride ?? document.content}
          onChange={(value) => {
            setTextOverride(null)
            handleChange(value)
          }}
          path={monacoModelUri(document.uri.path, groupId)}
          showLineNumbers
          height="100%"
          overviewRuler={hasConflictMarkers}
          annotations={annotations}
          onMount={handleMount}
        />
      </div>
      <TextEditorAddonsHost document={document} onChange={handleChange} editor={editor} />
    </div>
  )
}
