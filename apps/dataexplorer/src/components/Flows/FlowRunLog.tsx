import { useTranslation } from '~/i18n'
import { FlowRunConsole } from './FlowRunConsole'

/** Log dock tab: watches (while debugging) + merged chronological console. */
export function FlowRunLog({ embedded = false }: { embedded?: boolean }) {
  const { t } = useTranslation()

  return (
    <div
      className={
        embedded
          ? 'flex h-full min-h-0 flex-col'
          : 'flex h-48 shrink-0 flex-col border-t bg-muted/20'
      }
    >
      {!embedded ? (
        <div className="shrink-0 border-b px-2 py-1 font-medium text-xs">{t('flows.runLog')}</div>
      ) : null}
      <FlowRunConsole />
    </div>
  )
}
