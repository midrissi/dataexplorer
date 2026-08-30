import { Button, HexViewer, type HexViewerLabels } from '@4d/ui'
import { FileCode2, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { useNativeBridge } from '../providers/native-bridge-context'

/** Cap rendered hex for very large files (full dump stays available via download elsewhere). */
const MAX_HEX_BYTES = 512 * 1024

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function BinaryHexPane({ path, onOpenAsText }: { path: string; onOpenAsText: () => void }) {
  const bridge = useNativeBridge()
  const { t } = useIdeTranslation()
  const [bytes, setBytes] = useState<Uint8Array | null>(null)
  const [totalSize, setTotalSize] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const labels = useMemo<Partial<HexViewerLabels>>(
    () => ({
      title: t('editor.binaryOpenHex'),
      empty: t('editor.binaryBytesUnavailable'),
      copyHex: t('editor.hexCopyHex'),
      copyAscii: t('editor.hexCopyAscii'),
      clearSelection: t('editor.hexClearSelection'),
      offset: t('editor.hexOffset'),
      ascii: t('editor.hexAscii'),
      statusOffset: t('editor.hexOffset'),
      statusByte: t('editor.hexByte'),
      statusSelection: t('editor.hexSelection'),
      selectionCount: t('editor.hexSelectionCount'),
      noSelection: t('editor.hexNoSelection'),
      copied: t('editor.hexCopied'),
    }),
    [t]
  )

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setBytes(null)
    setTotalSize(0)

    const read = bridge?.readFileBytes
    if (!read) {
      setLoading(false)
      setError(t('editor.binaryBytesUnavailable'))
      return
    }

    void read(path, { maxBytes: MAX_HEX_BYTES })
      .then((result) => {
        if (cancelled) return
        setBytes(result.bytes)
        setTotalSize(result.totalSize)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [bridge, path, t])

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-muted-foreground text-sm">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {t('editor.binaryLoading')}
      </div>
    )
  }

  if (error || !bytes) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-destructive text-sm" role="alert">
          {error ?? t('editor.binaryBytesUnavailable')}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={onOpenAsText}
        >
          <FileCode2 className="size-3.5" aria-hidden />
          {t('editor.binaryOpenText')}
        </Button>
      </div>
    )
  }

  const truncated = totalSize > bytes.byteLength
  const subtitle = truncated
    ? `${t('editor.binarySize', { size: formatBytes(totalSize) })} · ${t('editor.binaryTruncated', {
        size: formatBytes(bytes.byteLength),
      })}`
    : t('editor.binarySize', { size: formatBytes(totalSize) })

  return (
    <HexViewer
      bytes={bytes}
      className="h-full min-h-0 rounded-none border-0 shadow-none"
      subtitle={subtitle}
      labels={labels}
      headerExtra={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="ml-auto h-7 gap-1.5 px-2 text-[11px]"
          onClick={onOpenAsText}
        >
          <FileCode2 className="size-3.5" aria-hidden />
          {t('editor.binaryOpenText')}
        </Button>
      }
    />
  )
}
