import type {
  ConfigurationChangeEvent,
  ConfigurationPropertySchema,
  ExtensionManifest,
} from '@4d/ide-extension-api'

const STORAGE_KEY = '4d-ide:configuration'

class ConfigurationStore {
  private values: Record<string, unknown> = {}
  private defaults = new Map<string, unknown>()
  private schemas = new Map<string, ConfigurationPropertySchema>()
  private listeners = new Set<(event: ConfigurationChangeEvent) => void>()

  constructor() {
    this.load()
  }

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

  getSchema(key: string): ConfigurationPropertySchema | undefined {
    return this.schemas.get(key)
  }

  listKeys(prefix?: string): string[] {
    const keys = new Set([...this.schemas.keys(), ...Object.keys(this.values)])
    return [...keys]
      .filter((key) => !prefix || key.startsWith(`${prefix}.`))
      .sort()
  }

  get<T = unknown>(key: string): T {
    if (key in this.values) return this.values[key] as T
    if (this.defaults.has(key)) return this.defaults.get(key) as T
    return undefined as T
  }

  async update(key: string, value: unknown): Promise<void> {
    this.values[key] = value
    this.persist()
    for (const listener of this.listeners) listener({ key, value })
  }

  onDidChangeConfiguration(listener: (event: ConfigurationChangeEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Record<string, unknown>
      this.values = parsed
    } catch {
      this.values = {}
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values))
    } catch {
      /* private browsing */
    }
  }
}

export const configurationStore = new ConfigurationStore()
