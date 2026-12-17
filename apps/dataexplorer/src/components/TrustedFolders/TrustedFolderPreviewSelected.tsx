import { Badge, Button } from '@4d/ui'
import { memo } from 'react'
import { TrustedFolderPreviewActions } from '~/components/TrustedFolders/TrustedFolderPreviewActions'
import { TrustedFolderPreviewFacts } from '~/components/TrustedFolders/TrustedFolderPreviewFacts'
import { TrustedFolderPreviewHero } from '~/components/TrustedFolders/TrustedFolderPreviewHero'
import { useTrustedFolderPreview } from '~/components/TrustedFolders/use-trusted-folder-preview'
import { getIntlLocale, useTranslation } from '~/i18n'
import {
  buildPreviewFacts,
  fileExtension,
  filesTemplateToken,
  posixDirname,
  relativePathFromRoot,
  type TrustedFolder,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import { formatBytes } from '~/lib/utils'

function TrustedFolderPreviewSelectedComponent({
  folder,
  selected,
  onPickFile,
  pickLabel,
}: {
  folder: TrustedFolder
  selected: TrustedFolderDirEntry
  onPickFile?: (entry: TrustedFolderDirEntry) => void
  pickLabel?: string
}) {
  const { t, language } = useTranslation()
  const locale = getIntlLocale(language)
  const { entry, children, dimensions, setDimensions, listingPending, statPending } =
    useTrustedFolderPreview(selected)

  const relative = entry.kind === 'file' ? relativePathFromRoot(folder.path, entry.path) : ''
  const dirRelative =
    entry.kind === 'directory'
      ? relativePathFromRoot(folder.path, entry.path)
      : relative
        ? posixDirname(relative)
        : ''
  const ext = entry.kind === 'file' ? fileExtension(entry.name) : ''
  const randomToken = filesTemplateToken(folder.alias)
  const fileToken = relative ? filesTemplateToken(folder.alias, relative) : null
  const typeGlob = ext ? filesTemplateToken(folder.alias, `**/*.${ext}`) : null
  const folderGlob = filesTemplateToken(folder.alias, dirRelative ? `${dirRelative}/**` : '**')
  const hereGlob =
    ext && entry.kind === 'file'
      ? filesTemplateToken(folder.alias, dirRelative ? `${dirRelative}/*.${ext}` : `*.${ext}`)
      : null

  const facts = buildPreviewFacts({
    entry,
    children,
    dimensions,
    t,
    formatBytes,
    locale,
    listingPending,
    statPending,
  })
  const subtitle = relative || dirRelative
  const showSubtitle = Boolean(subtitle && subtitle !== entry.name)

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-auto p-2">
        <TrustedFolderPreviewHero
          entry={entry}
          alt={entry.name}
          statPending={statPending}
          onDimensions={entry.kind === 'file' ? setDimensions : undefined}
        />

        <div className="min-w-0 space-y-1">
          <Badge variant="muted" className="text-[10px] font-normal">
            {entry.kind === 'directory'
              ? t('trustedFolders.kindFolder')
              : t('trustedFolders.kindFile')}
          </Badge>
          <h2 className="text-sm leading-snug font-medium break-all" title={entry.name}>
            {entry.name}
          </h2>
          {showSubtitle ? (
            <p className="text-muted-foreground truncate font-mono text-[10px]" title={subtitle}>
              {subtitle}
            </p>
          ) : null}
        </div>

        <TrustedFolderPreviewFacts facts={facts} />

        <TrustedFolderPreviewActions
          fileToken={fileToken}
          typeGlob={typeGlob}
          hereGlob={hereGlob}
          folderGlob={folderGlob}
          randomToken={randomToken}
        />
      </div>

      {onPickFile && entry.kind === 'file' ? (
        <div className="border-border/60 shrink-0 border-t p-2">
          <Button type="button" size="xs" className="w-full" onClick={() => onPickFile(entry)}>
            {pickLabel ?? t('trustedFolders.useFile')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export const TrustedFolderPreviewSelected = memo(
  TrustedFolderPreviewSelectedComponent,
  (prev, next) =>
    prev.pickLabel === next.pickLabel &&
    prev.onPickFile === next.onPickFile &&
    prev.folder.id === next.folder.id &&
    prev.folder.path === next.folder.path &&
    prev.folder.alias === next.folder.alias &&
    prev.selected.path === next.selected.path &&
    prev.selected.kind === next.selected.kind &&
    prev.selected.name === next.selected.name &&
    prev.selected.size === next.selected.size &&
    prev.selected.modifiedMs === next.selected.modifiedMs &&
    prev.selected.childCount === next.selected.childCount
)
