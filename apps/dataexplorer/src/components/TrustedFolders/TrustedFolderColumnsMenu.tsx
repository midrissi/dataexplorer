import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { Columns3 } from 'lucide-react'
import { useTranslation } from '~/i18n'
import {
  LIST_COLUMN_IDS,
  listColumnLabelKey,
  type TrustedFolderListColumn,
  toggleListColumn,
} from '~/lib/trusted-folders/list-columns'

export function TrustedFolderColumnsMenu({
  columns,
  onChange,
}: {
  columns: readonly TrustedFolderListColumn[]
  onChange: (next: TrustedFolderListColumn[]) => void
}) {
  const { t } = useTranslation()
  const selected = new Set(columns)

  return (
    <DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                aria-label={t('trustedFolders.columns')}
              >
                <Columns3 className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>{t('trustedFolders.columns')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <DropdownMenuContent align="end" className="w-52">
        {LIST_COLUMN_IDS.map((id) => (
          <DropdownMenuCheckboxItem
            key={id}
            checked={selected.has(id)}
            onCheckedChange={() => onChange(toggleListColumn(columns, id))}
            onSelect={(event) => event.preventDefault()}
          >
            {t(listColumnLabelKey(id, 'picker'))}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
