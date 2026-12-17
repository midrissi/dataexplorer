import {
  cn,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { CircleAlert } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { HTTP_VERBS, type HttpHandler, type HttpVerb, validateHandler } from './document'
import {
  HTTP_HANDLERS_CONTROL,
  HTTP_HANDLERS_GRID,
  HTTP_HANDLERS_REGEX_SLOT,
  HTTP_HANDLERS_VERBS,
} from './layout'
import { HttpRegexFlag } from './regex-flag'
import { verbBadgeClass } from './verb-badge'

type Props = {
  draft: HttpHandler
  setDraft: (next: HttpHandler) => void
  classOptions: string[]
  methods: string[]
  onConfirm: () => void
  onCancel: () => void
  t: (key: string, params?: Record<string, string>) => string
}

const erroredControl =
  'border-destructive focus-visible:ring-destructive/40 aria-[invalid=true]:border-destructive'

/** Inline fields — same grid / slots as list view (pattern then Regex). */
export function HttpHandlersEditForm({
  draft,
  setDraft,
  classOptions,
  methods,
  onConfirm,
  onCancel,
  t,
}: Props) {
  const error = validateHandler(draft)
  const requiredMessage = t('http.required')
  const trailingMessage = t('http.patternTrailingSlash')

  const classInvalid = !draft.class.trim()
  const methodInvalid = !draft.method.trim()
  const verbsInvalid = draft.verbs.length === 0
  const patternInvalid = draft.asRegex ? !draft.regexPattern.trim() : draft.pattern.endsWith('/')
  const patternMessage = draft.asRegex
    ? requiredMessage
    : draft.pattern.endsWith('/')
      ? trailingMessage
      : requiredMessage

  const toggleVerb = (verb: HttpVerb) => {
    const checked = !draft.verbs.includes(verb)
    const verbs = checked
      ? [...new Set([...draft.verbs, verb])]
      : draft.verbs.filter((v) => v !== verb)
    setDraft({ ...draft, verbs })
  }

  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const form = formRef.current
    if (!form) return
    const focusable = form.querySelector<HTMLElement>(
      'button[role="combobox"], input:not([type="hidden"]), button:not([disabled])'
    )
    focusable?.focus()
  }, [])

  return (
    <TooltipProvider delayDuration={200}>
      <form
        ref={formRef}
        className={cn(HTTP_HANDLERS_GRID, 'min-w-0')}
        onSubmit={(event) => {
          event.preventDefault()
          if (!error) onConfirm()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onCancel()
          }
        }}
      >
        <div className="flex h-8 min-w-0 items-center gap-1 overflow-hidden">
          <div className="relative min-w-0 flex-1">
            {classOptions.length > 0 ? (
              <Select
                value={draft.class || undefined}
                onValueChange={(value) => setDraft({ ...draft, class: value, method: '' })}
              >
                <SelectTrigger
                  className={cn(
                    'w-full min-w-0',
                    HTTP_HANDLERS_CONTROL,
                    classInvalid && cn(erroredControl, 'pr-5')
                  )}
                  aria-label={t('http.class')}
                  aria-invalid={classInvalid || undefined}
                >
                  <SelectValue placeholder={t('http.class')} />
                </SelectTrigger>
                <SelectContent>
                  {classOptions.map((name) => (
                    <SelectItem key={name} value={name} className="font-mono text-xs">
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                value={draft.class}
                onChange={(e) => setDraft({ ...draft, class: e.target.value })}
                placeholder={t('http.class')}
                aria-label={t('http.class')}
                aria-invalid={classInvalid || undefined}
                className={cn(
                  'w-full min-w-0',
                  HTTP_HANDLERS_CONTROL,
                  classInvalid && cn(erroredControl, 'pr-5')
                )}
                spellCheck={false}
              />
            )}
            {classInvalid ? <FieldErrorIcon message={requiredMessage} /> : null}
          </div>
          <span className="text-muted-foreground/60 shrink-0 text-[11px]" aria-hidden>
            .
          </span>
          <div className="relative min-w-0 flex-1">
            {methods.length > 0 ? (
              <Select
                value={draft.method || undefined}
                onValueChange={(value) => setDraft({ ...draft, method: value })}
              >
                <SelectTrigger
                  className={cn(
                    'w-full min-w-0',
                    HTTP_HANDLERS_CONTROL,
                    methodInvalid && cn(erroredControl, 'pr-5')
                  )}
                  aria-label={t('http.method')}
                  aria-invalid={methodInvalid || undefined}
                >
                  <SelectValue placeholder={t('http.method')} />
                </SelectTrigger>
                <SelectContent>
                  {methods.map((name) => (
                    <SelectItem key={name} value={name} className="font-mono text-xs">
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                value={draft.method}
                onChange={(e) => setDraft({ ...draft, method: e.target.value })}
                placeholder={t('http.method')}
                aria-label={t('http.method')}
                aria-invalid={methodInvalid || undefined}
                className={cn(
                  'w-full min-w-0',
                  HTTP_HANDLERS_CONTROL,
                  methodInvalid && cn(erroredControl, 'pr-5')
                )}
                spellCheck={false}
              />
            )}
            {methodInvalid ? <FieldErrorIcon message={requiredMessage} /> : null}
          </div>
        </div>

        <div className="flex h-8 min-w-0 items-center gap-1.5 overflow-hidden">
          <div className="relative min-w-0 flex-1">
            <Input
              id={`pattern-${draft.id}`}
              value={draft.asRegex ? draft.regexPattern : draft.pattern}
              onChange={(e) =>
                setDraft(
                  draft.asRegex
                    ? { ...draft, regexPattern: e.target.value }
                    : { ...draft, pattern: e.target.value }
                )
              }
              placeholder={t('http.patternPlaceholder')}
              aria-label={draft.asRegex ? t('http.regex') : t('http.pattern')}
              aria-invalid={patternInvalid || undefined}
              className={cn(
                'w-full min-w-0',
                HTTP_HANDLERS_CONTROL,
                patternInvalid && cn(erroredControl, 'pr-5')
              )}
              spellCheck={false}
            />
            {patternInvalid ? <FieldErrorIcon message={patternMessage} /> : null}
          </div>
          <div className={HTTP_HANDLERS_REGEX_SLOT}>
            <HttpRegexFlag
              active={draft.asRegex}
              label={t('http.regex')}
              onClick={() => {
                // Keep the visible text when flipping between pattern / regexPattern.
                setDraft(
                  draft.asRegex
                    ? { ...draft, asRegex: false, pattern: draft.regexPattern }
                    : { ...draft, asRegex: true, regexPattern: draft.pattern }
                )
              }}
            />
          </div>
        </div>

        <fieldset
          className={cn(
            HTTP_HANDLERS_VERBS,
            'relative m-0 min-w-0 border-0 p-0',
            verbsInvalid && 'ring-destructive/50 rounded-sm ring-1'
          )}
        >
          <legend className="sr-only">{t('http.verbs')}</legend>
          {HTTP_VERBS.map((verb) => {
            const active = draft.verbs.includes(verb)
            return (
              <button
                key={verb}
                type="button"
                aria-pressed={active}
                onClick={() => toggleVerb(verb)}
                className={cn(
                  'inline-flex h-3.5 shrink-0 items-center rounded border px-1 text-[9px] leading-none font-semibold tracking-wide uppercase transition-colors',
                  'focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none',
                  verbBadgeClass(verb, active),
                  !active && 'hover:bg-muted/50'
                )}
              >
                {verb}
              </button>
            )
          })}
          {verbsInvalid ? (
            <FieldErrorIcon message={requiredMessage} className="right-auto left-full ml-0.5" />
          ) : null}
        </fieldset>
      </form>
    </TooltipProvider>
  )
}

function FieldErrorIcon({ message, className }: { message: string; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            'text-destructive absolute top-1/2 right-0.5 z-10 inline-flex size-3.5 -translate-y-1/2 items-center justify-center rounded-full',
            'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none',
            className
          )}
          aria-label={message}
        >
          <CircleAlert className="size-3" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs text-xs">
        {message}
      </TooltipContent>
    </Tooltip>
  )
}
