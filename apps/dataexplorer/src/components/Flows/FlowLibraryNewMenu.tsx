import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import {
  Binary,
  ChevronDown,
  Combine,
  Database,
  FilePlus,
  FlipHorizontal2,
  FolderOpen,
  Globe,
  Plus,
  Sparkles,
  Variable,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from '~/i18n'
import type { FlowTemplateKind } from '~/lib/flows'

const TEMPLATES = [
  {
    kind: 'operators' as const,
    labelKey: 'flows.templateOperators',
    hintKey: 'flows.templateOperatorsHint',
    icon: Sparkles,
  },
  {
    kind: 'operators-combine' as const,
    labelKey: 'flows.templateOperatorsCombine',
    hintKey: 'flows.templateOperatorsCombineHint',
    icon: Combine,
  },
  {
    kind: 'operators-accumulate' as const,
    labelKey: 'flows.templateOperatorsAccumulate',
    hintKey: 'flows.templateOperatorsAccumulateHint',
    icon: Binary,
  },
  {
    kind: 'operators-slice' as const,
    labelKey: 'flows.templateOperatorsSlice',
    hintKey: 'flows.templateOperatorsSliceHint',
    icon: FlipHorizontal2,
  },
  {
    kind: 'evaluate-logic' as const,
    labelKey: 'flows.templateEvaluateLogic',
    hintKey: 'flows.templateEvaluateLogicHint',
    icon: Variable,
  },
  {
    kind: 'query-data' as const,
    labelKey: 'flows.templateQueryData',
    hintKey: 'flows.templateQueryDataHint',
    icon: Database,
  },
  {
    kind: 'http-info' as const,
    labelKey: 'flows.templateHttpInfo',
    hintKey: 'flows.templateHttpInfoHint',
    icon: Globe,
  },
  {
    kind: 'files' as const,
    labelKey: 'flows.templateFiles',
    hintKey: 'flows.templateFilesHint',
    icon: FolderOpen,
  },
] as const

export function FlowLibraryNewMenu({
  onBlank,
  onTemplate,
  trigger,
}: {
  onBlank: () => void
  onTemplate: (kind: FlowTemplateKind) => void
  trigger?: ReactNode
}) {
  const { t } = useTranslation()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger ?? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-muted-foreground h-7 gap-1 px-2 text-[11px]"
            aria-label={t('flows.newFlow')}
            aria-haspopup="menu"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t('flows.newFlow')}
            <ChevronDown className="h-3 w-3 opacity-70" aria-hidden />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 p-1">
        <DropdownMenuItem className="items-start py-1.5" onSelect={() => onBlank()}>
          <FilePlus className="mt-0.5" aria-hidden />
          <span className="min-w-0">
            <span className="block text-xs leading-4 font-medium">{t('flows.blankFlow')}</span>
            <span className="text-muted-foreground mt-0.5 block text-[11px] leading-snug">
              {t('flows.blankFlowHint')}
            </span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-muted-foreground px-2 py-1 text-[10px] font-medium tracking-wide uppercase">
          {t('flows.templates')}
        </DropdownMenuLabel>
        {TEMPLATES.map((item) => {
          const Icon = item.icon
          return (
            <DropdownMenuItem
              key={item.kind}
              className="items-start py-1.5"
              onSelect={() => onTemplate(item.kind)}
            >
              <Icon className="mt-0.5" aria-hidden />
              <span className="min-w-0">
                <span className="block text-xs leading-4 font-medium">{t(item.labelKey)}</span>
                <span className="text-muted-foreground mt-0.5 block text-[11px] leading-snug">
                  {t(item.hintKey)}
                </span>
              </span>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
