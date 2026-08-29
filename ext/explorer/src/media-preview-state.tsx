import type { LucideIcon } from 'lucide-react'
import { FileWarning, ImageOff, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'

export function MediaPreviewChrome({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex shrink-0 items-center border-border/70 border-b bg-muted/25 px-3 py-1.5 text-muted-foreground text-xs">
        <span className="truncate font-medium text-foreground/80">{title}</span>
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  )
}

export function MediaPreviewLoading({ label }: { label: string }) {
  return (
    <div className="flex h-full items-center justify-center px-4">
      <div className="fade-in-0 zoom-in-95 flex max-w-xs animate-in flex-col items-center text-center duration-200">
        <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-muted/40 shadow-sm">
          <LoaderCircle className="size-5 animate-spin text-muted-foreground" aria-hidden />
        </div>
        <p className="text-muted-foreground text-sm">{label}</p>
      </div>
    </div>
  )
}

export function MediaPreviewError({
  title,
  description,
  icon: Icon = FileWarning,
}: {
  title: string
  description: string
  icon?: LucideIcon
}) {
  return (
    <div className="flex h-full items-center justify-center overflow-hidden px-4 py-8">
      <div
        className="fade-in-0 zoom-in-95 flex max-w-sm animate-in flex-col items-center text-center duration-200"
        role="alert"
      >
        <div className="relative mb-3">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/10 shadow-sm">
            <Icon className="size-5 text-destructive" aria-hidden />
          </div>
        </div>
        <h3 className="font-medium text-foreground text-sm">{title}</h3>
        <p className="mt-1 text-muted-foreground text-xs leading-relaxed">{description}</p>
      </div>
    </div>
  )
}

export { ImageOff }
