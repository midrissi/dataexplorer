import { Button } from '@4d/ui'
import { File } from 'lucide-react'
import { TrustedFolderCopyButton } from '~/components/TrustedFolders/TrustedFolderCopyButton'
import { TrustedFolderImagePreview } from '~/components/TrustedFolders/TrustedFolderImagePreview'
import { useTranslation } from '~/i18n'
import {
  fileExtension,
  filesTemplateToken,
  isImageFileName,
  posixDirname,
  relativePathFromRoot,
  type TrustedFolder,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'

export function TrustedFolderPreviewPane({
  folder,
  selected,
  onPickFile,
  pickLabel,
}: {
  folder: TrustedFolder
  selected: TrustedFolderDirEntry | null
  onPickFile?: (entry: TrustedFolderDirEntry) => void
  pickLabel?: string
}) {
  const { t } = useTranslation()
  const relative =
    selected && selected.kind === 'file' ? relativePathFromRoot(folder.path, selected.path) : ''
  const dirRelative =
    selected?.kind === 'directory'
      ? relativePathFromRoot(folder.path, selected.path)
      : relative
        ? posixDirname(relative)
        : ''
  const ext = selected?.kind === 'file' ? fileExtension(selected.name) : ''
  const randomToken = filesTemplateToken(folder.alias)
  const fileToken = relative ? filesTemplateToken(folder.alias, relative) : null
  const typeGlob = ext ? filesTemplateToken(folder.alias, `**/*.${ext}`) : null
  const folderGlob = filesTemplateToken(folder.alias, dirRelative ? `${dirRelative}/**` : '**')
  const hereGlob =
    ext && selected?.kind === 'file'
      ? filesTemplateToken(folder.alias, dirRelative ? `${dirRelative}/*.${ext}` : `*.${ext}`)
      : null

  if (!selected || (selected.kind !== 'file' && selected.kind !== 'directory')) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-3 text-center">
        <p className="text-muted-foreground text-xs">{t('trustedFolders.selectFileHint')}</p>
        <TrustedFolderCopyButton
          value={randomToken}
          label={t('trustedFolders.copyRandomTemplate')}
        />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-2">
      {selected.kind === 'file' && isImageFileName(selected.name) ? (
        <TrustedFolderImagePreview path={selected.path} />
      ) : (
        <div className="flex min-h-24 shrink-0 items-center justify-center rounded-md border border-dashed bg-muted/20">
          <File className="h-6 w-6 text-muted-foreground" />
        </div>
      )}
      <p
        className="min-w-0 truncate font-mono text-[11px]"
        title={relative || dirRelative || selected.name}
      >
        {relative || dirRelative || selected.name}
      </p>
      <div className="flex flex-col gap-1">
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
      {onPickFile && selected.kind === 'file' ? (
        <Button type="button" size="xs" onClick={() => onPickFile(selected)}>
          {pickLabel ?? t('trustedFolders.useFile')}
        </Button>
      ) : null}
    </div>
  )
}
