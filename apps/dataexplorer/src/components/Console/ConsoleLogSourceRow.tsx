import { DropdownMenuCheckboxItem } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'

export function ConsoleLogSourceRow({
  checked,
  onCheckedChange,
  icon: Icon,
  children,
}: {
  checked: boolean
  onCheckedChange: (on: boolean) => void
  icon: LucideIcon
  children: string
}) {
  return (
    <DropdownMenuCheckboxItem
      className="w-full gap-2"
      checked={checked}
      onCheckedChange={(value) => onCheckedChange(value === true)}
    >
      <span className="min-w-0 flex-1">{children}</span>
      <Icon className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
    </DropdownMenuCheckboxItem>
  )
}
