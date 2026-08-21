import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { Check, Copy } from 'lucide-react'
import { type MouseEvent as ReactMouseEvent, useState } from 'react'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'

type CopyLineButtonProps = {
  text: string
  /** Extra class on the button (e.g. mobile sizing). */
  className?: string
  /**
   * Hover group that reveals the button.
   * Use `entry` when the row uses `group/entry` (main console).
   */
  revealGroup?: 'default' | 'entry'
  /** Data attribute so parent click handlers can ignore this control. */
  dataAttr?: string
}

/** Hover/focus copy control for a console or terminal log line. */
export function CopyLineButton({
  text,
  className,
  revealGroup = 'default',
  dataAttr = 'data-copy-line',
}: CopyLineButtonProps) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const [copied, setCopied] = useState(false)

  const handleClick = (event: ReactMouseEvent) => {
    event.stopPropagation()
    event.preventDefault()
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    })
  }

  const label = copied ? t('console.copied') : t('console.copyLine')
  const reveal =
    revealGroup === 'entry'
      ? 'opacity-0 group-focus-within/entry:opacity-100 group-hover/entry:opacity-100'
      : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            {...{ [dataAttr]: true }}
            className={cn(
              'shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground',
              mobile ? 'h-8 w-8' : cn('h-4 w-4', reveal),
              className
            )}
            onClick={handleClick}
            aria-label={label}
          >
            {copied ? (
              <Check className={cn(mobile ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5', 'text-emerald-500')} />
            ) : (
              <Copy className={mobile ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
