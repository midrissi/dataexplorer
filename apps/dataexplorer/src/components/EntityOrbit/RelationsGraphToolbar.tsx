import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { ChevronLeft, ChevronRight, Focus, Maximize2, Unlink, ZoomIn, ZoomOut } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from '~/i18n'

type RelationsGraphToolbarProps = {
  canGoBack: boolean
  canGoForward: boolean
  canUnlink: boolean
  canMakeCenter: boolean
  canZoomIn: boolean
  canZoomOut: boolean
  onBack: () => void
  onForward: () => void
  onMakeCenter: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onFitToView: () => void
  onUnlink: () => void
  className?: string
}

function ToolButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground h-7 w-7"
          disabled={disabled}
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}

function Divider() {
  return <div className="bg-border mx-0.5 h-4 w-px shrink-0" aria-hidden />
}

export function RelationsGraphToolbar({
  canGoBack,
  canGoForward,
  canUnlink,
  canMakeCenter,
  canZoomIn,
  canZoomOut,
  onBack,
  onForward,
  onMakeCenter,
  onZoomIn,
  onZoomOut,
  onFitToView,
  onUnlink,
  className,
}: RelationsGraphToolbarProps) {
  const { t } = useTranslation()

  return (
    <TooltipProvider delayDuration={200}>
      <div
        className={cn(
          'pointer-events-auto absolute top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5',
          'border-border/80 bg-background/90 rounded-lg border px-1 py-0.5 shadow-sm backdrop-blur-sm',
          className
        )}
        data-testid="relations-graph-toolbar"
        role="toolbar"
        aria-label={t('entityOrbit.toolbarLabel')}
      >
        <ToolButton label={t('entityOrbit.toolbarBack')} disabled={!canGoBack} onClick={onBack}>
          <ChevronLeft className="h-3.5 w-3.5" />
        </ToolButton>
        <ToolButton
          label={t('entityOrbit.toolbarForward')}
          disabled={!canGoForward}
          onClick={onForward}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </ToolButton>

        <Divider />

        <ToolButton
          label={t('entityOrbit.actionMakeCenter')}
          disabled={!canMakeCenter}
          onClick={onMakeCenter}
        >
          <Focus className="h-3.5 w-3.5" />
        </ToolButton>

        <Divider />

        <ToolButton
          label={t('entityOrbit.toolbarZoomOut')}
          disabled={!canZoomOut}
          onClick={onZoomOut}
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </ToolButton>
        <ToolButton label={t('entityOrbit.toolbarZoomIn')} disabled={!canZoomIn} onClick={onZoomIn}>
          <ZoomIn className="h-3.5 w-3.5" />
        </ToolButton>
        <ToolButton label={t('entityOrbit.toolbarFitView')} onClick={onFitToView}>
          <Maximize2 className="h-3.5 w-3.5" />
        </ToolButton>

        <Divider />

        <ToolButton label={t('entityOrbit.unlink')} disabled={!canUnlink} onClick={onUnlink}>
          <Unlink className="h-3.5 w-3.5" />
        </ToolButton>
      </div>
    </TooltipProvider>
  )
}
