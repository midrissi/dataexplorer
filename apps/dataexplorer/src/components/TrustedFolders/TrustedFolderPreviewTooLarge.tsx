import { FileX } from 'lucide-react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { useTranslation } from '~/i18n'
import { TEXT_PREVIEW_MAX_FILE_BYTES } from '~/lib/trusted-folders'
import { formatBytes } from '~/lib/utils'

export function TrustedFolderPreviewTooLarge({ size }: { size: number }) {
  const { t } = useTranslation()
  return (
    <EmptyPanel
      icon={FileX}
      title={t('trustedFolders.textPreviewTooLargeTitle')}
      description={t('trustedFolders.textPreviewTooLargeDescription', {
        size: formatBytes(size),
        limit: formatBytes(TEXT_PREVIEW_MAX_FILE_BYTES),
      })}
      size="sm"
      bordered
      ghost="rows"
      className="min-h-36"
    />
  )
}
