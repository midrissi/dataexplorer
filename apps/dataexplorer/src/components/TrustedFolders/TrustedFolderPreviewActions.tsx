import { TrustedFolderCopyButton } from '~/components/TrustedFolders/TrustedFolderCopyButton'
import { useTranslation } from '~/i18n'

export function TrustedFolderPreviewActions({
  fileToken,
  typeGlob,
  hereGlob,
  folderGlob,
  randomToken,
}: {
  fileToken: string | null
  typeGlob: string | null
  hereGlob: string | null
  folderGlob: string
  randomToken: string
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-1">
      <p className="text-muted-foreground px-0.5 text-[10px] font-medium">
        {t('trustedFolders.templates')}
      </p>
      {fileToken ? (
        <TrustedFolderCopyButton value={fileToken} label={t('trustedFolders.copyFileTemplate')} />
      ) : null}
      {typeGlob ? (
        <TrustedFolderCopyButton value={typeGlob} label={t('trustedFolders.copyGlobRecursive')} />
      ) : null}
      {hereGlob ? (
        <TrustedFolderCopyButton
          value={hereGlob}
          label={t('trustedFolders.copyGlobHere')}
          variant="ghost"
        />
      ) : (
        <TrustedFolderCopyButton value={folderGlob} label={t('trustedFolders.copyFolderGlob')} />
      )}
      <TrustedFolderCopyButton
        value={randomToken}
        label={t('trustedFolders.copyRandomTemplate')}
        variant="ghost"
      />
    </div>
  )
}
