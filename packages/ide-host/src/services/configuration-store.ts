import type {
  ConfigurationChangeEvent,
  ConfigurationInspectResult,
  ConfigurationPropertySchema,
  ConfigurationTarget,
  ExtensionManifest,
} from '@4d/ide-extension-api'
import { WORKBENCH_CONFIGURATION_PROPERTIES } from './configuration-builtins'
import {
  applyLayerOverride,
  diffEffectiveKeys,
  effectiveConfigurationValue,
  inspectConfigurationValue,
  normalizeSettingsRoot,
} from './configuration-layers'
import type { ConfigurationPersistence } from './configuration-persistence'

class ConfigurationStore {
  private userValues: Record<string, unknown> = {}
  private projectValues: Record<string, unknown> = {}
  private defaults = new Map<string, unknown>()
  private schemas = new Map<string, ConfigurationPropertySchema>()
  private listeners = new Set<(event: ConfigurationChangeEvent) => void>()
  private persistence: ConfigurationPersistence | null = null
  private projectRoot: string | null = null
  private ready = false
  private layoutSaveTimer: ReturnType<typeof setTimeout> | null = null
  private unwatchUser: (() => void) | null = null
  private unwatchProject: (() => void) | null = null

  registerManifest(manifest: ExtensionManifest): void {
    const config = manifest.contributes.configuration
    if (!config?.properties) return

    const prefix = manifest.id
    for (const [key, schema] of Object.entries(config.properties)) {
      const fullKey = `${prefix}.${key}`
      this.schemas.set(fullKey, schema)
      if (!this.defaults.has(fullKey) && 'default' in schema) {
        this.defaults.set(fullKey, schema.default)
      }
    }
  }

  /** Built-in workbench keys (not tied to an extension id prefix). */
  registerBuiltinDefaults(properties: Record<string, ConfigurationPropertySchema>): void {
    for (const [key, schema] of Object.entries(properties)) {
      this.schemas.set(key, schema)
      if (!this.defaults.has(key) && 'default' in schema) {
        this.defaults.set(key, schema.default)
      }
    }
  }

  getSchema(key: string): ConfigurationPropertySchema | undefined {
    return this.schemas.get(key)
  }

  listKeys(prefix?: string): string[] {
    const keys = new Set([
      ...this.schemas.keys(),
      ...Object.keys(this.userValues),
      ...Object.keys(this.projectValues),
    ])
    return [...keys]
      .filter((key) => {
        if (!prefix) return true
        if (prefix.endsWith('.')) return key.startsWith(prefix)
        return key === prefix || key.startsWith(`${prefix}.`)
      })
      .sort()
  }

  get<T = unknown>(key: string): T {
    return effectiveConfigurationValue(key, {
      defaults: this.defaults,
      user: this.userValues,
      project: this.projectValues,
    }) as T
  }

  /**
   * Collect explicit configuration overrides for an extension from user/project
   * layers (flat `extensionId.key` entries and nested `extensionId: { key }` blocks).
   */
  collectExtensionSettingOverrides(extensionId: string): Record<string, unknown> {
    const out: Record<string, unknown> = {}
    const ids = extensionId.startsWith('user.')
      ? [extensionId, extensionId.slice('user.'.length)]
      : [extensionId, `user.${extensionId}`]

    for (const layer of [this.projectValues, this.userValues]) {
      for (const [key, value] of Object.entries(layer)) {
        for (const id of ids) {
          const idPrefix = `${id}.`
          if (key.startsWith(idPrefix)) {
            const short = key.slice(idPrefix.length)
            if (out[short] === undefined) out[short] = value
          }
        }
      }
      for (const id of ids) {
        const block = layer[id]
        if (!block || typeof block !== 'object' || Array.isArray(block)) continue
        for (const [key, value] of Object.entries(block as Record<string, unknown>)) {
          if (out[key] === undefined) out[key] = value
        }
      }
    }
    return out
  }

  inspect(key: string): ConfigurationInspectResult {
    return inspectConfigurationValue(key, {
      defaults: this.defaults,
      user: this.userValues,
      project: this.projectValues,
    })
  }

  async update(key: string, value: unknown, target: ConfigurationTarget = 'user'): Promise<void> {
    const prevUser = this.userValues
    const prevProject = this.projectValues
    if (target === 'project') {
      if (!this.projectRoot) {
        throw new Error('No project open — cannot write project settings')
      }
      this.projectValues = applyLayerOverride(this.projectValues, key, value)
    } else {
      this.userValues = applyLayerOverride(this.userValues, key, value)
    }

    const changed = diffEffectiveKeys({
      defaults: this.defaults,
      prevUser,
      prevProject,
      nextUser: this.userValues,
      nextProject: this.projectValues,
    })

    if (key === 'workbench.layout' && target === 'user') {
      this.scheduleUserPersist()
    } else if (target === 'project') {
      await this.persistProject()
    } else {
      await this.persistUser()
    }

    for (const changedKey of changed) {
      this.notify(changedKey, this.get(changedKey))
    }
  }

  onDidChangeConfiguration(listener: (event: ConfigurationChangeEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getUserValues(): Record<string, unknown> {
    return { ...this.userValues }
  }

  getProjectValues(): Record<string, unknown> {
    return { ...this.projectValues }
  }

  getProjectRoot(): string | null {
    return this.projectRoot
  }

  getPersistence(): ConfigurationPersistence | null {
    return this.persistence
  }

  isReady(): boolean {
    return this.ready
  }

  async initialize(persistence: ConfigurationPersistence): Promise<void> {
    this.persistence = persistence
    this.userValues = await persistence.loadUser()
    this.ready = true
    this.unwatchUser?.()
    this.unwatchUser = persistence.watchUser(() => {
      void this.reloadUserFromPersistence()
    })
    for (const key of this.listKeys()) {
      this.notify(key, this.get(key))
    }
  }

  async setProjectRoot(root: string | null): Promise<void> {
    const prevUser = this.userValues
    const prevProject = this.projectValues
    const normalized = root ? normalizeSettingsRoot(root) : null
    this.projectRoot = normalized
    this.unwatchProject?.()
    this.unwatchProject = null
    this.projectValues =
      normalized && this.persistence ? await this.persistence.loadProject(normalized) : {}
    if (normalized && this.persistence) {
      this.unwatchProject = this.persistence.watchProject(normalized, () => {
        void this.reloadProjectFromPersistence()
      })
    }
    const changed = diffEffectiveKeys({
      defaults: this.defaults,
      prevUser,
      prevProject,
      nextUser: this.userValues,
      nextProject: this.projectValues,
    })
    for (const key of changed) {
      this.notify(key, this.get(key))
    }
  }

  /** Replace a layer from disk/localStorage (file watch / JSON editor save). */
  async reloadUserFromPersistence(): Promise<void> {
    if (!this.persistence) return
    const prevUser = this.userValues
    const prevProject = this.projectValues
    this.userValues = await this.persistence.loadUser()
    const changed = diffEffectiveKeys({
      defaults: this.defaults,
      prevUser,
      prevProject,
      nextUser: this.userValues,
      nextProject: this.projectValues,
    })
    for (const key of changed) {
      this.notify(key, this.get(key))
    }
  }

  async reloadProjectFromPersistence(): Promise<void> {
    if (!this.persistence || !this.projectRoot) return
    const prevUser = this.userValues
    const prevProject = this.projectValues
    this.projectValues = await this.persistence.loadProject(this.projectRoot)
    const changed = diffEffectiveKeys({
      defaults: this.defaults,
      prevUser,
      prevProject,
      nextUser: this.userValues,
      nextProject: this.projectValues,
    })
    for (const key of changed) {
      this.notify(key, this.get(key))
    }
  }

  /** Replace user/project values from an edited JSON object (virtual settings doc). */
  async replaceLayer(target: ConfigurationTarget, values: Record<string, unknown>): Promise<void> {
    const prevUser = this.userValues
    const prevProject = this.projectValues
    if (target === 'project') {
      if (!this.projectRoot) throw new Error('No project open')
      this.projectValues = { ...values }
      await this.persistProject()
    } else {
      this.userValues = { ...values }
      await this.persistUser()
    }
    const changed = diffEffectiveKeys({
      defaults: this.defaults,
      prevUser,
      prevProject,
      nextUser: this.userValues,
      nextProject: this.projectValues,
    })
    for (const key of changed) {
      this.notify(key, this.get(key))
    }
  }

  private notify(key: string, value: unknown): void {
    for (const listener of this.listeners) listener({ key, value })
  }

  private scheduleUserPersist(): void {
    if (this.layoutSaveTimer) clearTimeout(this.layoutSaveTimer)
    this.layoutSaveTimer = setTimeout(() => {
      this.layoutSaveTimer = null
      void this.persistUser()
    }, 250)
  }

  private async persistUser(): Promise<void> {
    if (!this.persistence) return
    await this.persistence.saveUser(this.userValues)
  }

  private async persistProject(): Promise<void> {
    if (!this.persistence || !this.projectRoot) return
    await this.persistence.saveProject(this.projectRoot, this.projectValues)
  }
}

export const configurationStore = new ConfigurationStore()

configurationStore.registerBuiltinDefaults(WORKBENCH_CONFIGURATION_PROPERTIES)

export {
  normalizeSettingsRoot,
  parseSettingsObject,
  stringifySettingsObject,
} from './configuration-layers'
