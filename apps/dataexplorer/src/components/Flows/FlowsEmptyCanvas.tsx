import { cn } from '@4d/ui'
import { Code2, GitBranch, Globe, LayoutTemplate, Plus, Sparkles } from 'lucide-react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { useTranslation } from '~/i18n'

type TemplateKind = 'demo-data' | 'ping-info'

type FlowsEmptyCanvasProps = {
  onNewFlow: () => void
  onTemplate: (kind: TemplateKind) => void
  className?: string
}

/** Full-area empty state when no flow is selected — actions live where attention is. */
export function FlowsEmptyCanvas({ onNewFlow, onTemplate, className }: FlowsEmptyCanvasProps) {
  const { t } = useTranslation()

  return (
    <div
      className={cn(
        'relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background',
        className
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,hsl(var(--primary)/0.08),transparent_55%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.4] dark:opacity-[0.25]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, hsl(var(--border) / 0.7) 1px, transparent 0)',
          backgroundSize: '20px 20px',
          maskImage: 'radial-gradient(ellipse at center, black 20%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 20%, transparent 75%)',
        }}
      />

      <EmptyPanel
        icon={GitBranch}
        badgeIcon={Sparkles}
        badgeTone="primary"
        title={t('flows.emptyCanvasTitle')}
        description={t('flows.emptyCanvasDescription')}
        ghost="cards"
        size="lg"
        className="relative z-10 min-h-0 flex-1 border-0 bg-transparent"
        contentClassName="max-w-md"
        chips={[
          { label: t('flows.nodes.http.label'), icon: Globe, tone: 'cyan' },
          { label: t('flows.nodes.evaluate.label'), icon: Code2, tone: 'primary' },
          { label: t('flows.nodes.generate.label'), icon: Sparkles, tone: 'amber' },
        ]}
        action={
          <>
            <EmptyPanelAction
              variant="default"
              icon={Plus}
              onClick={onNewFlow}
              className="h-8 gap-1.5 px-3 text-xs"
            >
              {t('flows.newFlow')}
            </EmptyPanelAction>
            <EmptyPanelAction
              variant="outline"
              icon={LayoutTemplate}
              onClick={() => onTemplate('demo-data')}
              className="h-8 gap-1.5 px-3 text-xs"
            >
              {t('flows.templateDemoData')}
            </EmptyPanelAction>
            <EmptyPanelAction
              variant="secondary"
              icon={Globe}
              onClick={() => onTemplate('ping-info')}
              className="h-8 gap-1.5 px-3 text-xs"
            >
              {t('flows.templatePingInfo')}
            </EmptyPanelAction>
          </>
        }
      />
    </div>
  )
}
