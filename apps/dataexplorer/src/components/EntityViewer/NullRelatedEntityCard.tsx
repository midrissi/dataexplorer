import type { DataClassAttribute } from '@4d/rest'
import { EMPTY_VALUE } from '@4d/rest'
import { cn, Value } from '@4d/ui'
import { ChevronDown, ChevronRight, Link2, Network, Unlink } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '~/i18n'
import { relationKindFromAttr } from '~/lib/entity-viewer/attributes'

export function NullRelatedEntityCard({
  attr,
  foreignKeyValue,
}: {
  attr: Pick<
    DataClassAttribute,
    'name' | 'type' | 'kind' | 'behavior' | 'foreignKey' | 'inverseName' | 'path' | 'scope'
  >
  foreignKeyValue?: unknown
}) {
  const { t } = useTranslation()
  const [isExpanded, setIsExpanded] = useState(false)
  const isSet = relationKindFromAttr(attr) === 'relatedEntities'
  const relatedType =
    typeof attr.type === 'string' && attr.type.trim() ? attr.type : t('entity.relatedEntity')
  const RelationIcon = isSet ? Network : Link2

  const metaParts: Array<{ key: string; label: string; value: string; mono?: boolean }> = []
  if (attr.foreignKey) {
    const fkDisplay =
      foreignKeyValue === null || foreignKeyValue === undefined || foreignKeyValue === ''
        ? EMPTY_VALUE
        : String(foreignKeyValue)
    metaParts.push({
      key: 'fk',
      label: t('entity.relationForeignKey'),
      value: `${attr.foreignKey}=${fkDisplay}`,
      mono: true,
    })
  }
  if (attr.inverseName) {
    metaParts.push({
      key: 'inv',
      label: t('entity.relationInverse'),
      value: attr.inverseName,
      mono: true,
    })
  }
  if (attr.path) {
    metaParts.push({
      key: 'path',
      label: t('entity.relationPath'),
      value: attr.path,
      mono: true,
    })
  }
  if (attr.scope) {
    metaParts.push({
      key: 'scope',
      label: t('entity.relationScope'),
      value: attr.scope,
    })
  }

  const description = isSet
    ? t('entity.nullRelatedEntitiesDescription', { type: relatedType })
    : t('entity.nullRelatedEntityDescription', { type: relatedType })

  return (
    <div className="border-border/70 bg-muted/10 my-0.5 overflow-hidden rounded-md border border-dashed">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="hover:bg-muted/40 flex w-full items-center gap-1.5 px-2 py-1 text-left transition-colors"
        aria-expanded={isExpanded}
      >
        {isExpanded ? (
          <ChevronDown className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
        ) : (
          <ChevronRight className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
        )}
        <span className="bg-muted/70 text-muted-foreground flex h-5 w-5 shrink-0 items-center justify-center rounded-sm">
          <Unlink className="h-3 w-3" />
        </span>
        <RelationIcon className="text-muted-foreground/80 h-3 w-3 shrink-0" />
        <span className="min-w-0 truncate text-[13px] leading-none font-medium" title={attr.name}>
          {attr.name}
        </span>
        <span className="bg-background/80 text-muted-foreground shrink-0 rounded-sm border px-1.5 py-px font-mono text-[10px] leading-none">
          {relatedType}
        </span>
        <span className="text-muted-foreground ml-auto shrink-0 text-[10px] font-medium tracking-wide uppercase">
          {t('entity.nullRelatedEntityTitle')}
        </span>
        <Value.Null className="border-destructive/25 bg-destructive/10 text-destructive shrink-0" />
      </button>

      {isExpanded ? (
        <div className="border-border/40 bg-background/20 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-dashed px-2 py-1">
          <p className="text-muted-foreground min-w-0 truncate text-[11px] leading-snug">
            {description}
          </p>
          {metaParts.length > 0 ? (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
              {metaParts.map((part) => (
                <span
                  key={part.key}
                  className="border-border/60 bg-muted/30 text-muted-foreground inline-flex max-w-full items-center gap-0.5 rounded-sm border px-1.5 py-px text-[9px] leading-none"
                  title={`${part.label}: ${part.value}`}
                >
                  <span className="shrink-0 font-medium tracking-wide uppercase opacity-60">
                    {part.label}
                  </span>
                  <span
                    className={cn('text-foreground/90 min-w-0 truncate', part.mono && 'font-mono')}
                  >
                    {part.value}
                  </span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
