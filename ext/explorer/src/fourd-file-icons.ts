import type { ExtensionManifest } from '@4d/ide-extension-api'

/** 4D project file icons — patterns follow Project/Sources layout (4D docs architecture). */
export const FOURD_PROJECT_FILE_ICONS: NonNullable<ExtensionManifest['contributes']['fileIcons']> =
  [
    {
      pattern: 'Sources/Classes/**',
      icon: 'braces',
      color: 'text-sky-600 dark:text-sky-400',
      priority: 20,
      when: 'both',
    },
    {
      pattern: 'Sources/Methods/**',
      icon: 'function-square',
      color: 'text-indigo-600 dark:text-indigo-400',
      priority: 20,
      when: 'both',
    },
    {
      pattern: 'Sources/DatabaseMethods/**',
      icon: 'database',
      color: 'text-orange-600 dark:text-orange-400',
      priority: 20,
      when: 'both',
    },
    {
      pattern: 'Sources/Forms/**',
      icon: 'layout-template',
      color: 'text-violet-500',
      priority: 15,
      when: 'both',
    },
    {
      pattern: 'Sources/TableForms/**',
      icon: 'table',
      color: 'text-violet-500',
      priority: 15,
      when: 'both',
    },
    {
      pattern: 'Sources/Triggers/**',
      icon: 'zap',
      color: 'text-yellow-600 dark:text-yellow-400',
      priority: 15,
      when: 'both',
    },
    { pattern: '**/roles.json', icon: 'shield', color: 'text-rose-500', priority: 30 },
    {
      pattern: '**/HTTPHandlers.json',
      icon: 'globe',
      color: 'text-cyan-600 dark:text-cyan-400',
      priority: 30,
    },
    {
      pattern: '**/HTTPRules.json',
      icon: 'route',
      color: 'text-cyan-600 dark:text-cyan-400',
      priority: 30,
    },
    {
      pattern: '**/catalog.4DCatalog',
      icon: 'database',
      color: 'text-emerald-600 dark:text-emerald-400',
      priority: 30,
    },
    {
      pattern: '**/catalog_editor.json',
      icon: 'database',
      color: 'text-emerald-500',
      priority: 25,
    },
    {
      pattern: '**/folders.json',
      icon: 'folder-tree',
      color: 'text-muted-foreground',
      priority: 25,
    },
    { pattern: '**/menus.json', icon: 'menu', color: 'text-muted-foreground', priority: 25 },
    {
      pattern: '**/dependencies.json',
      icon: 'package',
      color: 'text-muted-foreground',
      priority: 25,
    },
    {
      pattern: '**/settings.4DSettings',
      icon: 'settings',
      color: 'text-muted-foreground',
      priority: 25,
    },
    { pattern: '**/lists.json', icon: 'list', color: 'text-muted-foreground', priority: 20 },
    { pattern: '**/filters.json', icon: 'filter', color: 'text-muted-foreground', priority: 20 },
    { pattern: '**/tips.json', icon: 'lightbulb', color: 'text-muted-foreground', priority: 20 },
    { pattern: '**/AIProviders.json', icon: 'sparkles', color: 'text-primary', priority: 20 },
    {
      pattern: '*.4DProject',
      icon: 'file-box',
      color: 'text-primary',
      priority: 35,
    },
    {
      pattern: '**/*.4DProject',
      icon: 'file-box',
      color: 'text-primary',
      priority: 35,
    },
    { pattern: '**/*.4dm', icon: 'file-code', color: 'text-primary', priority: 1 },
  ]
