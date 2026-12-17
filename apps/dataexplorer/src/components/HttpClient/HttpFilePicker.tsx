import { Button, cn } from '@4d/ui'
import { FileUp, Paperclip, X } from 'lucide-react'
import { type ChangeEvent, type DragEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from '~/i18n'
import { subscribeDesktopFileDragState, subscribeDesktopFileDrop } from '~/lib/desktop-file-drop'
import { formatByteSize } from '~/lib/http-client'
import { contentTypeFromFileName, extensionLabel, fileExtensionTone } from '~/lib/trusted-folders'

export function HttpFilePicker({
  fileName,
  contentType,
  fileSize,
  onPick,
  onClear,
  variant = 'inline',
  className,
  accept,
}: {
  fileName?: string
  contentType?: string
  fileSize?: number
  onPick: (file: File) => void
  onClear?: () => void
  variant?: 'inline' | 'panel'
  className?: string
  accept?: string
}) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)
  const [dragging, setDragging] = useState(false)
  const hasFile = Boolean(fileName)
  const selectedName = fileName ?? ''
  const selectedExt = extensionLabel(selectedName)
  const selectedTone = fileExtensionTone(selectedName)

  const openPicker = () => {
    inputRef.current?.click()
  }

  const applyFile = useCallback(
    (file: File | undefined | null) => {
      if (!file) return
      onPick(file)
      if (inputRef.current) inputRef.current.value = ''
    },
    [onPick]
  )

  const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    applyFile(event.target.files?.[0])
  }

  useEffect(
    () =>
      subscribeDesktopFileDrop((dropped) => {
        const bytes = Uint8Array.from(dropped.bytes)
        applyFile(
          new File([bytes], dropped.name, {
            type: dropped.type || contentTypeFromFileName(dropped.name),
          })
        )
      }),
    [applyFile]
  )

  useEffect(() => subscribeDesktopFileDragState(setDragging), [])

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = 0
    setDragging(false)
    applyFile(event.dataTransfer.files?.[0])
  }

  const onDragEnter = (event: DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (!Array.from(event.dataTransfer.types).includes('Files')) return
    dragDepthRef.current += 1
    setDragging(true)
  }

  const onDragOver = (event: DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
  }

  const onDragLeave = (event: DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setDragging(false)
  }

  const hiddenInput = (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      className="sr-only"
      tabIndex={-1}
      onChange={onInputChange}
    />
  )

  if (variant === 'panel') {
    return (
      <div className={cn('space-y-2', className)}>
        {hiddenInput}
        {hasFile ? (
          // biome-ignore lint/a11y/noStaticElementInteractions: drop target wraps replace/clear controls
          <div
            className={cn(
              'bg-muted/25 flex items-center gap-3 rounded-md border px-3 py-2.5 transition-colors',
              dragging && 'border-primary bg-primary/5'
            )}
            onDrop={onDrop}
            onDragEnter={onDragEnter}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
          >
            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold tracking-wide',
                selectedTone
              )}
              aria-hidden
            >
              {selectedExt}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-sm font-medium">{selectedName}</p>
              <p className="text-muted-foreground truncate text-[11px]">
                {[fileSize !== undefined ? formatByteSize(fileSize) : null, contentType || null]
                  .filter(Boolean)
                  .join(' · ') || t('httpClient.fileReady')}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={openPicker}
              >
                {t('httpClient.replaceFile')}
              </Button>
              {onClear ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive h-7 w-7"
                  onClick={onClear}
                  aria-label={t('httpClient.clearFile')}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={openPicker}
            onDrop={onDrop}
            onDragEnter={onDragEnter}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            className={cn(
              'flex w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-5 text-center transition-colors',
              'hover:border-primary/40 hover:bg-muted/30',
              'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none',
              dragging && 'border-primary bg-primary/5'
            )}
          >
            <span
              className={cn(
                'bg-primary/10 text-primary flex h-8 w-8 items-center justify-center rounded-full transition-transform',
                dragging && 'scale-105'
              )}
            >
              <FileUp className="h-4 w-4" />
            </span>
            <div className="space-y-0.5">
              <p className="text-sm font-medium">
                {dragging ? t('httpClient.dropFileHere') : t('httpClient.chooseBinaryTitle')}
              </p>
              <p className="text-muted-foreground max-w-xs text-xs">
                {dragging ? t('httpClient.dropFileHere') : t('httpClient.dropOrChooseFile')}
              </p>
            </div>
            <span className="bg-background mt-1 inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium shadow-sm">
              <Paperclip className="text-muted-foreground h-3 w-3" />
              {t('httpClient.chooseFile')}
            </span>
          </button>
        )}
      </div>
    )
  }

  if (hasFile) {
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: drop target wraps replace/clear controls
      <div
        className={cn(
          'relative flex h-8 min-w-0 items-center gap-1.5 px-1.5',
          dragging && 'bg-primary/5',
          className
        )}
        onDrop={onDrop}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
      >
        {hiddenInput}
        <button
          type="button"
          onClick={openPicker}
          className="hover:bg-muted/50 focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-1.5 rounded-sm px-0.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
          title={t('httpClient.replaceFile')}
        >
          <span
            className={cn(
              'flex h-5 w-5 shrink-0 items-center justify-center rounded text-[8px] font-semibold tracking-wide',
              selectedTone
            )}
            aria-hidden
          >
            {selectedExt.slice(0, 3)}
          </span>
          <span className="text-foreground min-w-0 flex-1 truncate font-mono text-[11px]">
            {selectedName}
          </span>
          {fileSize !== undefined ? (
            <span className="bg-muted/80 text-muted-foreground shrink-0 rounded px-1 py-px text-[9px] tabular-nums">
              {formatByteSize(fileSize)}
            </span>
          ) : null}
        </button>
        {onClear ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive h-6 w-6 shrink-0"
            onClick={onClear}
            aria-label={t('httpClient.clearFile')}
          >
            <X className="h-3 w-3" />
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={openPicker}
      onDrop={onDrop}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      className={cn(
        'relative flex h-8 w-full min-w-0 items-center gap-1.5 px-2 text-left transition-colors',
        'text-muted-foreground hover:bg-muted/40 hover:text-foreground',
        'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none',
        dragging && 'bg-primary/5 text-foreground',
        className
      )}
    >
      {hiddenInput}
      <span className="border-border/80 bg-muted/40 flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border border-dashed">
        <Paperclip className="h-3 w-3" />
      </span>
      <span className="truncate text-[11px]">
        {dragging ? t('httpClient.dropFileHere') : t('httpClient.chooseFile')}
      </span>
    </button>
  )
}
