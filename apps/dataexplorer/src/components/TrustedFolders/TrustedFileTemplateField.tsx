import { Button, TemplatedTextInput } from '@4d/ui'
import { FolderTree } from 'lucide-react'
import { useState } from 'react'
import { useTemplatedEnvFieldProps } from '~/components/Environments/use-templated-env-field-props'
import { TrustedFolderPickerDialog } from '~/components/TrustedFolders/TrustedFolderPickerDialog'
import { useTranslation } from '~/i18n'
import { hasTrustedFolderFs } from '~/lib/trusted-folders'

export function TrustedFileTemplateField({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  const { t } = useTranslation()
  const envField = useTemplatedEnvFieldProps()
  const [pickerOpen, setPickerOpen] = useState(false)
  const native = hasTrustedFolderFs()

  return (
    <div className="flex min-w-0 items-center gap-1">
      <TemplatedTextInput
        className="h-7 min-w-0 flex-1 font-mono text-xs"
        value={value}
        onChange={onChange}
        placeholder={placeholder ?? t('trustedFolders.templatePlaceholder')}
        {...envField}
      />
      {native ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={() => setPickerOpen(true)}
          aria-label={t('trustedFolders.browse')}
        >
          <FolderTree className="h-3.5 w-3.5" />
        </Button>
      ) : null}
      <TrustedFolderPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onPickTemplate={onChange}
      />
    </div>
  )
}
