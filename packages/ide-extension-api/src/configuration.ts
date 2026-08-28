export type ConfigurationPropertyType = 'string' | 'number' | 'boolean' | 'array' | 'object'

export type ConfigurationPropertyEditor = 'text' | 'executable-path'

export interface ConfigurationPropertySchema {
  type: ConfigurationPropertyType
  default?: unknown
  description?: string
  enum?: unknown[]
  enumLabels?: string[]
  order?: number
  editor?: ConfigurationPropertyEditor
}

export interface ConfigurationContribution {
  title?: string
  properties: Record<string, ConfigurationPropertySchema>
}

export interface SettingsSectionContribution {
  id: string
  title: string
  description?: string
  order?: number
}

export interface ConfigurationChangeEvent {
  key: string
  value: unknown
}
