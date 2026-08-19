import { cn } from '@4d/ui'
import { File, FileText, Image as ImageIcon, Loader2, Upload } from 'lucide-react'
import type { MouseEvent } from 'react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { TrustedFolderUploadButton } from '~/components/TrustedFolders/TrustedFolderUploadButton'
import { useTranslation } from '~/i18n'

export function EntityUploadEmptyPanel({
  variant,
  isDragging,
  uploading,
  onBrowse,
  onTrustedFile,
  showActions = true,
}: {
  variant: 'image' | 'file'
  isDragging: boolean
  uploading: boolean
  onBrowse: (event: MouseEvent<HTMLButtonElement>) => void
  onTrustedFile: (file: File) => void | Promise<void>
  showActions?: boolean
}) {
  const { t } = useTranslation()
  const isImage = variant === 'image'
  const title = isDragging
    ? isImage
      ? t('entity.dropImageOrPdfHere')
      : t('entity.dropFileHere')
    : isImage
      ? t('entity.noImage')
      : t('entity.noFile')
  const description = isDragging
    ? undefined
    : showActions
      ? t('entity.uploadEmptyHint')
      : isImage
        ? t('entity.noImageDescription')
        : t('entity.noFileDescription')

  return (
    <EmptyPanel
      icon={isImage ? ImageIcon : File}
      badgeIcon={showActions ? Upload : undefined}
      badgeTone="primary"
      title={title}
      description={description}
      chips={
        isImage && !isDragging
          ? [
              { label: t('entity.fieldModeImage'), icon: ImageIcon, tone: 'primary' },
              { label: t('entity.uploadChipPdf'), icon: FileText, tone: 'cyan' },
            ]
          : undefined
      }
      ghost={isImage ? 'cards' : 'rows'}
      bordered
      size="sm"
      className={cn('min-h-36 w-full', isDragging && 'border-primary bg-primary/5')}
      contentClassName="max-w-xs"
      action={
        showActions ? (
          <>
            <EmptyPanelAction
              icon={uploading ? Loader2 : Upload}
              disabled={uploading}
              className={uploading ? '[&_svg]:animate-spin' : undefined}
              onClick={onBrowse}
            >
              {uploading
                ? t('entity.uploading')
                : isImage
                  ? t('entity.uploadImageOrPdf')
                  : t('entity.uploadFile')}
            </EmptyPanelAction>
            <TrustedFolderUploadButton
              disabled={uploading}
              size="xs"
              accept={isImage ? 'image/*,.pdf' : undefined}
              onFile={onTrustedFile}
            />
          </>
        ) : undefined
      }
    />
  )
}
