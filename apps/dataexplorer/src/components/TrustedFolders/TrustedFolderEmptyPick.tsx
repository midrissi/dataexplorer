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
        'bg-muted/15 relative flex min-h-0 flex-1 cursor-pointer flex-col overflow-hidden p-2 text-left',
        'hover:bg-muted/25 transition-colors duration-150',
        'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset',
        className
      )}
      aria-label={t('trustedFolders.add')}
    >
      <div
        aria-hidden
        className="border-border/50 bg-background/80 pointer-events-none absolute inset-2 rounded-lg border border-dashed"
      />
      <EmptyPanel
        icon={FolderTree}
        badgeIcon={FolderPlus}
        badgeTone="primary"
        title={t('trustedFolders.emptyTitle')}
        description={t('trustedFolders.emptyPickHint')}
        ghost="none"
        bordered={false}
        size="sm"
        className="pointer-events-none relative z-1 min-h-0 flex-1"
      />
    </button>
  )
}
