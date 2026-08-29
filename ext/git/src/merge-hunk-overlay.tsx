import type { ReactNode } from 'react'

export function MergeHunkOverlay({
  top,
  tone = 'warning',
  children,
}: {
  top: number
  tone?: 'warning' | 'plain'
  children: ReactNode
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 z-10 px-10" style={{ top }}>
      <div
        className={
          tone === 'plain'
            ? 'pointer-events-auto inline-flex max-w-full items-center gap-1 rounded-sm bg-background/90 px-1 py-0.5'
            : 'pointer-events-auto inline-flex max-w-full items-center gap-1 rounded-sm border border-warning/40 bg-warning/10 px-1.5 py-0.5 shadow-sm'
        }
      >
        {children}
      </div>
    </div>
  )
}
