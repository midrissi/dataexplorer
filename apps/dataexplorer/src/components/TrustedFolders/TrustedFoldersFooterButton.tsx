import { Button, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { FolderTree } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { hasTrustedFolderFs } from '~/lib/trusted-folders'
import { useTabsStore } from '~/store/tabs'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

export function TrustedFoldersFooterButton({ size = 'sm' }: { size?: 'sm' | 'default' }) {
  const { t } = useTranslation()
  const revision = useTrustedFoldersStore((s) => s.revision)
  const getFolders = useTrustedFoldersStore((s) => s.getFolders)
  const openTrustedFoldersTab = useTabsStore((s) => s.openTrustedFoldersTab)
  void revision
  const count = getFolders().length
  if (!hasTrustedFolderFs()) return null

  return (
    <TooltipProvider delayDuration={250}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size={size === 'sm' ? 'sm' : 'default'}
            className="text-muted-foreground hover:bg-muted hover:text-foreground h-6 gap-1 px-1.5 text-[11px]"
            onClick={() => openTrustedFoldersTab()}
            aria-label={t('trustedFolders.switcherLabel')}
          >
            <FolderTree className="size-3 shrink-0" aria-hidden />
            {count > 0 ? <span className="font-mono tabular-nums">{count}</span> : null}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{t('trustedFolders.switcherLabel')}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
