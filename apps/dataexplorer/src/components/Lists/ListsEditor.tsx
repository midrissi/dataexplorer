import { Button, cn } from '@4d/ui'
import { List, Plus } from 'lucide-react'
import { EmptyPanel as AppEmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { useTranslation } from '~/i18n'
import { isHardcodedPickList, type PickListScope, pickListNameIssue } from '~/lib/env'
import { isMobileShell } from '~/lib/platform'
import { DataclassListRow } from './DataclassListRow'
import { HardcodedListRow } from './HardcodedListRow'
import { useListsEditor } from './use-lists-editor'

export function ListsEditor({
  scope,
  onMovedTo,
}: {
  scope: PickListScope
  onMovedTo?: (scope: PickListScope) => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const {
    entries,
    attrsByDc,
    refreshingId,
    pendingFocusId,
    dataclassOptions,
    getListValuesState,
    invalidatePickList,
    ConfirmDialog,
    addEntry,
    replaceEntry,
    handleTypeChange,
    handleDataclassChange,
    refreshEntry,
    removeEntry,
    removeAllEntriesExcept,
    transferTargets,
    transferEntry,
  } = useListsEditor(scope, { onMovedTo })

  if (entries.length === 0) {
    return (
      <>
        <div className={cn('flex min-h-0 flex-1 flex-col overflow-hidden', mobile ? 'p-3' : '')}>
          <AppEmptyPanel
            icon={List}
            title={t('lists.emptyTitle')}
            description={t('lists.emptyDescription')}
            ghost="rows"
            bordered={mobile}
            size={mobile ? 'lg' : 'md'}
            className="h-full min-h-0"
            contentClassName={mobile ? 'max-w-md' : undefined}
            action={
              <EmptyPanelAction icon={Plus} onClick={addEntry}>
                {t('lists.add')}
              </EmptyPanelAction>
            }
          />
        </div>
        <ConfirmDialog />
      </>
    )
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          className={cn(
            'flex shrink-0 gap-1.5 border-border/50 border-b px-2',
            mobile ? 'flex-col py-2' : 'flex-wrap items-center gap-1 py-1.5'
          )}
        >
          <p
            className={cn(
              'min-w-0 text-muted-foreground',
              mobile ? 'text-[11px] leading-snug' : 'flex-1 truncate text-[10px]'
            )}
          >
            {t('lists.usageHint')}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              'text-muted-foreground',
              mobile ? 'min-h-10 self-start px-3 text-sm' : 'h-6 px-2 text-[11px]'
            )}
            onClick={addEntry}
          >
            <Plus className={cn('mr-1', mobile ? 'h-4 w-4' : 'h-3 w-3')} aria-hidden />
            {t('lists.add')}
          </Button>
        </div>
        <div
          className={cn(
            'min-h-0 flex-1 overflow-auto overscroll-contain [-webkit-overflow-scrolling:touch]',
            mobile ? 'space-y-2 p-2' : 'space-y-1.5 p-2'
          )}
        >
          {entries.map((entry) => {
            const nameIssue = pickListNameIssue(entry, entries)
            const valuesState = getListValuesState(entry)
            const loading = refreshingId === entry.id || valuesState.status === 'loading'

            if (isHardcodedPickList(entry)) {
              return (
                <HardcodedListRow
                  key={entry.id}
                  entry={entry}
                  nameIssue={nameIssue}
                  pendingFocusId={pendingFocusId}
                  onNameChange={(name) => replaceEntry(entry.id, { ...entry, name })}
                  onTypeChange={(type) => handleTypeChange(entry.id, type)}
                  onValuesChange={(values) => replaceEntry(entry.id, { ...entry, values })}
                  onRemove={() => removeEntry(entry.id)}
                  onRemoveExcept={() => void removeAllEntriesExcept(entry.id)}
                  transferTargets={transferTargets}
                  onMoveTo={(target) => void transferEntry(entry.id, target, 'move')}
                  onDuplicateTo={(target) => void transferEntry(entry.id, target, 'duplicate')}
                />
              )
            }

            return (
              <DataclassListRow
                key={entry.id}
                entry={entry}
                nameIssue={nameIssue}
                loading={loading}
                valuesState={valuesState}
                dataclassOptions={dataclassOptions}
                attrs={attrsByDc[entry.dataclass] ?? []}
                pendingFocusId={pendingFocusId}
                onNameChange={(name) => replaceEntry(entry.id, { ...entry, name })}
                onTypeChange={(type) => handleTypeChange(entry.id, type)}
                onDataclassChange={(dataclass) => void handleDataclassChange(entry.id, dataclass)}
                onAttributeChange={(attribute) => {
                  invalidatePickList(entry.id)
                  replaceEntry(entry.id, { ...entry, attribute })
                }}
                onRefresh={() => void refreshEntry(entry.id)}
                onRemove={() => removeEntry(entry.id)}
                onRemoveExcept={() => void removeAllEntriesExcept(entry.id)}
                transferTargets={transferTargets}
                onMoveTo={(target) => void transferEntry(entry.id, target, 'move')}
                onDuplicateTo={(target) => void transferEntry(entry.id, target, 'duplicate')}
              />
            )
          })}
        </div>
      </div>
      <ConfirmDialog />
    </>
  )
}
