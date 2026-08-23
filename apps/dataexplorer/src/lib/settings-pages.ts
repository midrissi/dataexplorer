export const SETTINGS_PAGE_IDS = [
  'general',
  'database',
  'profiles',
  'dataclasses',
  'shortcuts',
  'ai',
  'widgets',
  'misc',
] as const

export type SettingsPageId = (typeof SETTINGS_PAGE_IDS)[number]

export type SettingsSectionHint = 'shortcuts' | 'ai'

export function settingsPageFromSection(section?: SettingsSectionHint): SettingsPageId {
  if (section === 'shortcuts') return 'shortcuts'
  if (section === 'ai') return 'ai'
  return 'general'
}

export function settingsPageTabFields(page: SettingsPageId): {
  page: SettingsPageId
  shortcutsExpanded: boolean
  dataclassesExpanded: boolean
  assistantToolsExpanded: boolean
  widgetsExpanded: boolean
  scrollToSection: null
} {
  return {
    page,
    shortcutsExpanded: page === 'shortcuts',
    dataclassesExpanded: page === 'dataclasses',
    assistantToolsExpanded: page === 'ai',
    widgetsExpanded: page === 'widgets',
    scrollToSection: null,
  }
}
