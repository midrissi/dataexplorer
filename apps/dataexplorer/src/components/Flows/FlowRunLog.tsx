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
          : 'bg-muted/20 flex h-48 shrink-0 flex-col border-t'
      }
    >
      {!embedded ? (
        <div className="shrink-0 border-b px-2 py-1 text-xs font-medium">{t('flows.runLog')}</div>
      ) : null}
      <FlowRunConsole />
    </div>
  )
}
