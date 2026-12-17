import * as React from 'react'
import { cn } from '../lib/utils'

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<'textarea'>>(
  (
    {
      className,
      // macOS WKWebView otherwise capitalizes the first letter while typing.
      autoCapitalize = 'off',
      autoCorrect = 'off',
      spellCheck = false,
      ...props
    },
    ref
  ) => {
    return (
      <textarea
        className={cn(
          'border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex min-h-[72px] w-full rounded-sm border px-2.5 py-2 text-sm leading-relaxed focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        spellCheck={spellCheck}
        {...props}
      />
    )
  }
)
Textarea.displayName = 'Textarea'

export { Textarea }
