import {
  callDataClassFunction,
  callDataStoreFunction,
  callEntityFunction,
  callEntitySelectionFunction,
  callSingletonFunction,
  type FunctionCallResult,
} from '@4d/rest'
import type { MethodToolInvokeInput } from '@4djs/assistant/tools'
import { getBaseUrl, getCustomHeaders, getLoggingFetch } from '~/lib/platform'
import { client } from './client'

/**
 * Call an exposed 4D class function (dataclass, entity, entity selection, singleton, or catalog).
 * Optional `wrapper` is merged into the POST body as `{ params: [...], ...wrapper }`.
 */
export async function callMethod(
  input: MethodToolInvokeInput & {
    wrapper?: Record<string, unknown>
    signal?: AbortSignal
    headers?: Record<string, string>
    query?: Record<string, string>
    /**
     * When false, skip the built-in `$method=entityset` query flag
     * (Method Executor sends `$method` via Advanced → Params instead).
     */
    createEntitySet?: boolean
  }
): Promise<FunctionCallResult> {
  const http = client.getHttpClient()
  const params = input.params ?? []
  const fnOptions = {
    method: (input.allowedOnHTTPGET ? 'GET' : 'POST') as 'GET' | 'POST',
    filter: input.filter,
    orderby: input.orderby,
    entitySetId: input.entitySetId,
    wrapper: input.wrapper,
    signal: input.signal,
    headers: input.headers,
    query: input.query,
    createEntitySet: input.createEntitySet,
  }

  switch (input.scope) {
    case 'catalog':
      return callDataStoreFunction(http, input.methodName, params, fnOptions)
    case 'singleton':
      if (!input.singletonName) throw new Error('singletonName is required')
      return callSingletonFunction(http, input.singletonName, input.methodName, params, fnOptions)
    case 'entity':
      if (!input.dataClass) throw new Error('dataClass is required')
      if (input.key === undefined) throw new Error('key is required for entity methods')
      return callEntityFunction(
        http,
        input.dataClass,
        input.key,
        input.methodName,
        params,
        fnOptions
      )
    case 'entitySelection':
      if (!input.dataClass) throw new Error('dataClass is required')
      return callEntitySelectionFunction(http, input.dataClass, input.methodName, params, fnOptions)
    default:
      if (!input.dataClass) throw new Error('dataClass is required')
      return callDataClassFunction(http, input.dataClass, input.methodName, params, fnOptions)
  }
}

/**
 * Upload a file (image or binary) to the server.
 * Returns the upload ID for a single entity attribute assign (refs are single-use).
 */
export async function uploadFile(
  file: File,
  isImage: boolean,
  signal?: AbortSignal
): Promise<{ ID: string }> {
  const httpClient = client.getHttpClient()
  const baseUrl = httpClient.getBaseUrl()
  // Keep refs alive through chunked upload→assign windows.
  const url = `${baseUrl}/rest/$upload?${isImage ? '$rawPict=true' : '$binary=true'}&$timeout=300`

  const platformFetch = getLoggingFetch()
  const response = await platformFetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': isImage ? file.type || 'image/png' : 'application/octet-stream',
    },
    body: file,
    signal,
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Upload failed: ${response.status} ${errorText}`)
  }

  const result = await response.json()
  return result as { ID: string }
}

/**
 * Fetch a binary (BLOB/picture) payload from a deferred REST URI. Routes
 * through the platform fetch so desktop auth/cookies are applied, and returns
 * the decoded bytes plus the server-reported content type.
 */
export async function fetchBinary(
  uri: string
): Promise<{ bytes: Uint8Array; contentType: string | null }> {
  const url = /^https?:\/\//.test(uri)
    ? uri
    : `${getBaseUrl()}${uri.startsWith('/') ? '' : '/'}${uri}`
  const platformFetch = getLoggingFetch()
  const response = await platformFetch(url, {
    method: 'GET',
    headers: { ...getCustomHeaders() },
  })
  if (!response.ok) {
    throw new Error(`Failed to load binary: ${response.status}`)
  }
  const buffer = await response.arrayBuffer()
  return { bytes: new Uint8Array(buffer), contentType: response.headers.get('content-type') }
}
