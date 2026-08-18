import { File } from 'lucide-react'
import { useEffect, useState } from 'react'
import { bytesToFile, getTrustedFolderFsAPI } from '~/lib/trusted-folders'

export function TrustedFolderImagePreview({
  path,
  compact = false,
}: {
  path: string
  compact?: boolean
}) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let revoked = false
    let objectUrl: string | null = null
    void (async () => {
      const fs = getTrustedFolderFsAPI()
      if (!fs) return
      try {
        const file = await fs.readFile(path)
        const blob = bytesToFile(file.name, file.bytes, file.mime)
        objectUrl = URL.createObjectURL(blob)
        if (!revoked) setUrl(objectUrl)
      } catch {
        if (!revoked) setUrl(null)
      }
    })()
    return () => {
      revoked = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  if (!url) {
    return (
      <div
        className={
          compact
            ? 'flex h-16 items-center justify-center rounded-sm bg-muted/40'
            : 'flex min-h-24 flex-1 items-center justify-center rounded-md border border-dashed bg-muted/20'
        }
      >
        <File
          className={compact ? 'h-5 w-5 text-muted-foreground' : 'h-6 w-6 text-muted-foreground'}
        />
      </div>
    )
  }

  return (
    <img
      src={url}
      alt=""
      className={
        compact
          ? 'h-16 w-full rounded-sm bg-muted/20 object-cover'
          : 'max-h-40 w-full rounded-md border bg-muted/20 object-contain'
      }
    />
  )
}
