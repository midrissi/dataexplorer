import { cn } from '@4d/ui'
import { File, Folder } from 'lucide-react'
import { memo } from 'react'
import { TrustedFolderImagePreview } from '~/components/TrustedFolders/TrustedFolderImagePreview'
import { TrustedFolderTextPreview } from '~/components/TrustedFolders/TrustedFolderTextPreview'
import {
  extensionLabel,
  fileExtensionTone,
  isImageFileName,
  isTextPreviewableFileName,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'

function TrustedFolderPreviewHeroComponent({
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

  if (!isDir && isTextPreviewableFileName(entry.name)) {
    return <TrustedFolderTextPreview path={entry.path} fileName={entry.name} />
  }

  return (
    <div
      className={cn(
        'flex h-36 flex-col items-center justify-center gap-2 rounded-md border',
        isDir ? 'border-primary/20 bg-primary/10' : 'border-border/70 border-dashed bg-muted/20'
      )}
      aria-hidden
    >
      {isDir ? (
        <Folder className="h-10 w-10 text-primary" />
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

export const TrustedFolderPreviewHero = memo(
  TrustedFolderPreviewHeroComponent,
  (prev, next) =>
    prev.alt === next.alt &&
    prev.entry.path === next.entry.path &&
    prev.entry.kind === next.entry.kind &&
    prev.entry.name === next.entry.name
)
