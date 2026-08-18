import { Skeleton } from '@4d/ui'
import { File } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ImageZoomDialog } from '~/components/ImageZoomDialog'
import { useTranslation } from '~/i18n'
import { bytesToFile, getTrustedFolderFsAPI } from '~/lib/trusted-folders'

export function TrustedFolderImagePreview({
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
  const [url, setUrl] = useState<string | null>(null)
  const [zoomOpen, setZoomOpen] = useState(false)
  const onDimensionsRef = useRef(onDimensions)
  onDimensionsRef.current = onDimensions

  useEffect(() => {
    setUrl(null)
    setZoomOpen(false)
    let revoked = false
    let objectUrl: string | null = null
    void (async () => {
      const fs = getTrustedFolderFsAPI()
      if (!fs) return
      try {
        const file = await fs.readFile(path)
        const blob = bytesToFile(file.name, file.bytes, file.mime)
        objectUrl = URL.createObjectURL(blob)
        if (!revoked) setUrl(objectUrl)
      } catch {
        if (!revoked) setUrl(null)
      }
    })()
    return () => {
      revoked = true
      setUrl(null)
      setZoomOpen(false)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  const reportSize = (image: HTMLImageElement) => {
    if (image.naturalWidth < 1 || image.naturalHeight < 1) return
    onDimensionsRef.current?.({ width: image.naturalWidth, height: image.naturalHeight })
  }

  if (!url) {
    if (compact) {
      return (
        <div className="flex h-full min-h-16 items-center justify-center rounded-sm bg-muted/40">
          <File className="h-5 w-5 text-muted-foreground" aria-hidden />
        </div>
      )
    }
    return <Skeleton className="min-h-36 w-full rounded-md" />
  }

  const image = (
    <img
      src={url}
      alt={alt}
      onLoad={(event) => reportSize(event.currentTarget)}
      className={
        compact
          ? 'h-full w-full rounded-sm bg-muted/20 object-cover'
          : 'max-h-44 w-full bg-muted/20 object-contain'
      }
      draggable={false}
    />
  )

  if (compact) return image

  return (
    <>
      <button
        type="button"
        className="w-full cursor-zoom-in overflow-hidden rounded-md border bg-muted/20 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => setZoomOpen(true)}
        aria-label={t('entity.viewImage')}
        title={t('entity.viewImage')}
      >
        {image}
      </button>
      <ImageZoomDialog open={zoomOpen} onOpenChange={setZoomOpen} src={url} alt={alt} />
    </>
  )
}
