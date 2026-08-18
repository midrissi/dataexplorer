import { TrustedFolderPreviewEmpty } from '~/components/TrustedFolders/TrustedFolderPreviewEmpty'
import { TrustedFolderPreviewSelected } from '~/components/TrustedFolders/TrustedFolderPreviewSelected'
import {
  filesTemplateToken,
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
  if (!selected || (selected.kind !== 'file' && selected.kind !== 'directory')) {
    return <TrustedFolderPreviewEmpty randomToken={filesTemplateToken(folder.alias)} />
  }

  return (
    <TrustedFolderPreviewSelected
      key={selected.path}
      folder={folder}
      selected={selected}
      onPickFile={onPickFile}
      pickLabel={pickLabel}
    />
  )
}
