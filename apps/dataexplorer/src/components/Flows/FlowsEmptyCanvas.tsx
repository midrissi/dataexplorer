import { cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import { Database, GitBranch, Globe, Plus, Sparkles } from 'lucide-react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { useTranslation } from '~/i18n'

type TemplateKind = 'demo-data' | 'ping-info'

type FlowsEmptyCanvasProps = {
  onNewFlow: () => void
  onTemplate: (kind: TemplateKind) => void
  className?: string
}

function TemplateStartCard({
  icon: Icon,
  title,
  hint,
  onClick,
}: {
  icon: LucideIcon
  title: string
  hint: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group flex min-h-[4.5rem] items-start gap-2.5 rounded-lg border border-border/70 bg-background px-3 py-2.5 text-left',
        'shadow-xs transition-[border-color,background-color,box-shadow] duration-150',
        'hover:border-border hover:bg-muted/40 hover:shadow-sm',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border/60 bg-muted/40',
          'text-muted-foreground transition-colors duration-150 group-hover:border-primary/30 group-hover:bg-primary/10 group-hover:text-primary'
        )}
        aria-hidden
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 pt-0.5">
        <span className="block font-medium text-foreground text-xs leading-4">{title}</span>
        <span className="mt-1 block text-[11px] text-muted-foreground leading-snug">{hint}</span>
      </span>
    </button>
  )
}

/** Full-workspace empty state when the library has no flows. */
export function FlowsEmptyCanvas({ onNewFlow, onTemplate, className }: FlowsEmptyCanvasProps) {
  const { t } = useTranslation()

  return (
    <div
      className={cn(
        'relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-muted/15',
        className
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-5 rounded-xl border border-border/50 border-dashed bg-background/80 sm:inset-8"
      />

      <EmptyPanel
        icon={GitBranch}
        badgeIcon={Sparkles}
        badgeTone="primary"
        title={t('flows.emptyCanvasTitle')}
        description={t('flows.emptyCanvasDescription')}
        ghost="none"
        size="lg"
        align="center"
        className="relative z-1 h-full min-h-0 w-full flex-1 justify-center"
        contentClassName="max-w-md"
        action={
          <div className="flex w-full max-w-sm flex-col gap-3">
            <EmptyPanelAction
              variant="default"
              icon={Plus}
              onClick={onNewFlow}
              className="h-9 w-full gap-1.5 px-3 text-xs shadow-xs"
            >
              {t('flows.newFlow')}
            </EmptyPanelAction>

            <div className="flex items-center gap-2 px-0.5" role="presentation">
              <span className="h-px flex-1 bg-border/70" aria-hidden />
              <span className="shrink-0 font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
                {t('flows.emptyCanvasOrTemplates')}
              </span>
              <span className="h-px flex-1 bg-border/70" aria-hidden />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <TemplateStartCard
                icon={Database}
                title={t('flows.templateDemoData')}
                hint={t('flows.templateDemoDataHint')}
                onClick={() => onTemplate('demo-data')}
              />
              <TemplateStartCard
                icon={Globe}
                title={t('flows.templatePingInfo')}
                hint={t('flows.templatePingInfoHint')}
                onClick={() => onTemplate('ping-info')}
              />
            </div>
          </div>
        }
      />
    </div>
  )
}
