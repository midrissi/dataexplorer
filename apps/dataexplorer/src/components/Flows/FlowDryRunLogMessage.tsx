import { cn } from '@4d/ui'
import {
  Database,
  FileSpreadsheet,
  FlaskConical,
  Globe,
  List,
  ListChecks,
  Pencil,
  PlusCircle,
  SkipForward,
  Trash2,
} from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { DryRunLogAction, DryRunLogPayload } from '~/lib/flows/dry-run-log'
import { useFlowLogSelectNode } from './FlowLogSelectNodeContext'

const ICON = 'size-3.5 shrink-0'

function actionIcon(action: DryRunLogAction) {
  switch (action) {
    case 'delete':
      return <Trash2 className={cn(ICON, 'text-destructive')} aria-hidden />
    case 'create':
      return (
        <PlusCircle className={cn(ICON, 'text-emerald-600 dark:text-emerald-400')} aria-hidden />
      )
    case 'import':
      return (
        <FileSpreadsheet
          className={cn(ICON, 'text-emerald-600 dark:text-emerald-400')}
          aria-hidden
        />
      )
    case 'skipImport':
      return <SkipForward className={cn(ICON, 'text-muted-foreground')} aria-hidden />
    case 'update':
      return <Pencil className={cn(ICON, 'text-teal-600 dark:text-teal-400')} aria-hidden />
    case 'read':
      return <List className={cn(ICON, 'text-sky-600 dark:text-sky-400')} aria-hidden />
    case 'method':
      return <Database className={cn(ICON, 'text-indigo-600 dark:text-indigo-400')} aria-hidden />
    case 'http':
      return <Globe className={cn(ICON, 'text-sky-600 dark:text-sky-400')} aria-hidden />
    case 'awaitJob':
      return <Database className={cn(ICON, 'text-muted-foreground')} aria-hidden />
    case 'summary':
      return <ListChecks className={cn(ICON, 'text-primary')} aria-hidden />
    default:
      return <FlaskConical className={cn(ICON, 'text-primary')} aria-hidden />
  }
}

function Count({ value }: { value: unknown }) {
  if (value == null || value === '') {
    return <span className="font-semibold text-foreground tabular-nums">?</span>
  }
  return <span className="font-semibold text-foreground tabular-nums">{String(value)}</span>
}

function DataClassName({ name }: { name: string }) {
  if (!name) return null
  return <span className="font-medium text-primary">{name}</span>
}

function FileName({ name }: { name: string }) {
  if (!name) return null
  return <span className="text-violet-700 dark:text-violet-300">{name}</span>
}

function Verb({ children, className }: { children: string; className?: string }) {
  return <span className={cn('font-medium', className)}>{children}</span>
}

function DryRunSentence({ payload }: { payload: DryRunLogPayload }) {
  const dc = String(payload.dataClass ?? '')
  const count = payload.count
  const file = String(payload.file ?? '')
  switch (payload.action) {
    case 'banner':
      return (
        <span className="text-muted-foreground">
          <Verb className="text-primary">Dry run</Verb>
          <span> — nothing will be written</span>
        </span>
      )
    case 'summary':
      return (
        <span className="text-muted-foreground">
          <Verb className="text-foreground">Summary</Verb>
          <span>
            {' '}
            — create <Count value={payload.create} />, delete <Count value={payload.delete} />,
            update <Count value={payload.update} />, CSV <Count value={payload.csv} />, methods{' '}
            <Count value={payload.method} />, HTTP <Count value={payload.http} />
          </span>
        </span>
      )
    case 'delete':
      return (
        <span>
          would <Verb className="text-destructive">delete</Verb> <Count value={count} />{' '}
          <DataClassName name={dc} />
        </span>
      )
    case 'create':
      return (
        <span>
          would <Verb className="text-emerald-700 dark:text-emerald-400">create</Verb>{' '}
          <Count value={count} /> <DataClassName name={dc} />
        </span>
      )
    case 'import':
      return (
        <span>
          would <Verb className="text-emerald-700 dark:text-emerald-400">import</Verb>{' '}
          <Count value={count} /> <DataClassName name={dc} />
          {file ? (
            <>
              {' '}
              from <FileName name={file} />
            </>
          ) : null}
        </span>
      )
    case 'skipImport':
      return (
        <span>
          would <Verb className="text-muted-foreground">skip</Verb> import of{' '}
          <DataClassName name={dc} />, already <Count value={payload.existingCount} />
        </span>
      )
    case 'update':
      return (
        <span>
          would <Verb className="text-teal-700 dark:text-teal-400">update</Verb>{' '}
          <DataClassName name={dc} />
          {payload.key != null && payload.key !== '' ? (
            <span className="text-muted-foreground">({String(payload.key)})</span>
          ) : null}
        </span>
      )
    case 'read':
      return (
        <span>
          would <Verb className="text-sky-700 dark:text-sky-400">read</Verb> <Count value={count} />{' '}
          <DataClassName name={dc} />
        </span>
      )
    case 'method': {
      const label = [payload.singletonName, payload.methodName].filter(Boolean).join('.')
      return (
        <span>
          would <Verb className="text-indigo-700 dark:text-indigo-400">call</Verb>{' '}
          <span className="font-medium text-foreground">{label || 'method'}</span>
          <span className="text-muted-foreground"> (side effects unknown)</span>
        </span>
      )
    }
    case 'http':
      return (
        <span>
          would{' '}
          <Verb className="text-sky-700 dark:text-sky-400">{String(payload.method ?? 'GET')}</Verb>{' '}
          <span className="font-medium text-foreground">{String(payload.path ?? '')}</span>
        </span>
      )
    case 'awaitJob':
      return (
        <span>
          would <Verb className="text-muted-foreground">await</Verb> job
        </span>
      )
    default:
      return <span>{String(payload.action)}</span>
  }
}

export function FlowDryRunLogMessage({
  nodeId,
  payload,
}: {
  nodeId: string | null
  payload: DryRunLogPayload
}) {
  const { t } = useTranslation()
  const selectNode = useFlowLogSelectNode()

  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] leading-4">
      {actionIcon(payload.action)}
      {nodeId ? (
        selectNode ? (
          <button
            type="button"
            className="rounded-sm font-medium text-sky-700 hover:underline dark:text-sky-300"
            onClick={(e) => {
              e.stopPropagation()
              selectNode(nodeId)
            }}
            aria-label={t('flows.logSelectNode', { id: nodeId })}
          >
            [{nodeId}]
          </button>
        ) : (
          <span className="font-medium text-sky-700 dark:text-sky-300">[{nodeId}]</span>
        )
      ) : null}
      <DryRunSentence payload={payload} />
    </span>
  )
}
