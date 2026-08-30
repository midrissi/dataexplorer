/** Normalize a project root for use in storage keys / paths. */
export function normalizeSettingsRoot(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+$/, '')
}

export function parseSettingsObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw?.trim()) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed as Record<string, unknown>
  } catch {
    return {}
  }
}

export function stringifySettingsObject(values: Record<string, unknown>): string {
  return `${JSON.stringify(values, null, 2)}\n`
}

export function effectiveConfigurationValue(
  key: string,
  layers: {
    defaults: ReadonlyMap<string, unknown>
    user: Readonly<Record<string, unknown>>
    project: Readonly<Record<string, unknown>>
  }
): unknown {
  if (Object.hasOwn(layers.project, key)) return layers.project[key]
  if (Object.hasOwn(layers.user, key)) return layers.user[key]
  if (layers.defaults.has(key)) return layers.defaults.get(key)
  return undefined
}

export function inspectConfigurationValue(
  key: string,
  layers: {
    defaults: ReadonlyMap<string, unknown>
    user: Readonly<Record<string, unknown>>
    project: Readonly<Record<string, unknown>>
  }
): {
  key: string
  defaultValue: unknown
  userValue: unknown
  projectValue: unknown
  effectiveValue: unknown
} {
  const defaultValue = layers.defaults.has(key) ? layers.defaults.get(key) : undefined
  const userValue = Object.hasOwn(layers.user, key) ? layers.user[key] : undefined
  const projectValue = Object.hasOwn(layers.project, key) ? layers.project[key] : undefined
  return {
    key,
    defaultValue,
    userValue,
    projectValue,
    effectiveValue: effectiveConfigurationValue(key, layers),
  }
}

/** Apply an override onto a layer copy. `undefined` removes the key. */
export function applyLayerOverride(
  layer: Record<string, unknown>,
  key: string,
  value: unknown
): Record<string, unknown> {
  const next = { ...layer }
  if (value === undefined) {
    delete next[key]
  } else {
    next[key] = value
  }
  return next
}

export function collectChangedKeys(
  previous: Readonly<Record<string, unknown>>,
  next: Readonly<Record<string, unknown>>,
  defaults: ReadonlyMap<string, unknown>
): string[] {
  const keys = new Set([...Object.keys(previous), ...Object.keys(next), ...defaults.keys()])
  const changed: string[] = []
  for (const key of keys) {
    const before = effectiveConfigurationValue(key, {
      defaults,
      user: previous,
      project: {},
    })
    const after = effectiveConfigurationValue(key, {
      defaults,
      user: next,
      project: {},
    })
    // Used for user-only swap; callers comparing full effective should pass merged layers.
    if (!Object.is(before, after)) changed.push(key)
  }
  return changed
}

export function diffEffectiveKeys(options: {
  defaults: ReadonlyMap<string, unknown>
  prevUser: Readonly<Record<string, unknown>>
  prevProject: Readonly<Record<string, unknown>>
  nextUser: Readonly<Record<string, unknown>>
  nextProject: Readonly<Record<string, unknown>>
}): string[] {
  const keys = new Set([
    ...Object.keys(options.prevUser),
    ...Object.keys(options.prevProject),
    ...Object.keys(options.nextUser),
    ...Object.keys(options.nextProject),
    ...options.defaults.keys(),
  ])
  const changed: string[] = []
  for (const key of keys) {
    const before = effectiveConfigurationValue(key, {
      defaults: options.defaults,
      user: options.prevUser,
      project: options.prevProject,
    })
    const after = effectiveConfigurationValue(key, {
      defaults: options.defaults,
      user: options.nextUser,
      project: options.nextProject,
    })
    if (!Object.is(before, after)) changed.push(key)
  }
  return changed
}
