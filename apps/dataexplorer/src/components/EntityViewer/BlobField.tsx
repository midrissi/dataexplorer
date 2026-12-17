import { Button, cn, Label } from '@4d/ui'
import { Check, File, FileText, Loader2, Upload, X } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { BinaryObjectViewer } from '~/components/BinaryObjectViewer'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { EntityUploadEmptyPanel } from '~/components/EntityUploadEmptyPanel'
import { TrustedFolderUploadButton } from '~/components/TrustedFolders/TrustedFolderUploadButton'
import { useTranslation } from '~/i18n'
import { api } from '~/lib/api'
import { getDeferredBlobUrl } from '~/lib/entity-viewer/deferred'

export function BlobField({
  attr,
  entity,
  isEditing,
  isReadonly,
  onFieldChange,
}: {
  attr: { name: string; readOnly?: boolean }
  entity: Record<string, unknown>
  isEditing: boolean
  isReadonly: boolean
  onFieldChange: (field: string, value: unknown) => void
}) {
  const { t } = useTranslation()
  const value = entity[attr.name]
  // An existing, unmodified BLOB comes back as a deferred download URI.
  const existingBlobUrl = getDeferredBlobUrl(value)
  const hasUpload = (value && typeof value === 'object' && 'ID' in value) || existingBlobUrl != null
  const [uploading, setUploading] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fieldId = `field-${attr.name}`

  const handleFileUpload = useCallback(
    async (file: File) => {
      if (!file || !isEditing || isReadonly) return
      setUploading(true)
      try {
        const result = await api.uploadFile(file, false)
        onFieldChange(attr.name, { ID: result.ID })
        setFileName(file.name)
      } catch (err) {
        alert(err instanceof Error ? err.message : t('entity.failedToUploadFile'))
      } finally {
        setUploading(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    },
    [attr.name, isEditing, isReadonly, onFieldChange, t]
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) void handleFileUpload(file)
    },
    [handleFileUpload]
  )

  const handleRemove = useCallback(() => {
    if (isReadonly) return
    onFieldChange(attr.name, null)
    setFileName(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [attr.name, isReadonly, onFieldChange])

  const [isDragging, setIsDragging] = useState(false)
  const handleDragEnter = useCallback(
    (e: React.DragEvent) => {
      if (!isEditing || isReadonly) return
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(true)
    },
    [isEditing, isReadonly]
  )
  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])
  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      if (!isEditing || isReadonly) return
      e.preventDefault()
      e.stopPropagation()
    },
    [isEditing, isReadonly]
  )
  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      if (!isEditing || isReadonly) return
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      const file = e.dataTransfer.files?.[0]
      if (file) void handleFileUpload(file)
    },
    [isEditing, isReadonly, handleFileUpload]
  )

  return (
    <div className="grid grid-cols-[minmax(180px,auto)_1fr] items-start gap-3">
      <Label htmlFor={fieldId} className="flex items-center gap-1.5 pt-2 text-sm">
        <span>{attr.name}</span>
      </Label>
      <div>
        {existingBlobUrl && !fileName && !isEditing ? (
          <BinaryObjectViewer url={existingBlobUrl} name={attr.name} />
        ) : (
          <section
            className={cn(
              'rounded-lg transition-colors',
              isDragging && 'ring-primary ring-offset-background ring-2 ring-offset-2',
              isEditing && !isReadonly && 'cursor-pointer'
            )}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={(event) => {
              const el = event.target instanceof Element ? event.target : null
              if (el?.closest('[role="dialog"]')) return
              if (isEditing && !isReadonly && !uploading) fileInputRef.current?.click()
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && isEditing && !isReadonly && !uploading) {
                e.preventDefault()
                fileInputRef.current?.click()
              }
            }}
            role={isEditing && !isReadonly ? 'button' : undefined}
            tabIndex={isEditing && !isReadonly ? 0 : undefined}
            aria-label={t('entity.fileDropZoneAria')}
          >
            {hasUpload || fileName ? (
              <EmptyPanel
                icon={File}
                badgeIcon={Check}
                badgeTone="primary"
                title={fileName ?? t('entity.fileUploaded')}
                ghost="none"
                bordered
                size="sm"
                className="min-h-28 w-full"
                contentClassName="max-w-xs"
                action={
                  <>
                    {existingBlobUrl && !fileName ? (
                      <a
                        href={existingBlobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="border-border bg-background hover:bg-muted inline-flex h-6 items-center gap-1 rounded-md border px-2 text-xs transition-colors"
                        title={t('common.openInNewTab')}
                      >
                        <FileText className="h-3 w-3" />
                        {t('entity.downloadBlob')}
                      </a>
                    ) : null}
                    {isEditing && !isReadonly ? (
                      <>
                        <EmptyPanelAction
                          icon={uploading ? Loader2 : Upload}
                          disabled={uploading}
                          className={uploading ? '[&_svg]:animate-spin' : undefined}
                          onClick={(event) => {
                            event.stopPropagation()
                            fileInputRef.current?.click()
                          }}
                        >
                          {uploading ? t('entity.uploading') : t('entity.replace')}
                        </EmptyPanelAction>
                        <TrustedFolderUploadButton
                          disabled={uploading}
                          size="xs"
                          onFile={(file) => void handleFileUpload(file)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleRemove()
                          }}
                          disabled={uploading}
                          className="text-destructive hover:text-destructive"
                        >
                          <X />
                          {t('common.remove')}
                        </Button>
                      </>
                    ) : null}
                  </>
                }
              />
            ) : (
              <EntityUploadEmptyPanel
                variant="file"
                isDragging={isDragging}
                uploading={uploading}
                showActions={isEditing && !isReadonly}
                onBrowse={(event) => {
                  event.stopPropagation()
                  fileInputRef.current?.click()
                }}
                onTrustedFile={(file) => void handleFileUpload(file)}
              />
            )}
          </section>
        )}
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          className="hidden"
          disabled={isReadonly || !isEditing}
        />
      </div>
    </div>
  )
}
