import { useIdeTranslation } from '@4d/ide-host'
import { Button, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import {
  ChevronsDownUp,
  FilePlus,
  FolderPlus,
  FunctionSquare,
  RefreshCw,
  SquareCode,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { ExplorerCreateKind } from './explorer-create-row'

function runCommand(id: string, ...args: unknown[]) {
  window.dispatchEvent(new CustomEvent('ide-command', { detail: { id, args } }))
}

export function ExplorerToolbar({
  disabled,
  allowedCreate,
  onNewFile,
  onNewFolder,
  onNewMethod,
  onNewClass,
}: {
  disabled?: boolean
  /** Create kinds allowed for the current selection (empty hides all create buttons). */
  allowedCreate: readonly ExplorerCreateKind[]
  onNewFile: () => void
  onNewFolder: () => void
  onNewMethod: () => void
  onNewClass: () => void
}) {
  const { t } = useIdeTranslation()
  const allow = (kind: ExplorerCreateKind) => allowedCreate.includes(kind)

  return (
    <TooltipProvider delayDuration={400}>
      <div className="border-border flex items-center gap-0.5 border-b px-1 py-0.5">
        {allow('file') ? (
          <ToolbarButton label={t('explorer.newFile')} disabled={disabled} onClick={onNewFile}>
            <FilePlus className="size-3.5" aria-hidden />
          </ToolbarButton>
        ) : null}
        {allow('directory') ? (
          <ToolbarButton label={t('explorer.newFolder')} disabled={disabled} onClick={onNewFolder}>
            <FolderPlus className="size-3.5" aria-hidden />
          </ToolbarButton>
        ) : null}
        {allow('method') ? (
          <ToolbarButton label={t('explorer.newMethod')} disabled={disabled} onClick={onNewMethod}>
            <FunctionSquare className="size-3.5" aria-hidden />
          </ToolbarButton>
        ) : null}
        {allow('class') ? (
          <ToolbarButton label={t('explorer.newClass')} disabled={disabled} onClick={onNewClass}>
            <SquareCode className="size-3.5" aria-hidden />
          </ToolbarButton>
        ) : null}
        {allowedCreate.length > 0 ? (
          <span className="bg-border mx-0.5 h-3 w-px" aria-hidden />
        ) : null}
        <ToolbarButton
          label={t('explorer.collapseAll')}
          disabled={disabled}
          onClick={() => runCommand('4d.explorer.collapseAll')}
        >
          <ChevronsDownUp className="size-3.5" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label={t('explorer.refresh')}
          disabled={disabled}
          onClick={() => runCommand('4d.explorer.refresh')}
        >
          <RefreshCw className="size-3.5" aria-hidden />
        </ToolbarButton>
      </div>
    </TooltipProvider>
  )
}

function ToolbarButton({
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
          size="iconXs"
          className="text-muted-foreground"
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
