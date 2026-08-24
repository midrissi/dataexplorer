export const DRY_RUN_LOG_KIND = 'dryRun' as const

export type DryRunLogAction =
  | 'banner'
  | 'summary'
  | 'create'
  | 'delete'
  | 'update'
  | 'import'
  | 'skipImport'
  | 'read'
  | 'method'
  | 'http'
  | 'awaitJob'

export type DryRunLogPayload = {
  __kind: typeof DRY_RUN_LOG_KIND
  action: DryRunLogAction
  dataClass?: string
  count?: number | null
  file?: unknown
  key?: string
  fields?: string[]
  filter?: unknown
  mode?: string
  method?: string
  path?: string
  methodName?: string
  scope?: string
  singletonName?: string
  sample?: unknown
  details?: unknown
  [key: string]: unknown
}

export function isDryRunLogPayload(data: unknown): data is DryRunLogPayload {
  if (data == null || typeof data !== 'object' || Array.isArray(data)) return false
  const rec = data as { __kind?: unknown; action?: unknown }
  return rec.__kind === DRY_RUN_LOG_KIND && typeof rec.action === 'string'
}

export function dryRunLogData(
  action: DryRunLogAction,
  extra: Record<string, unknown> = {}
): DryRunLogPayload {
  return { ...extra, __kind: DRY_RUN_LOG_KIND, action }
}
