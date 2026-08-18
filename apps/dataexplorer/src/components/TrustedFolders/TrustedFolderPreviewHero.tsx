import { cn } from '@4d/ui'
import { File, Folder } from 'lucide-react'
import { TrustedFolderImagePreview } from '~/components/TrustedFolders/TrustedFolderImagePreview'
import {
  extensionLabel,
  fileExtensionTone,
  isImageFileName,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'

export function TrustedFolderPreviewHero({
  entry,
  alt,
  onDimensions,
}: {
  entry: TrustedFolderDirEntry
  alt: string
  onDimensions?: (size: { width: number; height: number }) => void
}) {
  const isDir = entry.kind === 'directory'

  if (!isDir && isImageFileName(entry.name)) {
    return <TrustedFolderImagePreview path={entry.path} alt={alt} onDimensions={onDimensions} />
  }

  return (
    <div
      className={cn(
        'flex min-h-28 flex-col items-center justify-center gap-2 rounded-md border',
        isDir ? 'border-amber-500/20 bg-amber-500/10' : 'border-border/70 border-dashed bg-muted/20'
      )}
      aria-hidden
    >
      {isDir ? (
        <Folder className="h-10 w-10 text-amber-600 dark:text-amber-400" />
      ) : (
        <>
          <File className="h-9 w-9 text-muted-foreground" />
          <span
            className={cn(
              'rounded px-1.5 py-0.5 font-mono text-[10px]',
              fileExtensionTone(entry.name)
            )}
          >
            {extensionLabel(entry.name)}
          </span>
        </>
      )}
    </div>
  )
}
