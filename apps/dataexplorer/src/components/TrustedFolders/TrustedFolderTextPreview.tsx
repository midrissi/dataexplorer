import { cn, Skeleton } from '@4d/ui'
import { memo, useEffect, useState } from 'react'
import { type TextPreviewMode, TextPreviewPanel } from '~/components/HttpClient/TextPreviewPanel'
import { TrustedFolderPreviewTooLarge } from '~/components/TrustedFolders/TrustedFolderPreviewTooLarge'
import { useTranslation } from '~/i18n'
import {
  extensionLabel,
  fileExtension,
  fileExtensionTone,
  getTrustedFolderFsAPI,
  isTooLargeForTextPreview,
  readTrustedFileBytesCached,
  statTrustedPath,
  TEXT_PREVIEW_MAX_FILE_BYTES,
  textPreviewFromBytes,
} from '~/lib/trusted-folders'

const PREVIEW_MAX_LINES = 200

type PreviewState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'too-large'; size: number }
  | { status: 'ready'; text: string; truncated: boolean; lineCount: number }

function initialModeForFileName(fileName: string): TextPreviewMode | undefined {
  const ext = fileExtension(fileName)
  if (ext === 'csv' || ext === 'tsv') return 'csv'
  if (ext === 'json' || ext === 'jsonl') return 'json'
  if (ext === 'html' || ext === 'htm') return 'html'
  if (ext === 'md' || ext === 'markdown') return 'markdown'
  return undefined
}

function languageForFileName(fileName: string): string | undefined {
  const ext = fileExtension(fileName)
  if (ext === 'json' || ext === 'jsonl') return 'json'
  if (ext === 'html' || ext === 'htm') return 'html'
  if (ext === 'md' || ext === 'markdown') return 'markdown'
  if (ext === 'xml' || ext === 'svg') return 'xml'
  if (ext === 'yml' || ext === 'yaml') return 'yaml'
  if (ext === 'ts' || ext === 'tsx') return 'typescript'
  if (ext === 'js' || ext === 'jsx' || ext === 'mjs' || ext === 'cjs') return 'javascript'
  if (ext === 'css') return 'css'
  if (ext === 'sql') return 'sql'
  return undefined
}

function TrustedFolderTextPreviewComponent({
  path,
  fileName,
  size,
}: {
  path: string
  fileName: string
  size?: number
}) {
  const { t } = useTranslation()
  const [state, setState] = useState<PreviewState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    if (isTooLargeForTextPreview(size)) {
      setState({ status: 'too-large', size: size ?? 0 })
      return
    }
    setState({ status: 'loading' })
    void (async () => {
      try {
        const fs = getTrustedFolderFsAPI()
        if (!fs) throw new Error('no-fs')
        if (size == null && fs.statPath) {
          const info = await statTrustedPath(path)
          if (cancelled) return
          if (isTooLargeForTextPreview(info.size)) {
            setState({ status: 'too-large', size: info.size })
            return
          }
        }
        const file = await readTrustedFileBytesCached(path)
        if (cancelled) return
        if (isTooLargeForTextPreview(file.bytes.byteLength)) {
          setState({ status: 'too-large', size: file.bytes.byteLength })
          return
        }
        const ext = fileExtension(fileName)
        const jsonLike = ext === 'json' || ext === 'jsonl'
        const preview = textPreviewFromBytes(file.bytes, {
          maxBytes: TEXT_PREVIEW_MAX_FILE_BYTES,
          maxLines: jsonLike ? 0 : PREVIEW_MAX_LINES,
        })
        setState({
          status: 'ready',
          text: preview.text,
          truncated: preview.truncated,
          lineCount: preview.lineCount,
        })
      } catch {
        if (!cancelled) setState({ status: 'error' })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [fileName, path, size])

  if (state.status === 'loading') {
    return (
      <div className="border-border/70 bg-muted/15 flex h-72 flex-col gap-1.5 rounded-md border p-2">
        <Skeleton className="h-3 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-2/3" />
        <Skeleton className="h-3 w-4/5" />
      </div>
    )
  }

  if (state.status === 'too-large') {
    return <TrustedFolderPreviewTooLarge size={state.size} />
  }

  if (state.status === 'error') {
    return (
      <div
        className="border-border/70 bg-muted/20 flex h-36 flex-col items-center justify-center gap-2 rounded-md border border-dashed"
        role="status"
      >
        <span
          className={cn('rounded px-1.5 py-0.5 font-mono text-[10px]', fileExtensionTone(fileName))}
        >
          {extensionLabel(fileName)}
        </span>
        <p className="text-muted-foreground px-3 text-center text-[11px]">
          {t('trustedFolders.textPreviewError')}
        </p>
      </div>
    )
  }

  const jsonLike = fileExtension(fileName) === 'json' || fileExtension(fileName) === 'jsonl'
  return (
    <section
      className="border-border flex h-72 min-h-0 flex-col overflow-hidden rounded-md border"
      aria-label={t('trustedFolders.textPreviewLabel')}
    >
      <TextPreviewPanel
        text={state.text}
        initialMode={state.truncated && jsonLike ? 'code' : initialModeForFileName(fileName)}
        language={languageForFileName(fileName)}
        className="min-h-0 flex-1 rounded-none border-0"
      />
      {state.truncated ? (
        <p className="border-border/50 bg-muted/30 text-muted-foreground shrink-0 border-t px-2 py-1 text-[10px]">
          {t('trustedFolders.textPreviewTruncated', { count: state.lineCount })}
        </p>
      ) : null}
    </section>
  )
}

export const TrustedFolderTextPreview = memo(
  TrustedFolderTextPreviewComponent,
  (prev, next) =>
    prev.path === next.path && prev.fileName === next.fileName && prev.size === next.size
)
