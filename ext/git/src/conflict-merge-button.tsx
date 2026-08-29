import { Button } from '@4d/ui'
import { GitMerge } from 'lucide-react'

export function ConflictMergeButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 z-10 flex justify-end px-3">
      <Button
        type="button"
        size="sm"
        className="pointer-events-auto h-8 gap-1.5 px-3 text-[11px] shadow-sm"
        onClick={onClick}
      >
        <GitMerge className="size-3.5" aria-hidden />
        {label}
      </Button>
    </div>
  )
}
