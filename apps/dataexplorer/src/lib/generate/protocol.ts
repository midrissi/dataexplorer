import type { PrepareEnv, SchemaAttr } from './prepare-rows'

export const BULK_PREPARE_CHUNK_SIZE = 100

export type BulkPrepareRequest = {
  env: Record<string, string>
  lists: Record<string, string[]>
  attributes: SchemaAttr[]
  /** `$auto` cursors already issued by earlier chunks of this run. */
  auto?: Record<string, number>
} & (
  | { mode: 'template'; template: Record<string, unknown>; count: number }
  | { mode: 'rows'; rows: Record<string, unknown>[] }
)

export type BulkPrepareResponse = {
  rows: Record<string, unknown>[]
  unresolved: string[]
  /** Cursors after this chunk, so the next chunk continues `$auto`. */
  auto: Record<string, number>
}

export function prepareEnvFromRequest(req: BulkPrepareRequest): PrepareEnv {
  return {
    env: req.env,
    lists: req.lists,
    attributes: req.attributes,
    auto: { cursors: req.auto ?? {}, scope: '' },
  }
}
