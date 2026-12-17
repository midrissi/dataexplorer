import { Button, cn, Popover, PopoverContent, PopoverTrigger } from '@4d/ui'
import { FolderTree, RefreshCw } from 'lucide-react'
import { type MouseEvent, useState } from 'react'
import { revealTrustedFile } from '~/components/TrustedFolders/revealTrustedFile'
import { useTranslation } from '~/i18n'
import {
  absolutePathForFileRef,
  fileRefDisplayPath,
  findTrustedFolder,
  hasTrustedFolderFs,
} from '~/lib/trusted-folders'
import { useFlowsStore } from '~/store/flows'
import { useTrustedFoldersStore } from '~/store/trusted-folders'
import { FlowFileSyncDot, flowFileSyncKind } from './FlowFileSyncDot'

export function FlowFileSourcePopover({
  flowId,
  className,
  size = 'sm',
}: {
  flowId: string
  className?: string
  size?: 'sm' | 'md'
}) {
  const { t } = useTranslation()
  const [revealError, setRevealError] = useState<string | null>(null)
  const source = useFlowsStore((s) => s.fileSources[flowId])
  const status = useFlowsStore((s) => s.fileStatus[flowId])
  const reloadFlowFromFile = useFlowsStore((s) => s.reloadFlowFromFile)
  const revision = useTrustedFoldersStore((s) => s.revision)
  void revision
  const folders = useTrustedFoldersStore.getState().getFolders()

  if (!source) return null

  const native = hasTrustedFolderFs()
  const folderFound = Boolean(findTrustedFolder(folders, source.alias))
  const kind = flowFileSyncKind(status, { native, folderFound })
  const display = fileRefDisplayPath(source.alias, source.relativePath)
  let absolute = ''
  try {
    absolute = absolutePathForFileRef(folders, source.alias, source.relativePath)
  } catch {
    absolute = ''
  }

  const statusLabel =
    kind === 'ok'
      ? t('flows.fileSyncOk')
      : kind === 'loading'
        ? t('flows.fileSyncLoading')
        : kind === 'error'
          ? t('flows.fileSyncError')
          : t('flows.fileSyncOffline')

  const stopMouse = (event: MouseEvent) => {
    event.stopPropagation()
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn('h-6 w-6 shrink-0', size === 'md' && 'h-7 w-7', className)}
          aria-label={`${t('flows.fileBacked')}: ${statusLabel}`}
          title={`${statusLabel} · ${display}`}
          onClick={stopMouse}
          onPointerDown={stopMouse}
        >
          <FlowFileSyncDot kind={kind} size={size} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-2 p-2" onClick={stopMouse}>
        <p className="text-foreground flex items-center gap-1.5 text-[11px] leading-4 font-medium">
          <FlowFileSyncDot kind={kind} size="sm" />
          {statusLabel}
        </p>
        <p className="text-muted-foreground font-mono text-[10px] leading-4 break-all">{display}</p>
        {absolute ? (
          <p className="text-muted-foreground/80 font-mono text-[10px] leading-4 break-all">
            {absolute}
          </p>
        ) : null}
        {revealError ? (
          <p className="text-destructive text-[11px] leading-snug" role="alert">
            {revealError}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-6 gap-1 px-2 text-[11px]"
            disabled={!native || !folderFound}
            onClick={() => {
              try {
                revealTrustedFile(source.alias, source.relativePath)
                setRevealError(null)
              } catch (err) {
                setRevealError(err instanceof Error ? err.message : String(err))
              }
            }}
          >
            <FolderTree className="h-3 w-3" aria-hidden />
            {t('flows.openInFiles')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-6 gap-1 px-2 text-[11px]"
            disabled={!native || kind === 'loading'}
            onClick={() => {
              void reloadFlowFromFile(flowId)
            }}
          >
            <RefreshCw className="h-3 w-3" aria-hidden />
            {t('flows.reloadFromFile')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
