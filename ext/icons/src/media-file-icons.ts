import type { ExtensionManifest } from '@4d/ide-extension-api'

/** Priority > TableForms (15) so Images/*.png is not shown as a table icon. */
const MEDIA_ICON_PRIORITY = 40

export const MEDIA_FILE_ICONS: NonNullable<ExtensionManifest['contributes']['fileIcons']> = [
  {
    pattern: '**/*.{png,jpg,jpeg,gif,webp,bmp,ico,svg,tif,tiff,avif}',
    icon: 'image',
    color: 'text-emerald-600 dark:text-emerald-400',
    priority: MEDIA_ICON_PRIORITY,
  },
  {
    pattern: '**/*.pdf',
    icon: 'file-text',
    color: 'text-red-600 dark:text-red-400',
    priority: MEDIA_ICON_PRIORITY,
  },
  {
    pattern: '**/*.{csv,tsv}',
    icon: 'sheet',
    color: 'text-teal-600 dark:text-teal-400',
    priority: MEDIA_ICON_PRIORITY,
  },
  {
    pattern: '**/*.{md,markdown,mdown}',
    icon: 'file-text',
    color: 'text-sky-600 dark:text-sky-400',
    priority: MEDIA_ICON_PRIORITY,
  },
]
