/** Map Flow HTTP node config ↔ HTTP Client draft/seed. */

import {
  createEmptyHttpDraft,
  draftToHttpSeed,
  type HttpClientRequestDraft,
} from '~/lib/http-client'
import {
  createKeyValuePair,
  HTTP_METHODS,
  type HttpBodyState,
  type HttpFormDataField,
  type HttpKeyValuePair,
  type HttpMethod,
  normalizeHttpBody,
} from '~/store/http-client-types'
import type { HttpConfig } from './types'

function asMethod(value: unknown): HttpMethod {
  const raw = String(value ?? 'GET').toUpperCase()
  if ((HTTP_METHODS as string[]).includes(raw)) return raw as HttpMethod
  return 'CUSTOM'
}

function normalizePairs(pairs: HttpConfig['headers'] | HttpConfig['params']): HttpKeyValuePair[] {
  if (!Array.isArray(pairs) || pairs.length === 0) return []
  return pairs.map((h) =>
    createKeyValuePair({
      id: 'id' in h && typeof h.id === 'string' ? h.id : undefined,
      key: h.key,
      value: h.value,
      enabled: h.enabled !== false,
      description:
        'description' in h && typeof h.description === 'string' ? h.description : undefined,
    })
  )
}

function bodyFromConfig(body: HttpConfig['body']): Partial<HttpBodyState> | undefined {
  if (body == null) return undefined
  if (typeof body === 'string') {
    return body ? { mode: 'raw', raw: body, rawLanguage: 'json' } : undefined
  }
  return body
}

/** Build a live HTTP Client draft from a flow node config (supports legacy string body). */
export function httpConfigToDraft(
  config: HttpConfig | Record<string, unknown> | null | undefined
): HttpClientRequestDraft {
  const c = (config ?? {}) as HttpConfig
  const method = asMethod(c.method)
  return createEmptyHttpDraft({
    method,
    customMethod:
      method === 'CUSTOM' ? (c.customMethod ?? String(c.method ?? '')) : (c.customMethod ?? ''),
    path: typeof c.path === 'string' ? c.path : '/rest/',
    headers: normalizePairs(c.headers),
    params: normalizePairs(c.params),
    body: bodyFromConfig(c.body),
    targetMode: c.targetMode === 'custom' ? 'custom' : 'current',
    customOrigin: typeof c.customOrigin === 'string' ? c.customOrigin : undefined,
    settings: c.settings,
    disabledBuiltInHeaders: c.disabledBuiltInHeaders,
  })
}

/** Persist draft back into flow node config (seed-shaped, no legacy string body). */
export function draftToHttpConfig(draft: HttpClientRequestDraft): HttpConfig {
  const seed = draftToHttpSeed(draft)
  return {
    method: seed.method,
    customMethod: seed.customMethod,
    path: seed.path,
    headers: seed.headers,
    params: seed.params,
    body: seed.body,
    targetMode: seed.targetMode,
    customOrigin: seed.customOrigin,
    settings: seed.settings,
    disabledBuiltInHeaders: seed.disabledBuiltInHeaders,
  }
}

/** Resolve `{{…}}` templates in string fields of an HTTP draft before send. */
export function resolveHttpDraftTemplates(
  draft: HttpClientRequestDraft,
  resolveStr: (s: string) => string
): HttpClientRequestDraft {
  const resolvePair = (pair: HttpKeyValuePair): HttpKeyValuePair => ({
    ...pair,
    key: resolveStr(pair.key),
    value: resolveStr(pair.value),
  })

  const resolveFormField = (field: HttpFormDataField): HttpFormDataField => {
    if (field.kind === 'text') {
      return {
        ...field,
        key: resolveStr(field.key),
        value: resolveStr(field.value),
      }
    }
    return {
      ...field,
      key: resolveStr(field.key),
      fileTemplate: field.fileTemplate ? resolveStr(field.fileTemplate) : field.fileTemplate,
    }
  }

  const body = normalizeHttpBody({
    ...draft.body,
    raw: resolveStr(draft.body.raw),
    rawContentType: resolveStr(draft.body.rawContentType),
    urlencoded: draft.body.urlencoded.map(resolvePair),
    formData: draft.body.formData.map(resolveFormField),
    binaryTemplate: draft.body.binaryTemplate
      ? resolveStr(draft.body.binaryTemplate)
      : draft.body.binaryTemplate,
  })

  return {
    ...draft,
    customMethod: resolveStr(draft.customMethod),
    customOrigin: resolveStr(draft.customOrigin),
    path: resolveStr(draft.path),
    params: draft.params.map(resolvePair),
    headers: draft.headers.map(resolvePair),
    body,
  }
}
