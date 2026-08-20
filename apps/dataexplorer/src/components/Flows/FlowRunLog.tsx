import { ScrollArea } from '@4d/ui'
import { useEffect, useRef } from 'react'
import { useTranslation } from '~/i18n'
import { useFlowRun } from '~/store/flows'
import { FlowRunConsole } from './FlowRunConsole'

export function FlowRunLog({ embedded = false }: { embedded?: boolean }) {
  const { t } = useTranslation()
  const run = useFlowRun()
  const endRef = useRef<HTMLDivElement>(null)
  const currentId = run?.currentNodeId

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [run?.log.length])

  return (
    <div
      className={
        embedded
          ? 'flex h-full min-h-0 flex-col'
          : 'flex h-48 shrink-0 flex-col border-t bg-muted/20'
      }
    >
      {!embedded ? (
        <div className="border-b px-2 py-1 font-medium text-xs">{t('flows.runLog')}</div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1 px-2 py-1">
        {!run?.log.length ? (
          <p className="text-muted-foreground text-xs">{t('flows.noLogYet')}</p>
        ) : (
          <ul className="space-y-0.5 font-mono text-[11px]">
            {run.log.map((entry) => (
              <li
                key={entry.id}
                className={
                  entry.nodeId === currentId
                    ? 'rounded bg-primary/10 px-1'
                    : entry.level === 'error'
                      ? 'text-destructive'
                      : entry.level === 'warn'
                        ? 'text-amber-600'
                        : ''
                }
              >
                <span className="text-muted-foreground">
                  {new Date(entry.at).toLocaleTimeString()}
                </span>{' '}
                [{entry.level}] {entry.message}
              </li>
            ))}
            <div ref={endRef} />
          </ul>
        )}
      </ScrollArea>
      <FlowRunConsole />
    </div>
  )
}
