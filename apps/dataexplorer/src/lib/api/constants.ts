/** Max entities per `$method=entityset` `__ENTITIES` body when bulk-creating. */
export const CREATE_ENTITIES_BATCH_SIZE = 100

/**
 * When entities need `$upload`, prepare+assign this many at a time so picture
 * refs are used before the server timeout (default ~120s). Uploads inside the
 * chunk run with {@link MEDIA_UPLOAD_CONCURRENCY}; each entity still gets its
 * own upload ID (refs are single-use).
 */
export const CREATE_ENTITIES_MEDIA_CHUNK = 24

/** Yield to the UI this often while resolving create templates. */
export const CREATE_ENTITIES_PREPARE_YIELD = 25

/** Default entity set cache timeout in seconds (2 hours). */
export const ENTITY_SET_TIMEOUT_SEC = 7200

export type CreateManyProgressPhase = 'preparing' | 'creating'

export type CreateManyEntitiesOptions = {
  onProgress?: (current: number, total: number, phase: CreateManyProgressPhase) => void
  signal?: AbortSignal
  /**
   * When true, skip uploading image/blob path fields (omit them instead).
   * Used by catalog CSV seed where `/RESOURCES/…` photos are optional / slow.
   */
  skipMedia?: boolean
  /** Expand this template `count` times instead of cloning `entities` on the caller. */
  template?: Record<string, unknown>
  count?: number
}

export type EntityQueryParams = {
  filter?: string
  sort?: string
  order?: 'asc' | 'desc'
  select?: string[]
  expand?: string[]
  filterParams?: Array<{ type: string; value: string }>
  /** Request `$queryplan` and `$querypath` on the REST call. */
  explain?: boolean
}

export type EntitySetReleaseInput = {
  dataClass: string
  entitySetId: string
}

export type CreatedEntityRow = Record<string, unknown> & { id: unknown }
