import { TrustedFolderFilePickerDialog } from '~/components/TrustedFolders/TrustedFolderFilePickerDialog'
import { useTranslation } from '~/i18n'
import type {
  TrustedFilePickerFilter,
  TrustedFolder,
  TrustedFolderDirEntry,
} from '~/lib/trusted-folders'

export function TrustedFolderPickerDialog({
  open,
  onOpenChange,
  onPickTemplate,
  onPickFile,
  accept,
  showPreview = true,
  filters,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPickTemplate?: (template: string) => void
  onPickFile?: (filePath: { folder: TrustedFolder; entry: TrustedFolderDirEntry }) => void
  accept?: string
  showPreview?: boolean
  filters?: readonly TrustedFilePickerFilter[]
}) {
  const { t } = useTranslation()
  const resolvedFilters =
    filters ??
    (accept
      ? [
          { id: 'allowed', label: t('trustedFolders.filterAllowed'), accept },
          { id: 'all', label: t('trustedFolders.filterAllFiles') },
        ]
      : undefined)

  return (
    <TrustedFolderFilePickerDialog
      open={open}
      onOpenChange={onOpenChange}
      showPreview={showPreview}
      mode="open"
      filters={resolvedFilters}
      defaultFilterId={resolvedFilters?.[0]?.id}
      onPickTemplate={onPickTemplate}
      onPickFile={onPickFile}
    />
  )
}
