import { cn } from '@4d/ui'
import {
  Braces,
  Brackets,
  ChevronRight,
  CircleDot,
  Hash,
  Quote,
  ToggleLeft,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { isOutputTreeTooLarge } from '../services/output-payload'

type ValueKind =
  | 'null'
  | 'undefined'
  | 'string'
  | 'number'
  | 'boolean'
  | 'array'
  | 'object'
  | 'circular'

const TREE_ROW =
  'flex h-4 min-h-0 w-full items-center gap-0.5 border-0 bg-transparent p-0 text-left leading-none hover:bg-muted/40'
const NEST_INDENT = 'ml-0.5 border-l border-border/30 pl-0.5'
const CHEVRON_SLOT = 'inline-flex size-2.5 shrink-0 items-center justify-center'

function kindOf(value: unknown, circular = false): ValueKind {
  if (circular) return 'circular'
  if (value === null) return 'null'
  if (value === undefined) return 'undefined'
  if (typeof value === 'string') return 'string'
  if (typeof value === 'number' || typeof value === 'bigint') return 'number'
  if (typeof value === 'boolean') return 'boolean'
  if (Array.isArray(value)) return 'array'
  return 'object'
}

function KindIcon({ kind }: { kind: ValueKind }) {
  const className = 'size-2.5 shrink-0'
  switch (kind) {
    case 'array':
      return <Brackets className={cn(className, 'text-amber-500')} aria-hidden />
    case 'object':
      return <Braces className={cn(className, 'text-sky-500')} aria-hidden />
    case 'string':
      return (
        <Quote className={cn(className, 'text-emerald-600 dark:text-emerald-400')} aria-hidden />
      )
    case 'number':
      return <Hash className={cn(className, 'text-blue-500 dark:text-blue-400')} aria-hidden />
    case 'boolean':
      return (
        <ToggleLeft className={cn(className, 'text-violet-500 dark:text-violet-400')} aria-hidden />
      )
    case 'circular':
      return <TriangleAlert className={cn(className, 'text-muted-foreground')} aria-hidden />
    default:
      return <CircleDot className={cn(className, 'text-muted-foreground')} aria-hidden />
  }
}

function primitiveText(value: unknown): { text: string; className: string } {
  if (value === null) return { text: 'null', className: 'text-rose-500' }
  if (value === undefined) return { text: 'undefined', className: 'text-muted-foreground/80' }
  if (typeof value === 'string') {
    return { text: JSON.stringify(value), className: 'text-emerald-600 dark:text-emerald-400' }
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    return { text: String(value), className: 'text-blue-500 dark:text-blue-400' }
  }
  if (typeof value === 'boolean') {
    return { text: String(value), className: 'text-violet-500 dark:text-violet-400' }
  }
  return { text: String(value), className: 'text-foreground' }
}

function objectSummary(value: object): { title: string; preview?: string } {
  if (Array.isArray(value)) {
    const preview = value
      .slice(0, 3)
      .map((item) => {
        if (item === null) return 'null'
        if (typeof item === 'string') {
          return JSON.stringify(item.length > 20 ? `${item.slice(0, 20)}…` : item)
        }
        if (typeof item === 'object') return Array.isArray(item) ? `[${item.length}]` : '{…}'
        return String(item)
      })
      .join(', ')
    return {
      title: `Array(${value.length})`,
      preview: value.length > 0 ? `[${preview}${value.length > 3 ? ',…' : ''}]` : '[]',
    }
  }

  const entries = Object.entries(value)
  const preview = entries
    .slice(0, 3)
    .map(([key]) => key)
    .join(', ')
  return {
    title: 'Object',
    preview: entries.length > 0 ? `{${preview}${entries.length > 3 ? ',…' : ''}}` : '{}',
  }
}

function JsonTreeNode({
  value,
  label,
  depth = 0,
  ancestors = new Set<object>(),
  defaultOpen = false,
}: {
  value: unknown
  label?: string
  depth?: number
  ancestors?: Set<object>
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)

  if (value !== null && typeof value === 'object') {
    const circular = ancestors.has(value)
    const kind = kindOf(value, circular)
    const summary = objectSummary(value)
    const entries = circular ? [] : Object.entries(value as object)
    const childAncestors = new Set(ancestors)
    childAncestors.add(value)

    return (
      <div className={cn(depth > 0 && NEST_INDENT)}>
        <button
          type="button"
          className={cn(TREE_ROW, 'text-left hover:bg-muted/40')}
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
        >
          <span className={CHEVRON_SLOT}>
            <ChevronRight
              className={cn(
                'size-2.5 text-muted-foreground transition-transform duration-150',
                open && 'rotate-90'
              )}
              aria-hidden
            />
          </span>
          <KindIcon kind={kind} />
          {label !== undefined ? (
            <span className="shrink-0 font-medium text-sky-700 dark:text-sky-300">{label}</span>
          ) : null}
          {label !== undefined ? <span className="text-muted-foreground/60">:</span> : null}
          <span className="min-w-0 truncate text-muted-foreground">
            {summary.title}
            {summary.preview ? <span className="text-foreground/80">{summary.preview}</span> : null}
          </span>
        </button>
        {open && !circular ? (
          entries.length > 0 ? (
            entries.map(([key, item]) => (
              <JsonTreeNode
                key={key}
                label={key}
                value={item}
                depth={depth + 1}
                ancestors={childAncestors}
              />
            ))
          ) : (
            <div className="ml-3 text-[10px] text-muted-foreground/70 italic leading-none">
              empty
            </div>
          )
        ) : null}
        {circular ? (
          <div className="ml-3 text-[10px] text-muted-foreground/70 italic leading-none">
            [Circular]
          </div>
        ) : null}
      </div>
    )
  }

  const display = primitiveText(value)
  const fullTitle =
    typeof value === 'string' ? value : display.text.length > 48 ? display.text : undefined

  return (
    <div className={cn(depth > 0 && NEST_INDENT)}>
      <div className={TREE_ROW}>
        <span className={CHEVRON_SLOT} aria-hidden />
        <KindIcon kind={kindOf(value)} />
        {label !== undefined ? (
          <span className="shrink-0 font-medium text-sky-700 dark:text-sky-300">{label}</span>
        ) : null}
        {label !== undefined ? <span className="text-muted-foreground/60">:</span> : null}
        <span className={cn('min-w-0 truncate', display.className)} title={fullTitle}>
          {display.text}
        </span>
      </div>
    </div>
  )
}

function JsonTreeRoot({ value }: { value: unknown }) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const entries = Object.entries(value as object)
    return (
      <>
        {entries.map(([key, item]) => (
          <JsonTreeNode key={key} label={key} value={item} depth={0} />
        ))}
      </>
    )
  }
  return <JsonTreeNode value={value} depth={0} />
}

export function OutputJsonTree({ value }: { value: unknown }) {
  const { t } = useIdeTranslation()

  if (isOutputTreeTooLarge(value)) {
    return (
      <p className="text-[10px] text-muted-foreground leading-none">
        {t('output.payloadTooLarge')}
      </p>
    )
  }

  return (
    <div className="font-mono text-[11px] leading-none">
      <JsonTreeRoot value={value} />
    </div>
  )
}
