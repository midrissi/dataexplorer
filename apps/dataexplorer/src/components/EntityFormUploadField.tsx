import { Button, cn, Label, SegmentedControl, type SegmentedControlOption } from '@4d/ui'
import { Braces, Check, File, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { EntityUploadEmptyPanel } from '~/components/EntityUploadEmptyPanel'
import { TrustedFileTemplateField } from '~/components/TrustedFolders/TrustedFileTemplateField'
import { TrustedFolderUploadButton } from '~/components/TrustedFolders/TrustedFolderUploadButton'
import { useTranslation } from '~/i18n'
import { api } from '~/lib/api'
import { type EntityFormFieldMode, fileDisplayValue } from '~/lib/entity-form-field-mode'
import type { EnvTemplateThis } from '~/lib/env/this-context'

export function EntityFormUploadField({
  attr,
  fieldValue,
  thisRoot,
  mode,
  onModeChange,
  onFieldChange,
  fieldIdPrefix,
}: {
  attr: { name: string; type: string }
  fieldValue: unknown
  thisRoot: EnvTemplateThis
  mode: EntityFormFieldMode
  onModeChange: (next: EntityFormFieldMode, applyToAll: boolean) => void
  onFieldChange: (field: string, value: unknown) => void
  fieldIdPrefix: string
}) {
  const { t } = useTranslation()
  const isImage = attr.type === 'image'
  const hasUpload = fieldValue && typeof fieldValue === 'object' && 'ID' in fieldValue
  const [uploading, setUploading] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fieldId = `${fieldIdPrefix}-${attr.name}`

  const handleFileUpload = useCallback(
    async (file: File) => {
      setUploading(true)
      try {
        const isImageFile =
          isImage && (file.type.startsWith('image/') || file.type === 'application/pdf')
        const result = await api.uploadFile(file, isImageFile)
        onFieldChange(attr.name, { ID: result.ID })
        setFileName(file.name)
      } catch (err) {
        alert(err instanceof Error ? err.message : t('entity.failedToUploadFile'))
      } finally {
        setUploading(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    },
    [attr.name, isImage, onFieldChange, t]
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) void handleFileUpload(file)
    },
    [handleFileUpload]
  )

  const handleRemove = useCallback(() => {
    onFieldChange(attr.name, null)
    setFileName(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [attr.name, onFieldChange])

  const [isDragging, setIsDragging] = useState(false)
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])
  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])
  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      const file = e.dataTransfer.files?.[0]
      if (file) void handleFileUpload(file)
    },
    [handleFileUpload]
  )

  const modeOptions = useMemo((): SegmentedControlOption<EntityFormFieldMode>[] => {
    return [
      {
        value: 'value',
        label: isImage ? t('entity.fieldModeImage') : t('entity.fieldModeFile'),
        icon: isImage ? ImageIcon : File,
        ariaLabel: isImage
          ? t('entity.fieldModeImageAria', { field: attr.name })
          : t('entity.fieldModeFileAria', { field: attr.name }),
      },
      {
        value: 'template',
        label: t('entity.fieldModeTemplate'),
        icon: Braces,
        ariaLabel: t('entity.fieldModeTemplateAria', { field: attr.name }),
      },
    ]
  }, [attr.name, isImage, t])

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={fieldId} className="text-sm">
          {attr.name}
        </Label>
        <SegmentedControl
          value={mode}
          options={modeOptions}
          onValueChange={(next, event) => onModeChange(next, event.shiftKey)}
          aria-label={t('entity.fieldModeGroupAria', { field: attr.name })}
          title={t('entity.fieldModeShiftClickHint')}
        />
      </div>
      {mode === 'template' ? (
        <TrustedFileTemplateField
          id={fieldId}
          value={fileDisplayValue(fieldValue)}
          onChange={(value) => onFieldChange(attr.name, value === '' ? null : value)}
          placeholder={
            isImage ? t('entity.imageOrTemplatePlaceholder') : t('entity.fileOrTemplatePlaceholder')
          }
          thisRoot={thisRoot}
          field={{ name: attr.name, type: attr.type }}
        />
      ) : (
        <>
          <section
            className={cn(
              'rounded-lg transition-colors',
              isDragging && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
              'cursor-pointer'
            )}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={(event) => {
              const el = event.target instanceof Element ? event.target : null
              if (el?.closest('[role="dialog"]')) return
              if (!uploading) fileInputRef.current?.click()
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                e.preventDefault()
                fileInputRef.current?.click()
              }
            }}
            aria-label={isImage ? t('entity.imageDropZoneAria') : t('entity.fileDropZoneAria')}
          >
            {hasUpload || fileName ? (
              <EmptyPanel
                icon={isImage ? ImageIcon : File}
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
                      accept={isImage ? 'image/*,.pdf' : undefined}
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
                }
              />
            ) : (
              <EntityUploadEmptyPanel
                variant={isImage ? 'image' : 'file'}
                isDragging={isDragging}
                uploading={uploading}
                onBrowse={(event) => {
                  event.stopPropagation()
                  fileInputRef.current?.click()
                }}
                onTrustedFile={(file) => void handleFileUpload(file)}
              />
            )}
          </section>
          <input
            ref={fileInputRef}
            type="file"
            accept={isImage ? 'image/*,.pdf' : undefined}
            onChange={handleFileSelect}
            className="hidden"
          />
        </>
      )}
    </div>
  )
}
