import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@4d/ui'
import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  mobileMenuCollisionProps,
  mobileMenuContentClass,
  mobileMenuItemClass,
} from '~/lib/mobile-menu'
import { isMobileShell } from '~/lib/platform'

export type EntityIoSelectOption<T extends string> = {
  value: T
  label: ReactNode
}

export function EntityIoSelect<T extends string>({
  id,
  value,
  options,
  onValueChange,
  disabled,
  ariaLabel,
  className,
}: {
  id?: string
  value: T
  options: EntityIoSelectOption<T>[]
  onValueChange: (value: T) => void
  disabled?: boolean
  ariaLabel?: string
  className?: string
}) {
  const selected = options.find((option) => option.value === value)
  const mobile = isMobileShell()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          size="sm"
          aria-label={ariaLabel}
          disabled={disabled}
          className={cn('w-full justify-between text-xs font-normal', className)}
        >
          <span className="min-w-0 truncate">{selected?.label}</span>
          <ChevronDown className="size-3.5 shrink-0 opacity-50" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className={
          mobile
            ? mobileMenuContentClass('min-w-(--radix-dropdown-menu-trigger-width)')
            : 'max-h-72 min-w-(--radix-dropdown-menu-trigger-width) overflow-y-auto'
        }
        {...(mobile ? mobileMenuCollisionProps : {})}
      >
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onValueChange(next as T)}>
          {options.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              className={mobile ? mobileMenuItemClass() : undefined}
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
