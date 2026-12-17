import { cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import {
  Binary,
  Combine,
  Database,
  FileInput,
  FlipHorizontal2,
  FolderOpen,
  GitBranch,
  Globe,
  Plus,
  Sparkles,
  Variable,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { TrustedFolderFilePickerDialog } from '~/components/TrustedFolders/TrustedFolderFilePickerDialog'
import { useTranslation } from '~/i18n'
import type { FlowTemplateKind } from '~/lib/flows'
import { useFlowsStore } from '~/store/flows'
import { flowTrustedFilePickerFilters } from './flow-file-picker-filters'

type FlowsEmptyCanvasProps = {
  onNewFlow: () => void
  onImport: (text: string) => { ok: true; id: string } | { ok: false; error: string }
  onTemplate: (kind: FlowTemplateKind) => void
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
        'group border-border/70 bg-background flex min-h-[4.5rem] items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left',
        'shadow-xs transition-[border-color,background-color,box-shadow] duration-150',
        'hover:border-border hover:bg-muted/40 hover:shadow-sm',
        'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none'
      )}
    >
      <span
        className={cn(
          'border-border/60 bg-muted/40 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
          'text-muted-foreground group-hover:border-primary/30 group-hover:bg-primary/10 group-hover:text-primary transition-colors duration-150'
        )}
        aria-hidden
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 pt-0.5">
        <span className="text-foreground block text-xs leading-4 font-medium">{title}</span>
        <span className="text-muted-foreground mt-1 block text-[11px] leading-snug">{hint}</span>
      </span>
    </button>
  )
}

/** Full-workspace empty state when the library has no flows. */
export function FlowsEmptyCanvas({
  onNewFlow,
  onImport,
  onTemplate,
  className,
}: FlowsEmptyCanvasProps) {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [openTrusted, setOpenTrusted] = useState(false)
  const filePickerFilters = flowTrustedFilePickerFilters(t)
  const openFlowFromTrustedFile = useFlowsStore((s) => s.openFlowFromTrustedFile)

  const templates: Array<{
    kind: FlowTemplateKind
    icon: LucideIcon
    title: string
    hint: string
  }> = [
    {
      kind: 'operators',
      icon: Sparkles,
      title: t('flows.templateOperators'),
      hint: t('flows.templateOperatorsHint'),
    },
    {
      kind: 'operators-combine',
      icon: Combine,
      title: t('flows.templateOperatorsCombine'),
      hint: t('flows.templateOperatorsCombineHint'),
    },
    {
      kind: 'operators-accumulate',
      icon: Binary,
      title: t('flows.templateOperatorsAccumulate'),
      hint: t('flows.templateOperatorsAccumulateHint'),
    },
    {
      kind: 'operators-slice',
      icon: FlipHorizontal2,
      title: t('flows.templateOperatorsSlice'),
      hint: t('flows.templateOperatorsSliceHint'),
    },
    {
      kind: 'evaluate-logic',
      icon: Variable,
      title: t('flows.templateEvaluateLogic'),
      hint: t('flows.templateEvaluateLogicHint'),
    },
    {
      kind: 'query-data',
      icon: Database,
      title: t('flows.templateQueryData'),
      hint: t('flows.templateQueryDataHint'),
    },
    {
      kind: 'http-info',
      icon: Globe,
      title: t('flows.templateHttpInfo'),
      hint: t('flows.templateHttpInfoHint'),
    },
    {
      kind: 'files',
      icon: FolderOpen,
      title: t('flows.templateFiles'),
      hint: t('flows.templateFilesHint'),
    },
  ]

  return (
    <div
      className={cn(
        'bg-muted/15 relative flex h-full min-h-0 w-full flex-col overflow-hidden',
        className
      )}
    >
      <div
        aria-hidden
        className="border-border/50 bg-background/80 pointer-events-none absolute inset-5 rounded-xl border border-dashed sm:inset-8"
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
        contentClassName="max-w-lg"
        action={
          <div className="flex w-full max-w-lg min-w-0 flex-col gap-2">
            <TrustedFolderFilePickerDialog
              open={openTrusted}
              onOpenChange={setOpenTrusted}
              title={t('flows.openFromTrustedFolder')}
              mode="open"
              showPreview={false}
              filters={filePickerFilters}
              defaultFilterId="json"
              confirmLabel={t('trustedFolders.pickerOpen')}
              onConfirm={async (dest) => {
                const result = await openFlowFromTrustedFile({
                  alias: dest.alias,
                  relativePath: dest.relativePath,
                })
                if (!result.ok) {
                  return {
                    ok: false as const,
                    error: t('flows.fileOpenFailed', { error: result.error }),
                  }
                }
              }}
            />
            <div className="flex w-full min-w-0 gap-2">
              <EmptyPanelAction
                variant="default"
                icon={Plus}
                onClick={onNewFlow}
                className="h-9 min-w-0 flex-1 gap-1.5 px-3 text-xs shadow-xs"
              >
                {t('flows.newFlow')}
              </EmptyPanelAction>
              <EmptyPanelAction
                variant="outline"
                icon={FileInput}
                onClick={() => fileRef.current?.click()}
                className="h-9 min-w-0 flex-1 gap-1.5 px-3 text-xs"
              >
                {t('flows.import')}
              </EmptyPanelAction>
            </div>
            <EmptyPanelAction
              variant="outline"
              icon={FolderOpen}
              onClick={() => setOpenTrusted(true)}
              className="h-9 w-full min-w-0 gap-1.5 px-3 text-xs"
            >
              {t('flows.openFromTrustedFolder')}
            </EmptyPanelAction>
            {importError ? (
              <p className="text-destructive text-center text-[11px]" role="alert">
                {importError}
              </p>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) {
                  void file.text().then((text) => {
                    const result = onImport(text)
                    setImportError(
                      result.ok ? null : t('flows.importFailed', { error: result.error })
                    )
                  })
                }
                e.target.value = ''
              }}
            />

            <div className="flex items-center gap-2 px-0.5" role="presentation">
              <span className="bg-border/70 h-px flex-1" aria-hidden />
              <span className="text-muted-foreground shrink-0 text-[10px] font-medium tracking-wide uppercase">
                {t('flows.emptyCanvasOrTemplates')}
              </span>
              <span className="bg-border/70 h-px flex-1" aria-hidden />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {templates.map((item) => (
                <TemplateStartCard
                  key={item.kind}
                  icon={item.icon}
                  title={item.title}
                  hint={item.hint}
                  onClick={() => onTemplate(item.kind)}
                />
              ))}
            </div>
          </div>
        }
      />
    </div>
  )
}
