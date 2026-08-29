import { Button } from '@4d/ui'
import { FileWarning } from 'lucide-react'

const DEFAULT_MESSAGE =
  'The file is not displayed in the text editor because it is either binary or uses an unsupported text encoding.'

export function BinaryFileNotice({
  message = DEFAULT_MESSAGE,
  onOpenAnyway,
}: {
  message?: string
  onOpenAnyway: () => void
}) {
  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <FileWarning className="size-8 text-muted-foreground" aria-hidden />
      <p className="max-w-md text-muted-foreground text-sm leading-relaxed">{message}</p>
      <Button type="button" variant="outline" size="sm" onClick={onOpenAnyway}>
        Open Anyway
      </Button>
    </div>
  )
}
