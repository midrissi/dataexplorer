import { Popover, PopoverContent, PopoverTrigger, Value } from '@4d/ui'
import type { ICellRendererParams } from 'ag-grid-community'
import { useCallback, useEffect, useRef, useState } from 'react'
import { DeferredImage } from '~/components/DeferredImage'
import { ImageZoomDialog } from '~/components/ImageZoomDialog'
import { useTranslation } from '~/i18n'
import { getImageUri } from '~/lib/fieldPaths'

/** Image cell renderer — thumbnail; hover previews, click opens a zoomable modal. */
export function ImageCellRenderer(props: ICellRendererParams) {
  const { t } = useTranslation()
  const value = props.value
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [open, setOpen] = useState(false)
  const [zoomOpen, setZoomOpen] = useState(false)

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current != null) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const openPreview = useCallback(() => {
    if (zoomOpen) return
    clearCloseTimer()
    setOpen(true)
  }, [clearCloseTimer, zoomOpen])

  const scheduleClosePreview = useCallback(() => {
    clearCloseTimer()
    closeTimerRef.current = setTimeout(() => {
      setOpen(false)
      closeTimerRef.current = null
    }, 200)
  }, [clearCloseTimer])

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer])

  if (value === null || value === undefined) {
    return <Value.Null />
  }

  if (!getImageUri(value)) {
    return <Value.Null />
  }

  const fieldName = typeof props.colDef?.field === 'string' ? props.colDef.field : 'Image'

  return (
    <div className="flex h-full items-center justify-center">
      <Popover open={open} onOpenChange={setOpen} modal={false}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="focus-visible:ring-ring inline-flex cursor-zoom-in border-0 bg-transparent p-0 focus-visible:ring-2 focus-visible:outline-none"
            onMouseEnter={openPreview}
            onMouseLeave={scheduleClosePreview}
            onFocus={openPreview}
            onBlur={scheduleClosePreview}
            onClick={(e) => {
              e.stopPropagation()
              clearCloseTimer()
              setOpen(false)
              setZoomOpen(true)
            }}
            onMouseDown={(e) => {
              e.stopPropagation()
            }}
            aria-label={t('entity.viewImage')}
          >
            <DeferredImage
              value={value}
              alt={fieldName}
              className="h-5 w-5 rounded-full object-cover"
              loading="eager"
            />
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="right"
          align="center"
          sideOffset={8}
          className="w-auto max-w-[min(24rem,90vw)] overflow-hidden p-2"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onMouseEnter={openPreview}
          onMouseLeave={scheduleClosePreview}
        >
          <button
            type="button"
            className="focus-visible:ring-ring cursor-zoom-in border-0 bg-transparent p-0 focus-visible:ring-2 focus-visible:outline-none"
            onClick={(e) => {
              e.stopPropagation()
              setOpen(false)
              setZoomOpen(true)
            }}
            aria-label={t('entity.viewImage')}
          >
            <DeferredImage
              value={value}
              alt={fieldName}
              className="max-h-[min(20rem,60vh)] max-w-[min(20rem,80vw)] rounded-md object-contain"
              loading="eager"
            />
          </button>
        </PopoverContent>
      </Popover>
      <ImageZoomDialog open={zoomOpen} onOpenChange={setZoomOpen} value={value} alt={fieldName} />
    </div>
  )
}
