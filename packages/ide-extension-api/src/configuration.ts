export type ConfigurationPropertyType = 'string' | 'number' | 'boolean' | 'array' | 'object'

export type ConfigurationPropertyEditor = 'text' | 'executable-path' | 'file-associations'

export type ConfigurationTarget = 'user' | 'project'

export interface ConfigurationPropertySchema {
  type: ConfigurationPropertyType
  default?: unknown
  /** Settings description (or message key). */
  description?: string
  enum?: unknown[]
  /** Select labels (or message keys), parallel to `enum`. */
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
  /** Settings nav title (or message key). */
  title: string
  /** Settings nav subtitle (or message key). */
  description?: string
  order?: number
}

export interface ConfigurationChangeEvent {
  key: string
  value: unknown
}

export interface ConfigurationInspectResult {
  key: string
  defaultValue: unknown
  userValue: unknown
  projectValue: unknown
  effectiveValue: unknown
}
