import { Badge, Button, cn } from '@4d/ui'
import { CircleAlert, Loader2, RefreshCw } from 'lucide-react'
import type { MutableRefObject } from 'react'
import { EntityIoSelect, type EntityIoSelectOption } from '~/components/EntityIo/EntityIoSelect'
import { useTranslation } from '~/i18n'
import type { EntityIoAttribute } from '~/lib/entity-io'
import type {
  DataclassPickListDeclaration,
  PickListKind,
  PickListScope,
  PickListValuesState,
} from '~/lib/env'
import { isMobileShell } from '~/lib/platform'
import { formatListValuesPreview } from './format-list-values-preview'
import { ListRowChrome } from './ListRowChrome'

function FieldLabel({ children }: { children: string }) {
  return (
    <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
      {children}
    </span>
  )
}

export function DataclassListRow({
  entry,
  nameIssue,
  loading,
  valuesState,
  dataclassOptions,
  attrs,
  pendingFocusId,
  onNameChange,
  onTypeChange,
  onDataclassChange,
  onAttributeChange,
  onRefresh,
  onRemove,
  onRemoveExcept,
  transferTargets,
  onMoveTo,
  onDuplicateTo,
}: {
  entry: DataclassPickListDeclaration
  nameIssue: 'invalid' | 'duplicate' | null
  loading: boolean
  valuesState: PickListValuesState
  dataclassOptions: EntityIoSelectOption<string>[]
  attrs: EntityIoAttribute[]
  pendingFocusId: MutableRefObject<string | null>
  onNameChange: (name: string) => void
  onTypeChange: (type: PickListKind) => void
  onDataclassChange: (dataclass: string) => void
  onAttributeChange: (attribute: string) => void
  onRefresh: () => void
  onRemove: () => void
  onRemoveExcept: () => void
  transferTargets: { value: PickListScope; label: string }[]
  onMoveTo: (scope: PickListScope) => void
  onDuplicateTo: (scope: PickListScope) => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const preview = formatListValuesPreview(valuesState)
  const attributeOptions: EntityIoSelectOption<string>[] = [
    ...(entry.attribute && !attrs.some((a) => a.name === entry.attribute)
      ? [{ value: entry.attribute, label: entry.attribute }]
      : []),
    ...attrs.map((attr) => ({ value: attr.name, label: attr.name })),
  ]
  if (attributeOptions.length === 0) {
    attributeOptions.push({ value: '', label: t('lists.attribute') })
  }

  return (
    <ListRowChrome
      entry={entry}
      nameIssue={nameIssue}
      placeholder="companyKeys"
      pendingFocusId={pendingFocusId}
      onNameChange={onNameChange}
      onTypeChange={onTypeChange}
      onRemove={onRemove}
      onRemoveExcept={onRemoveExcept}
      transferTargets={transferTargets}
      onMoveTo={onMoveTo}
      onDuplicateTo={onDuplicateTo}
      trailing={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn('text-muted-foreground', mobile ? 'h-9 w-9' : 'h-7 w-7')}
          aria-label={t('lists.load')}
          title={t('lists.load')}
          disabled={
            !entry.name.trim() ||
            !entry.dataclass ||
            !entry.attribute ||
            loading ||
            nameIssue !== null
          }
          onClick={onRefresh}
        >
          {loading ? (
            <span className="animate-spin">
              <Loader2 className={mobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden />
            </span>
          ) : (
            <RefreshCw className={mobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden />
          )}
        </Button>
      }
    >
      {mobile ? (
        <div className="space-y-2.5">
          <div className="space-y-1">
            <FieldLabel>{t('lists.dataclass')}</FieldLabel>
            <div className="focus-ring-wrap min-w-0">
              <EntityIoSelect
                ariaLabel={t('lists.dataclass')}
                value={entry.dataclass}
                onValueChange={onDataclassChange}
                options={dataclassOptions}
                className="h-9 min-w-0 font-mono text-sm"
              />
            </div>
          </div>
          <div className="space-y-1">
            <FieldLabel>{t('lists.attribute')}</FieldLabel>
            <div className="focus-ring-wrap min-w-0">
              <EntityIoSelect
                ariaLabel={t('lists.attribute')}
                value={entry.attribute}
                disabled={!entry.dataclass}
                onValueChange={onAttributeChange}
                options={attributeOptions}
                className="h-9 min-w-0 font-mono text-sm"
              />
            </div>
          </div>
          <div
            className="flex min-w-0 items-center gap-2 overflow-hidden"
            title={valuesState.status === 'error' ? valuesState.message : (preview ?? undefined)}
          >
            <ValuesPreview
              entry={entry}
              valuesState={valuesState}
              preview={preview}
              truncatedLabel={t('lists.truncated')}
              emptyLabel={t('lists.emptyValues')}
              large
            />
          </div>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-[minmax(7rem,0.9fr)_minmax(7rem,0.9fr)_minmax(0,1.1fr)] items-center gap-1.5">
          <div className="focus-ring-wrap min-w-0">
            <EntityIoSelect
              ariaLabel={t('lists.dataclass')}
              value={entry.dataclass}
              onValueChange={onDataclassChange}
              options={dataclassOptions}
              className="h-7 min-w-0 font-mono text-[10px]"
            />
          </div>
          <div className="focus-ring-wrap min-w-0">
            <EntityIoSelect
              ariaLabel={t('lists.attribute')}
              value={entry.attribute}
              disabled={!entry.dataclass}
              onValueChange={onAttributeChange}
              options={attributeOptions}
              className="h-7 min-w-0 font-mono text-[10px]"
            />
          </div>
          <div
            className="flex min-w-0 items-center gap-1.5 overflow-hidden"
            title={valuesState.status === 'error' ? valuesState.message : (preview ?? undefined)}
          >
            <ValuesPreview
              entry={entry}
              valuesState={valuesState}
              preview={preview}
              truncatedLabel={t('lists.truncated')}
              emptyLabel={t('lists.emptyValues')}
            />
          </div>
        </div>
      )}
    </ListRowChrome>
  )
}

function ValuesPreview({
  entry,
  valuesState,
  preview,
  truncatedLabel,
  emptyLabel,
  large = false,
}: {
  entry: DataclassPickListDeclaration
  valuesState: PickListValuesState
  preview: string | null
  truncatedLabel: string
  emptyLabel: string
  large?: boolean
}) {
  if (valuesState.status === 'ready') {
    return (
      <>
        <Badge
          variant="muted"
          className={cn(
            'shrink-0 font-mono tabular-nums',
            large ? 'h-6 px-2 py-0 text-[11px]' : 'h-5 px-1.5 py-0 text-[9px]'
          )}
        >
          {valuesState.values.length}
          {valuesState.truncated ? ` · ${truncatedLabel}` : null}
        </Badge>
        <span
          className={cn(
            'text-muted-foreground truncate font-mono',
            large ? 'text-xs' : 'text-[9px]'
          )}
        >
          {preview}
        </span>
      </>
    )
  }
  if (valuesState.status === 'empty') {
    return (
      <span className={cn('text-muted-foreground truncate', large ? 'text-sm' : 'text-[10px]')}>
        {emptyLabel}
      </span>
    )
  }
  if (valuesState.status === 'error') {
    return (
      <>
        <CircleAlert
          className={cn('text-destructive shrink-0', large ? 'size-4' : 'size-3.5')}
          aria-hidden
        />
        <span className={cn('text-destructive truncate', large ? 'text-sm' : 'text-[10px]')}>
          {valuesState.message}
        </span>
      </>
    )
  }
  return (
    <span
      className={cn(
        'text-muted-foreground/70 truncate font-mono',
        large ? 'text-xs' : 'text-[9px]'
      )}
    >
      {entry.dataclass && entry.attribute ? `${entry.dataclass}.${entry.attribute}` : '—'}
    </span>
  )
}
