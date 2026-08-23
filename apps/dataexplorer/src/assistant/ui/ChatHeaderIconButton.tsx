import { Button, cn, Tooltip, TooltipContent, TooltipTrigger } from '@4d/ui'
import type { MouseEvent, ReactNode } from 'react'

export function ChatHeaderIconButton({
  label,
  onClick,
  disabled,
  pressed,
  className,
  children,
}: {
  label: string
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  disabled?: boolean
  pressed?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="iconXs"
          variant="ghost"
          className={cn('text-muted-foreground', className)}
          disabled={disabled}
          aria-label={label}
          aria-pressed={pressed}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}
