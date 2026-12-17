'use client'

import { cva, type VariantProps } from 'class-variance-authority'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import * as React from 'react'
import { cn } from '../lib/utils'
import { Button } from './button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'

const toastVariants = cva(
  [
    'group/toast pointer-events-auto relative w-full max-w-xs overflow-hidden',
    'rounded-md border shadow-sm backdrop-blur-md',
    'fade-in-0 slide-in-from-bottom-2 zoom-in-95 animate-in duration-fast',
  ].join(' '),
  {
    variants: {
      variant: {
        default: 'border-border/60 bg-popover/95 text-popover-foreground',
        destructive: 'border-destructive/30 bg-popover/95 text-popover-foreground',
        success: 'border-success/30 bg-popover/95 text-popover-foreground',
        warning: 'border-warning/30 bg-popover/95 text-popover-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

const toastAccentVariants = cva('absolute inset-y-0 left-0 w-0.5', {
  variants: {
    variant: {
      default: 'bg-muted-foreground/35',
      destructive: 'bg-destructive',
      success: 'bg-success',
      warning: 'bg-warning',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

const toastWashVariants = cva('pointer-events-none absolute inset-0', {
  variants: {
    variant: {
      default: 'bg-transparent',
      destructive: 'bg-destructive/[0.06]',
      success: 'bg-success/[0.06]',
      warning: 'bg-warning/[0.06]',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

const toastIconWellVariants = cva(
  'inline-flex size-4 shrink-0 items-center justify-center [&_svg]:size-3.5',
  {
    variants: {
      variant: {
        default: 'text-muted-foreground',
        destructive: 'text-destructive',
        success: 'text-success',
        warning: 'text-warning',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

const toastTitleVariants = cva(
  'text-foreground min-w-0 text-xs leading-4 font-medium tracking-tight wrap-break-word'
)

const toastDescriptionVariants = cva('text-muted-foreground text-[11px] leading-4 wrap-break-word')

const toastProgressVariants = cva('h-full origin-left', {
  variants: {
    variant: {
      default: 'bg-foreground/25',
      destructive: 'bg-destructive/80',
      success: 'bg-success/80',
      warning: 'bg-warning/80',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type ToastVariant = NonNullable<VariantProps<typeof toastVariants>['variant']>

const DEFAULT_ICONS: Record<ToastVariant, React.ReactNode> = {
  default: <Info aria-hidden />,
  destructive: <XCircle aria-hidden />,
  success: <CheckCircle2 aria-hidden />,
  warning: <AlertTriangle aria-hidden />,
}

export type ToastAction = {
  label: React.ReactNode
  onClick: () => void
  /** When set, renders a Favourites-style icon button with a tooltip (label is the tooltip). */
  icon?: React.ReactNode
}

export type ToastProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> &
  VariantProps<typeof toastVariants> & {
    title?: React.ReactNode
    description?: React.ReactNode
    icon?: React.ReactNode | false
    onClose?: () => void
    closeLabel?: string
    action?: ToastAction
    /** Auto-dismiss duration in ms; shows a progress bar when set. */
    duration?: number
    onPause?: () => void
    onResume?: () => void
  }

function ToastActionControl({
  action,
  variant,
  onAfterClick,
}: {
  action: ToastAction
  variant: ToastVariant
  onAfterClick?: () => void
}) {
  const labelText = typeof action.label === 'string' ? action.label : undefined
  const destructive = variant === 'destructive'
  const success = variant === 'success'

  const handleClick = () => {
    action.onClick()
    onAfterClick?.()
  }

  if (action.icon) {
    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="iconXs"
              className={cn(
                'size-6 shrink-0',
                destructive
                  ? 'text-destructive hover:bg-destructive/10 hover:text-destructive'
                  : success
                    ? 'text-success hover:bg-success/10 hover:text-success'
                    : 'text-muted-foreground hover:text-foreground'
              )}
              aria-label={labelText}
              title={labelText}
              onClick={handleClick}
            >
              {action.icon}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">{action.label}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return (
    <Button
      type="button"
      size="xs"
      variant="outline"
      className={cn(
        'h-6 max-w-[9rem] shrink-0 truncate px-2 text-[11px]',
        destructive &&
          'border-destructive/35 text-destructive hover:bg-destructive/10 hover:text-destructive',
        success && 'border-success/35 text-success hover:bg-success/10 hover:text-success',
        !destructive &&
          !success &&
          'border-border/70 text-foreground hover:bg-accent hover:text-accent-foreground'
      )}
      title={labelText}
      onClick={handleClick}
    >
      {action.label}
    </Button>
  )
}

const Toast = React.forwardRef<HTMLDivElement, ToastProps>(
  (
    {
      className,
      variant = 'default',
      title,
      description,
      icon,
      onClose,
      closeLabel = 'Close',
      action,
      duration,
      onPause,
      onResume,
      children,
      onPointerEnter,
      onPointerLeave,
      ...props
    },
    ref
  ) => {
    const resolvedVariant = variant ?? 'default'
    const showIcon = icon !== false
    const resolvedIcon = icon === false ? null : (icon ?? DEFAULT_ICONS[resolvedVariant])
    const hasCopy = Boolean(description || children)
    const showProgress = typeof duration === 'number' && duration > 0

    return (
      <div
        ref={ref}
        {...props}
        role={resolvedVariant === 'destructive' ? 'alert' : 'status'}
        aria-live={resolvedVariant === 'destructive' ? 'assertive' : 'polite'}
        className={cn(toastVariants({ variant: resolvedVariant }), className)}
        onPointerEnter={(event) => {
          onPointerEnter?.(event)
          onPause?.()
        }}
        onPointerLeave={(event) => {
          onPointerLeave?.(event)
          onResume?.()
        }}
      >
        <span aria-hidden className={cn(toastWashVariants({ variant: resolvedVariant }))} />
        <span aria-hidden className={cn(toastAccentVariants({ variant: resolvedVariant }))} />

        <div className="relative flex items-center gap-2 py-1.5 pr-1.5 pl-2.5">
          {showIcon ? (
            <div className={cn(toastIconWellVariants({ variant: resolvedVariant }))}>
              {resolvedIcon}
            </div>
          ) : null}

          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {title ? <p className={cn(toastTitleVariants())}>{title}</p> : null}
            {hasCopy ? (
              <div className="flex flex-col gap-0.5">
                {description ? (
                  <p className={cn(toastDescriptionVariants())}>{description}</p>
                ) : null}
                {children}
              </div>
            ) : null}
          </div>

          {action ? (
            <ToastActionControl action={action} variant={resolvedVariant} onAfterClick={onClose} />
          ) : null}

          {onClose ? (
            <Button
              type="button"
              variant="ghost"
              size="iconXs"
              className="text-muted-foreground hover:text-foreground size-6 shrink-0"
              aria-label={closeLabel}
              onClick={onClose}
            >
              <X aria-hidden />
            </Button>
          ) : null}
        </div>

        {showProgress ? (
          <div className="bg-border/40 absolute inset-x-0 bottom-0 h-px">
            <div
              className={cn(
                toastProgressVariants({ variant: resolvedVariant }),
                'group-hover/toast:[animation-play-state:paused]'
              )}
              style={{
                animation: `toast-progress ${duration}ms linear forwards`,
              }}
            />
          </div>
        ) : null}
      </div>
    )
  }
)
Toast.displayName = 'Toast'

const ToastViewport = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="toast-viewport"
      className={cn(
        // Clear the h-8 app footer so toasts sit above chrome, not on top of it.
        'pointer-events-none fixed inset-x-0 bottom-10 z-[100] flex max-h-screen flex-col-reverse items-center gap-1.5 px-4 sm:items-end sm:px-5',
        className
      )}
      {...props}
    />
  )
)
ToastViewport.displayName = 'ToastViewport'

export {
  Toast,
  ToastViewport,
  toastAccentVariants,
  toastDescriptionVariants,
  toastIconWellVariants,
  toastProgressVariants,
  toastTitleVariants,
  toastVariants,
}
