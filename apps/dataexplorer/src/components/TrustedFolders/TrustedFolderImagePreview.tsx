import { cn, Skeleton } from '@4d/ui'
import { File } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ImageZoomDialog } from '~/components/ImageZoomDialog'
import { useTranslation } from '~/i18n'
import { bytesToFile, getTrustedFolderFsAPI } from '~/lib/trusted-folders'
import {
  loadPreviewObjectUrl,
  peekPreviewObjectUrl,
  releasePreviewObjectUrl,
  retainPreviewObjectUrl,
} from '~/lib/trusted-folders/preview-object-url'

type PreviewFrame = { path: string; url: string }

async function readTrustedFolderBlob(path: string): Promise<Blob> {
  const fs = getTrustedFolderFsAPI()
  if (!fs) throw new Error('no-fs')
  const file = await fs.readFile(path)
  return bytesToFile(file.name, file.bytes, file.mime)
}

function TrustedFolderImagePreviewComponent({
  path,
  compact = false,
  alt = '',
  onDimensions,
}: {
  path: string
  compact?: boolean
  alt?: string
  onDimensions?: (size: { width: number; height: number }) => void
}) {
  const { t } = useTranslation()
  const [frame, setFrame] = useState<PreviewFrame | null>(() => {
    const url = peekPreviewObjectUrl(path)
    return url ? { path, url } : null
  })
  const [failed, setFailed] = useState(false)
  const [zoomOpen, setZoomOpen] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)
  const onDimensionsRef = useRef(onDimensions)
  onDimensionsRef.current = onDimensions

  useEffect(() => {
    let cancelled = false
    let retained = false
    setFailed(false)
    setZoomOpen(false)

    const retain = () => {
      if (retained) return
      retainPreviewObjectUrl(path)
      retained = true
    }

    void (async () => {
      try {
        const url = await loadPreviewObjectUrl(path, () => readTrustedFolderBlob(path))
        if (cancelled) return
        retain()
        setFrame({ path, url })
      } catch {
        if (!cancelled) {
          setFailed(true)
          onDimensionsRef.current?.({ width: 0, height: 0 })
        }
      }
    })()

    return () => {
      cancelled = true
      if (retained) releasePreviewObjectUrl(path)
    }
  }, [path])

  useLayoutEffect(() => {
    const image = imgRef.current
    if (!image || frame?.path !== path || !image.complete) return
    onDimensionsRef.current?.({
      width: image.naturalWidth,
      height: image.naturalHeight,
    })
  }, [frame, path])

  const url = frame?.url ?? null
  const showSkeleton = !failed && !url

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-muted/20',
        compact ? 'h-full w-full' : 'h-36 w-full rounded-md border'
      )}
    >
      {showSkeleton ? (
        <Skeleton className="absolute inset-0 rounded-[inherit]" aria-hidden />
      ) : null}
      {failed ? (
        <div className="absolute inset-0 flex items-center justify-center bg-muted/40">
          <File
            className={cn('text-muted-foreground', compact ? 'h-5 w-5' : 'h-9 w-9')}
            aria-hidden
          />
        </div>
      ) : null}
      {url && !failed ? (
        compact ? (
          <img
            ref={imgRef}
            src={url}
            alt={alt}
            onLoad={(event) => {
              onDimensionsRef.current?.({
                width: event.currentTarget.naturalWidth,
                height: event.currentTarget.naturalHeight,
              })
            }}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <button
            type="button"
            className="absolute inset-0 cursor-zoom-in text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setZoomOpen(true)}
            aria-label={t('entity.viewImage')}
            title={t('entity.viewImage')}
          >
            <img
              ref={imgRef}
              src={url}
              alt={alt}
              onLoad={(event) => {
                onDimensionsRef.current?.({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                })
              }}
              className="h-full w-full object-contain"
              draggable={false}
            />
          </button>
        )
      ) : null}
      {zoomOpen && url && !compact ? (
        <ImageZoomDialog open={zoomOpen} onOpenChange={setZoomOpen} src={url} alt={alt} />
      ) : null}
    </div>
  )
}

export const TrustedFolderImagePreview = memo(
  TrustedFolderImagePreviewComponent,
  (prev, next) => prev.path === next.path && prev.compact === next.compact && prev.alt === next.alt
)
