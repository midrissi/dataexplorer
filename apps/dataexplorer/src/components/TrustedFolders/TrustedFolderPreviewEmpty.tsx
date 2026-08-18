import { FolderSearch } from 'lucide-react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { TrustedFolderCopyButton } from '~/components/TrustedFolders/TrustedFolderCopyButton'
import { useTranslation } from '~/i18n'

export function TrustedFolderPreviewEmpty({ randomToken }: { randomToken: string }) {
  const { t } = useTranslation()
  return (
    <EmptyPanel
      icon={FolderSearch}
      title={t('trustedFolders.selectTitle')}
      description={t('trustedFolders.selectFileHint')}
      size="sm"
      ghost="none"
      align="center"
      className="min-h-0 flex-1 px-3"
      action={
        <TrustedFolderCopyButton
          value={randomToken}
          label={t('trustedFolders.copyRandomTemplate')}
          className="w-auto"
        />
      }
    />
  )
}
