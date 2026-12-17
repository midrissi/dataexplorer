import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'
import { cn } from '../lib/utils'

const inputVariants = cva(
  'border-input bg-background text-foreground ring-offset-background file:text-foreground placeholder:text-muted-foreground read-only:bg-input read-only:text-foreground focus-visible:ring-ring flex w-full rounded-sm border file:border-0 file:bg-transparent file:text-xs file:font-medium read-only:cursor-default read-only:[-webkit-text-fill-color:var(--foreground)] focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      size: {
        default: 'h-7 px-2.5 py-1 text-sm',
        inline:
          'focus-visible:ring-ring/50 h-4 min-h-4 rounded-sm border-0 bg-transparent px-0.5 py-0 text-[11px] leading-4 shadow-none focus-visible:ring-1 focus-visible:ring-inset',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  }
)

export interface InputProps
  extends Omit<React.ComponentProps<'input'>, 'size'>,
    VariantProps<typeof inputVariants> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type,
      size,
      // macOS WKWebView otherwise capitalizes the first letter while typing.
      autoCapitalize = 'off',
      autoCorrect = 'off',
      spellCheck = false,
      ...props
    },
    ref
  ) => {
    return (
      <input
        type={type}
        className={cn(inputVariants({ size }), className)}
        ref={ref}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        spellCheck={spellCheck}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export { Input, inputVariants }
