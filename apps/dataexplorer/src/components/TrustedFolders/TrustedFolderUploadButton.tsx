import { Button, useToast } from '@4d/ui'
import { FolderTree } from 'lucide-react'
import { useState } from 'react'
import { TrustedFolderPickerDialog } from '~/components/TrustedFolders/TrustedFolderPickerDialog'
import { useTranslation } from '~/i18n'
import {
  filesTemplateToken,
  hasTrustedFolderFs,
  relativePathFromRoot,
  resolveTrustedFile,
  trustedFolderErrorI18n,
} from '~/lib/trusted-folders'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

export function TrustedFolderUploadButton({
  onFile,
  disabled,
  accept,
  size = 'sm',
}: {
  onFile: (file: File) => void | Promise<void>
  disabled?: boolean
  accept?: string
  size?: 'sm' | 'xs'
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const getFolders = useTrustedFoldersStore((s) => s.getFolders)

  if (!hasTrustedFolderFs()) return null

  const loadTemplate = async (template: string) => {
    try {
      const file = await resolveTrustedFile(template, getFolders())
      await onFile(file)
    } catch (err) {
      const mapped = trustedFolderErrorI18n(err)
      toast({ title: t(mapped.key, mapped.params), variant: 'destructive' })
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size={size}
        className={size === 'xs' ? 'h-6 gap-1 px-2 text-xs' : 'h-8 gap-1 px-2 text-xs'}
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation()
          setOpen(true)
        }}
      >
        <FolderTree className="h-3 w-3" />
        {t('entity.fromTrustedFolder')}
      </Button>
      <TrustedFolderPickerDialog
        open={open}
        onOpenChange={setOpen}
        accept={accept}
        onPickTemplate={(template) => {
          void loadTemplate(template)
        }}
        onPickFile={({ folder, entry }) => {
          const relative = relativePathFromRoot(folder.path, entry.path)
          void loadTemplate(filesTemplateToken(folder.alias, relative))
        }}
      />
    </>
  )
}
