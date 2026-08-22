import type { TrustedFilePickerFilter } from '~/lib/trusted-folders'

export function flowTrustedFilePickerFilters(
  t: (key: string) => string
): TrustedFilePickerFilter[] {
  return [
    { id: 'json', label: t('trustedFolders.filterJson'), accept: '.json,application/json' },
    { id: 'all', label: t('trustedFolders.filterAllFiles') },
  ]
}
