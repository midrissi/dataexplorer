import { Checkbox, cn, Tooltip, TooltipContent, TooltipTrigger } from '@4d/ui'
import { Circle, Info } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
  /** Explicit / manual grant on this privilege. */
  checked: boolean
  /** Inherited-only grant (not explicit) — square with circle glyph. */
  inherited: boolean
  missing?: boolean
  disabled?: boolean
  ariaLabel: string
  inheritedFromLabel: string
  fromEntries: Array<{ id: string; label: string }>
  onCheckedChange?: (checked: boolean) => void
  onSelectPrivilege?: (privilegeId: string) => void
  trailing?: ReactNode
}

const inheritedCircle = (
  <Circle className="size-2.5 fill-none stroke-current" strokeWidth={2.5} aria-hidden />
)

/**
 * Permission cell: checkbox stays centered for column alignment.
 * Inherited-only → filled square with circle (indeterminate) + info tooltip.
 * Explicitly checked → normal checkmark (info still shown when also inherited).
 */
export function RolesPermissionCell({
  checked,
  inherited,
  missing,
  disabled,
  ariaLabel,
  inheritedFromLabel,
  fromEntries,
  onCheckedChange,
  onSelectPrivilege,
  trailing,
}: Props) {
  const showInfo = fromEntries.length > 0
  const checkedState: boolean | 'indeterminate' = checked
    ? true
    : inherited
      ? 'indeterminate'
      : false

  return (
    <div className="relative mx-auto flex h-5 w-5 items-center justify-center">
      <Checkbox
        checked={checkedState}
        disabled={disabled}
        aria-label={ariaLabel}
        indeterminateIcon={inheritedCircle}
        className={cn(missing && 'border-destructive')}
        onCheckedChange={onCheckedChange ? (value) => onCheckedChange(value === true) : undefined}
      />
      {showInfo || trailing ? (
        <div className="absolute top-1/2 left-full ml-0.5 flex -translate-y-1/2 items-center gap-0.5">
          {showInfo ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
                  aria-label={inheritedFromLabel}
                >
                  <Info className="size-3" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs">
                <p className="mb-1 font-medium">{inheritedFromLabel}</p>
                <ul className="space-y-0.5">
                  {fromEntries.map((entry) => (
                    <li key={entry.id}>
                      {onSelectPrivilege ? (
                        <button
                          type="button"
                          className="font-mono underline-offset-2 hover:underline"
                          onClick={() => onSelectPrivilege(entry.id)}
                        >
                          {entry.label}
                        </button>
                      ) : (
                        <span className="font-mono">{entry.label}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </TooltipContent>
            </Tooltip>
          ) : null}
          {trailing}
        </div>
      ) : null}
    </div>
  )
}
