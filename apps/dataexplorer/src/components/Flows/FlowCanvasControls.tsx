import { Button, cn } from '@4d/ui'
import { Panel, useReactFlow, useStore, useUpdateNodeInternals } from '@xyflow/react'
import { LayoutGrid, Loader2, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useTranslation } from '~/i18n'

const FIT_PADDING = 0.2
const FIT_DURATION_MS = 200
const FIT_MAX_ZOOM = 1.25

export function FlowCanvasControls({
  className,
  onOrganize,
}: {
  className?: string
  onOrganize?: () => Promise<void> | void
}) {
  const { t } = useTranslation()
  const { zoomIn, zoomOut, fitView, getNodes } = useReactFlow()
  const updateNodeInternals = useUpdateNodeInternals()
  const nodeCount = useStore((s) => s.nodes.length)
  const [organizing, setOrganizing] = useState(false)

  const handleFitView = useCallback(() => {
    const ids = getNodes().map((n) => n.id)
    if (ids.length === 0) return
    updateNodeInternals(ids)
    requestAnimationFrame(() => {
      void fitView({
        padding: FIT_PADDING,
        duration: FIT_DURATION_MS,
        maxZoom: FIT_MAX_ZOOM,
      })
    })
  }, [fitView, getNodes, updateNodeInternals])

  const handleOrganize = useCallback(async () => {
    if (!onOrganize || organizing) return
    setOrganizing(true)
    try {
      await onOrganize()
    } finally {
      setOrganizing(false)
    }
  }, [onOrganize, organizing])

  return (
    <Panel
      position="bottom-left"
      className={cn(
        'border-border bg-card m-2 flex flex-col gap-0.5 rounded-md border p-0.5 shadow-sm',
        className
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-foreground h-7 w-7"
        aria-label={t('settings.zoomIn')}
        title={t('settings.zoomIn')}
        onClick={() => zoomIn({ duration: FIT_DURATION_MS })}
      >
        <ZoomIn className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-foreground h-7 w-7"
        aria-label={t('settings.zoomOut')}
        title={t('settings.zoomOut')}
        onClick={() => zoomOut({ duration: FIT_DURATION_MS })}
      >
        <ZoomOut className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-foreground h-7 w-7"
        aria-label={t('dataclassGraph.fitToView')}
        title={t('dataclassGraph.fitToView')}
        onClick={handleFitView}
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-foreground h-7 w-7"
        aria-label={t('flows.autoOrganize')}
        title={t('flows.autoOrganize')}
        disabled={!onOrganize || organizing || nodeCount === 0}
        onClick={() => void handleOrganize()}
      >
        {organizing ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <LayoutGrid className="h-3.5 w-3.5" />
        )}
      </Button>
    </Panel>
  )
}
