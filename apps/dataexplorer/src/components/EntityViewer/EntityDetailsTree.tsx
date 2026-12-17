import {
  Button,
  ScrollArea,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '~/i18n'
import { isInternalAttribute } from '~/lib/entity-viewer/attributes'
import { MetadataPanel } from './MetadataPanel'
import { TreeNode } from './TreeNode'

export type EntityDetailsTreeProps = {
  entity: Record<string, unknown>
  /** Disable expand/collapse while a parent is refreshing details. */
  disabled?: boolean
  className?: string
}

/**
 * Color-coded key/value tree used by EntityViewer’s Tree tab and the Relations
 * details panel. Expand/collapse state is local to each mount.
 */
export function EntityDetailsTree({ entity, disabled = false, className }: EntityDetailsTreeProps) {
  const { t } = useTranslation()
  const [expandAll, setExpandAll] = useState<boolean | undefined>(undefined)

  const internalEntries = Object.entries(entity).filter(([key]) => isInternalAttribute(key))
  const userEntries = Object.entries(entity).filter(([key]) => !isInternalAttribute(key))

  return (
    <div className={className ?? 'flex h-full min-h-0 flex-col'}>
      <div className="bg-muted/20 flex items-center justify-end gap-1 border-b px-3 py-1.5">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-2 text-xs"
                onClick={() => setExpandAll(true)}
                disabled={disabled}
              >
                <ChevronsUpDown className="h-3.5 w-3.5" />
                {t('entity.expandAll')}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('entity.expandAllNodes')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-2 text-xs"
                onClick={() => setExpandAll(false)}
                disabled={disabled}
              >
                <ChevronsDownUp className="h-3.5 w-3.5" />
                {t('entity.collapseAll')}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('entity.collapseAllNodes')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4">
          <MetadataPanel entries={internalEntries} expandAll={expandAll} />
          {userEntries.map(([key, value]) => (
            <TreeNode key={key} keyName={key} value={value} expandAll={expandAll} />
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
