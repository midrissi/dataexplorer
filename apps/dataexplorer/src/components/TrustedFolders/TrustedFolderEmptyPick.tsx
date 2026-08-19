import { cn } from '@4d/ui'
import { FolderPlus, FolderTree } from 'lucide-react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { useTranslation } from '~/i18n'

/** Empty trusted-folders surface: the whole panel opens the OS folder picker. */
export function TrustedFolderEmptyPick({
  onPick,
  className,
}: {
  onPick: () => void
  className?: string
}) {
  const { t } = useTranslation()

  return (
    <button
      type="button"
      onClick={onPick}
      className={cn(
        'flex min-h-0 flex-1 cursor-pointer flex-col bg-muted/10 p-2 text-left',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        className
      )}
      aria-label={t('trustedFolders.add')}
    >
      <EmptyPanel
        icon={FolderTree}
        badgeIcon={FolderPlus}
        badgeTone="primary"
        title={t('trustedFolders.emptyTitle')}
        description={t('trustedFolders.emptyPickHint')}
        ghost="rows"
        bordered
        size="sm"
        className="pointer-events-none min-h-0 flex-1"
      />
    </button>
  )
}
