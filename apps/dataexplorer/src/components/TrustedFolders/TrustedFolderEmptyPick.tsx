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
        'relative flex min-h-0 flex-1 cursor-pointer flex-col overflow-hidden bg-muted/15 p-2 text-left',
        'transition-colors duration-150 hover:bg-muted/25',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        className
      )}
      aria-label={t('trustedFolders.add')}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-2 rounded-lg border border-border/50 border-dashed bg-background/80"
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
