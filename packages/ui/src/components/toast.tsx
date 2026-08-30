'use client'

import { cva, type VariantProps } from 'class-variance-authority'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import * as React from 'react'
import { cn } from '../lib/utils'
import { Button } from './button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'

const toastVariants = cva(
  [
    'group/toast pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-md border shadow-xs',
    'border-border/70 bg-popover text-popover-foreground',
    'fade-in-0 slide-in-from-bottom-3 zoom-in-95 animate-in duration-fast',
  ].join(' '),
  {
    variants: {
      variant: {
        default: 'border-border/70',
        destructive: 'border-destructive/35',
        success: 'border-success/35',
        warning: 'border-warning/35',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

const toastAccentVariants = cva('absolute top-1 bottom-1 left-0 w-0.5 rounded-full', {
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

const toastIconWellVariants = cva(
  'inline-flex size-4 shrink-0 items-center justify-center rounded border [&_svg]:size-2.5',
  {
    variants: {
      variant: {
        default: 'border-border/70 bg-background text-muted-foreground',
        destructive: 'border-destructive/30 bg-destructive/10 text-destructive',
        success: 'border-success/30 bg-success/10 text-success',
        warning: 'border-warning/30 bg-warning/10 text-warning',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

const toastTitleVariants = cva(
  'wrap-break-word min-w-0 flex-1 whitespace-normal font-medium text-[11px] leading-4',
  {
    variants: {
      variant: {
        default: 'text-foreground',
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

const toastDescriptionVariants = cva(
  'wrap-break-word text-[10px] text-muted-foreground leading-snug'
)

const toastProgressVariants = cva('h-full origin-left', {
  variants: {
    variant: {
      default: 'bg-foreground/25',
      destructive: 'bg-destructive/70',
      success: 'bg-success/70',
      warning: 'bg-warning/70',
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

function ToastActionControl({ action, variant }: { action: ToastAction; variant: ToastVariant }) {
  const labelText = typeof action.label === 'string' ? action.label : undefined
  const destructive = variant === 'destructive'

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
                'shrink-0',
                destructive
                  ? 'text-destructive hover:bg-destructive/10 hover:text-destructive'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              aria-label={labelText}
              title={labelText}
              onClick={action.onClick}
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
      variant={destructive ? 'outline' : 'ghost'}
      className={cn(
        'h-5 max-w-[10rem] shrink-0 truncate px-1.5 text-[10px]',
        destructive
          ? 'border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive'
          : 'text-muted-foreground hover:text-foreground'
      )}
      title={labelText}
      onClick={action.onClick}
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
    const hasBody = Boolean(description || children)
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
        <span aria-hidden className={cn(toastAccentVariants({ variant: resolvedVariant }))} />

        <div
          className={cn(
            'flex items-center gap-2 bg-muted/40 py-1 pr-0.5 pl-2.5',
            hasBody && 'border-border/60 border-b'
          )}
        >
          {showIcon ? (
            <div className={cn(toastIconWellVariants({ variant: resolvedVariant }))}>
              {resolvedIcon}
            </div>
          ) : null}
          {title ? (
            <p className={cn(toastTitleVariants({ variant: resolvedVariant }))}>{title}</p>
          ) : (
            <span className="min-w-0 flex-1" />
          )}
          {(action || onClose) && (
            <div className="flex shrink-0 items-center gap-px rounded-sm bg-background/80 p-px ring-1 ring-border/50">
              {action ? <ToastActionControl action={action} variant={resolvedVariant} /> : null}
              {onClose ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="iconXs"
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  aria-label={closeLabel}
                  onClick={onClose}
                >
                  <X aria-hidden />
                </Button>
              ) : null}
            </div>
          )}
        </div>

        {hasBody ? (
          <div className="flex flex-wrap items-center gap-1.5 bg-popover px-2 py-1.5">
            {description ? (
              <p className={cn(toastDescriptionVariants(), 'w-full')}>{description}</p>
            ) : null}
            {children}
          </div>
        ) : null}

        {showProgress ? (
          <div className="h-0.5 bg-border/40">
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
