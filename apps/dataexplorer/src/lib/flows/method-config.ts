/** Map Flow method node config ↔ Method Executor seed. */

import {
  createDefaultMethodQueryParams,
  resolveMethodQueryParams,
} from '~/components/MethodExecutor/default-method-query-params'
import { withPositionalNames } from '~/components/MethodExecutor/runtime-argument-kind'
import { serializeRuntimeParams } from '~/components/MethodExecutor/serialize-params'
import { nonemptyKeyValuePairs } from '~/lib/key-value-pairs'
import type { HttpKeyValuePair } from '~/store/http-client-types'
import type {
  MethodExecutorSeed,
  MethodScope,
  RuntimeArgument,
} from '~/store/method-executor-types'
import type { MethodConfig } from './types'

function asScope(value: unknown): MethodScope {
  const raw = String(value ?? 'singleton')
  if (
    raw === 'catalog' ||
    raw === 'singleton' ||
    raw === 'dataclass' ||
    raw === 'entity' ||
    raw === 'entitySelection'
  ) {
    return raw
  }
  return 'singleton'
}

function legacyArgsToArguments(args: unknown[]): RuntimeArgument[] {
  return withPositionalNames(
    args.map((value) => {
      const id = crypto.randomUUID()
      if (typeof value === 'boolean') {
        return { id, kind: 'boolean' as const, value }
      }
      if (typeof value === 'number') {
        return { id, kind: 'number' as const, value: String(value) }
      }
      if (typeof value === 'string') {
        if (value.includes('{{')) {
          return { id, kind: 'string' as const, value }
        }
        if (
          value !== '' &&
          /^-?\d+(\.\d+)?$/.test(value.trim()) &&
          Number.isFinite(Number(value))
        ) {
          return { id, kind: 'number' as const, value }
        }
        return { id, kind: 'string' as const, value }
      }
      if (value != null && typeof value === 'object') {
        return { id, kind: 'custom' as const, value: JSON.stringify(value) }
      }
      return { id, kind: 'string' as const, value: value == null ? '' : String(value) }
    })
  )
}

function normalizeArguments(config: MethodConfig): RuntimeArgument[] {
  if (Array.isArray(config.arguments) && config.arguments.length > 0) {
    return withPositionalNames(config.arguments)
  }
  if (Array.isArray(config.args) && config.args.length > 0) {
    return legacyArgsToArguments(config.args)
  }
  return []
}

export function methodConfigToSeed(
  config: Record<string, unknown> | MethodConfig
): MethodExecutorSeed {
  const c = config as MethodConfig
  return {
    scope: asScope(c.scope),
    methodName: String(c.methodName ?? ''),
    dataClass: c.dataClass ? String(c.dataClass) : undefined,
    singletonName: c.singletonName ? String(c.singletonName) : undefined,
    key: c.key,
    entitySetId: c.entitySetId ? String(c.entitySetId) : undefined,
    filter: c.filter ? String(c.filter) : undefined,
    orderby: c.orderby ? String(c.orderby) : undefined,
    allowedOnHTTPGET: Boolean(c.allowedOnHTTPGET),
    useGet: Boolean(c.useGet),
    arguments: normalizeArguments(c),
    wrapperEnabled: Boolean(c.wrapperEnabled),
    wrapperText: c.wrapperText ? String(c.wrapperText) : undefined,
    queryParams: resolveMethodQueryParams(c.queryParams as HttpKeyValuePair[] | undefined),
    headers: Array.isArray(c.headers) ? (c.headers as HttpKeyValuePair[]) : [],
  }
}

export function seedToMethodConfig(
  seed: MethodExecutorSeed,
  awaitJob?: MethodConfig['awaitJob']
): MethodConfig {
  const argumentsList = withPositionalNames(seed.arguments ?? [])
  let args: unknown[] = []
  try {
    args = serializeRuntimeParams(argumentsList)
  } catch {
    args = []
  }
  return {
    scope: seed.scope,
    methodName: seed.methodName,
    dataClass: seed.scope === 'singleton' ? undefined : seed.dataClass || undefined,
    singletonName: seed.scope === 'singleton' ? seed.singletonName || undefined : undefined,
    key: seed.key,
    entitySetId: seed.entitySetId || undefined,
    filter: seed.entitySetId?.trim() ? undefined : seed.filter || undefined,
    orderby: seed.entitySetId?.trim() ? undefined : seed.orderby || undefined,
    allowedOnHTTPGET: seed.allowedOnHTTPGET || undefined,
    useGet: seed.useGet || undefined,
    arguments: argumentsList,
    args,
    wrapperEnabled: seed.wrapperEnabled || undefined,
    wrapperText: seed.wrapperEnabled && seed.wrapperText?.trim() ? seed.wrapperText : undefined,
    queryParams: nonemptyKeyValuePairs(seed.queryParams ?? createDefaultMethodQueryParams()),
    headers: nonemptyKeyValuePairs(seed.headers ?? []),
    awaitJob,
  }
}

/** Apply flow template resolution (`{{vars…}}`, `{{nodes…}}`) to string-like seed fields. */
export function resolveMethodSeedTemplates(
  seed: MethodExecutorSeed,
  resolveStr: (template: string) => string
): MethodExecutorSeed {
  const resolvePair = (pairs: HttpKeyValuePair[] | undefined): HttpKeyValuePair[] =>
    (pairs ?? []).map((p) => ({
      ...p,
      key: resolveStr(p.key),
      value: resolveStr(p.value),
    }))

  const argumentsList = (seed.arguments ?? []).map((argument) => {
    if (
      argument.kind === 'string' ||
      argument.kind === 'number' ||
      argument.kind === 'date' ||
      argument.kind === 'custom'
    ) {
      return { ...argument, value: resolveStr(argument.value) }
    }
    if (argument.kind === 'entity') {
      return {
        ...argument,
        dataClass: resolveStr(argument.dataClass),
        key: resolveStr(argument.key),
      }
    }
    if (argument.kind === 'entitysel') {
      return {
        ...argument,
        dataClass: resolveStr(argument.dataClass),
        entitySetId: resolveStr(argument.entitySetId),
      }
    }
    return argument
  })

  return {
    ...seed,
    key:
      seed.key === undefined
        ? undefined
        : typeof seed.key === 'string'
          ? resolveStr(seed.key)
          : seed.key,
    entitySetId: seed.entitySetId ? resolveStr(seed.entitySetId) : undefined,
    filter: seed.filter ? resolveStr(seed.filter) : undefined,
    orderby: seed.orderby ? resolveStr(seed.orderby) : undefined,
    wrapperText: seed.wrapperText ? resolveStr(seed.wrapperText) : undefined,
    arguments: withPositionalNames(argumentsList),
    queryParams: resolvePair(seed.queryParams),
    headers: resolvePair(seed.headers),
  }
}
