import { useCallback, useRef } from 'react'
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
  showPickAction = true,
}: {
  folder: TrustedFolder
  selected: TrustedFolderDirEntry | null
  onPickFile?: (entry: TrustedFolderDirEntry) => void
  pickLabel?: string
  showPickAction?: boolean
}) {
  const onPickFileRef = useRef(onPickFile)
  onPickFileRef.current = onPickFile
  const pickFile = useCallback((entry: TrustedFolderDirEntry) => {
    onPickFileRef.current?.(entry)
  }, [])

  if (!selected || (selected.kind !== 'file' && selected.kind !== 'directory')) {
    return <TrustedFolderPreviewEmpty randomToken={filesTemplateToken(folder.alias)} />
  }

  return (
    <TrustedFolderPreviewSelected
      folder={folder}
      selected={selected}
      onPickFile={showPickAction ? pickFile : undefined}
      pickLabel={pickLabel}
    />
  )
}
