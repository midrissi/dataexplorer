import { ImageZoomDialog } from '@4d/ui'

export function ChatImagePreviewDialog({
  open,
  path,
  url,
  onOpenChange,
}: {
  open: boolean
  path: string | null
  url: string | null
  onOpenChange: (open: boolean) => void
}) {
  const fileName = path?.split('/').pop() ?? path ?? ''

  return <ImageZoomDialog open={open} onOpenChange={onOpenChange} src={url} alt={fileName} />
}
