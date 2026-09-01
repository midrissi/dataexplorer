import type { ExtensionManifest } from '@4d/ide-extension-api'
import { configurationStore } from './configuration-store'
import type { ExtensionCatalogEntry } from './extension-catalog'
import { getIdeHostEnvironment } from './extension-environment'

export type InstallRequirementKind =
  | 'executable'
  | 'dependency'
  | 'dependencyMissing'
  | 'environment'
  | 'setup'

export type InstallRequirement = {
  id: string
  kind: InstallRequirementKind
  title: string
  /** Host i18n key for the description (preferred over a hard-coded string). */
  descriptionKey?: string
  descriptionParams?: Record<string, string>
  /** Configuration property key (without extension prefix) for setup fields. */
  configKey?: string
  configType?: 'string' | 'number' | 'boolean'
  configEnum?: unknown[]
  configEnumLabels?: string[]
  defaultValue?: unknown
  secret?: boolean
  blocking?: boolean
}

export type InstallRequirementReport = {
  requirements: InstallRequirement[]
  /** True when a review dialog should be shown. */
  needsReview: boolean
  /** True when install must be blocked (missing deps / wrong host). */
  blocked: boolean
}

function looksLikeSecretKey(key: string): boolean {
  return /(api[_-]?key|password|secret|token|credential)/i.test(key)
}

/** Derive install-time requirements from a package manifest. */
export function resolveInstallRequirements(
  pkg: ExtensionManifest,
  catalog: ExtensionCatalogEntry[]
): InstallRequirementReport {
  const requirements: InstallRequirement[] = []
  const host = getIdeHostEnvironment()

  if (!(pkg.environments ?? ['desktop']).includes(host)) {
    requirements.push({
      id: 'environment',
      kind: 'environment',
      title: 'extensions.installReqEnvironment',
      descriptionKey: 'extensions.installReqEnvironmentHost',
      descriptionParams: {
        environments: (pkg.environments ?? ['desktop']).join(' / '),
        host,
      },
      blocking: true,
    })
  }

  for (const executable of pkg.contributes.executables ?? []) {
    requirements.push({
      id: `executable:${executable.id}`,
      kind: 'executable',
      title: executable.title ?? executable.id,
      descriptionKey: 'extensions.installExecutablePath',
      descriptionParams: { path: executable.path },
    })
  }

  for (const depId of pkg.extensionDependencies ?? []) {
    const entry = catalog.find((item) => item.id === depId)
    if (!entry) {
      requirements.push({
        id: `dep-missing:${depId}`,
        kind: 'dependencyMissing',
        title: depId,
        descriptionKey: 'extensions.installDepMissingBody',
        blocking: true,
      })
      continue
    }
    if (!entry.enabled) {
      requirements.push({
        id: `dep:${depId}`,
        kind: 'dependency',
        title: entry.displayName,
        descriptionKey: 'extensions.installDepEnableBody',
        descriptionParams: { id: depId },
      })
    }
  }

  const properties = pkg.contributes.configuration?.properties ?? {}
  for (const [key, schema] of Object.entries(properties)) {
    if (!schema.setup) continue
    requirements.push({
      id: `setup:${key}`,
      kind: 'setup',
      title: schema.description ?? key,
      configKey: key,
      configType: schema.type === 'number' || schema.type === 'boolean' ? schema.type : 'string',
      configEnum: schema.enum,
      configEnumLabels: schema.enumLabels,
      defaultValue: schema.default,
      secret: schema.secret === true || looksLikeSecretKey(key),
    })
  }

  const blocked = requirements.some((item) => item.blocking)
  const needsReview = requirements.length > 0
  return { requirements, needsReview, blocked }
}

/** Prefill install setup fields from saved user/project settings when present. */
export function resolveSetupInitialValues(
  extensionId: string,
  requirements: InstallRequirement[],
  pkg?: ExtensionManifest
): Record<string, unknown> {
  if (pkg?.contributes.configuration?.properties) {
    configurationStore.registerManifest(pkg)
  }

  const overrides = configurationStore.collectExtensionSettingOverrides(extensionId)
  const initial: Record<string, unknown> = {}
  for (const item of requirements) {
    if (item.kind !== 'setup' || !item.configKey) continue
    const override = overrides[item.configKey]
    if (override !== undefined) {
      initial[item.configKey] = override
      continue
    }
    const fullKey = `${extensionId}.${item.configKey}`
    const effective = configurationStore.get(fullKey)
    initial[item.configKey] = effective !== undefined ? effective : (item.defaultValue ?? '')
  }
  return initial
}
