import { Button, useConfirm, useToast } from '@4d/ui'
import { FolderPlus, FolderTree } from 'lucide-react'
import { useState } from 'react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { ResizableHandle } from '~/components/ResizablePanel'
import { TrustedFolderAddDialog } from '~/components/TrustedFolders/TrustedFolderAddDialog'
import { TrustedFolderExplorer } from '~/components/TrustedFolders/TrustedFolderExplorer'
import { TrustedFolderSidebar } from '~/components/TrustedFolders/TrustedFolderSidebar'
import { useTranslation } from '~/i18n'
import {
  getTrustedFolderFsAPI,
  hasTrustedFolderFs,
  TrustedFolderError,
} from '~/lib/trusted-folders'
import { clampSidebarWidth } from '~/lib/trusted-folders/ui-state'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

export function TrustedFoldersPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const { confirm, ConfirmDialog } = useConfirm()
  const revision = useTrustedFoldersStore((s) => s.revision)
  const getFolders = useTrustedFoldersStore((s) => s.getFolders)
  const addFolder = useTrustedFoldersStore((s) => s.addFolder)
  const updateFolder = useTrustedFoldersStore((s) => s.updateFolder)
  const removeFolder = useTrustedFoldersStore((s) => s.removeFolder)
  const getUi = useTrustedFoldersStore((s) => s.getUi)
  const setSelectedFolderId = useTrustedFoldersStore((s) => s.setSelectedFolderId)
  const persistSidebarWidth = useTrustedFoldersStore((s) => s.setSidebarWidth)
  void revision

  const folders = getFolders()
  const ui = getUi()
  const selectedId = ui.selectedFolderId
  const selected = folders.find((folder) => folder.id === selectedId) ?? folders[0] ?? null
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  const [sidebarWidth, setSidebarWidth] = useState(ui.sidebarWidth)

  const native = hasTrustedFolderFs()

  const handleRemove = async (id: string) => {
    const folder = folders.find((item) => item.id === id)
    if (!folder) return
    const ok = await confirm({
      title: t('trustedFolders.removeConfirmTitle'),
      description: (
        <span>{t('trustedFolders.removeConfirmDescription', { alias: folder.alias })}</span>
      ),
      confirmText: t('trustedFolders.remove'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    })
    if (ok) removeFolder(id)
  }

  const pickFolder = async () => {
    const fs = getTrustedFolderFsAPI()
    if (!fs) return
    try {
      const path = await fs.pickDirectory()
      if (!path) return
      setPendingPath(path)
    } catch (err) {
      const code = err instanceof TrustedFolderError ? err.code : null
      toast({
        title:
          code === 'outside-scope'
            ? t('trustedFolders.errorOutsideScope')
            : t('trustedFolders.errorPick'),
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden p-3 md:p-4">
      <ConfirmDialog />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <FolderTree className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <p className="font-medium text-xs">{t('trustedFolders.title')}</p>
            {folders.length > 0 ? (
              <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                {folders.length}
              </span>
            ) : null}
          </div>
          {native ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[11px]"
              onClick={() => void pickFolder()}
            >
              <FolderPlus className="mr-1 h-3.5 w-3.5" aria-hidden />
              {t('trustedFolders.add')}
            </Button>
          ) : null}
        </div>

        {!native ? (
          <EmptyPanel
            icon={FolderTree}
            title={t('trustedFolders.webTitle')}
            description={t('trustedFolders.webDescription')}
            size="lg"
            className="h-full min-h-0"
          />
        ) : folders.length === 0 ? (
          <EmptyPanel
            icon={FolderTree}
            title={t('trustedFolders.emptyTitle')}
            description={t('trustedFolders.emptyDescription')}
            size="lg"
            className="h-full min-h-0"
            action={
              <EmptyPanelAction icon={FolderPlus} onClick={() => void pickFolder()}>
                {t('trustedFolders.add')}
              </EmptyPanelAction>
            }
          />
        ) : (
          <div
            className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row"
            style={{ ['--tf-sidebar' as string]: `${sidebarWidth}px` }}
          >
            <div className="h-44 min-h-0 w-full shrink-0 overflow-hidden border-border/60 border-b md:h-auto md:w-(--tf-sidebar) md:border-r md:border-b-0">
              <TrustedFolderSidebar
                folders={folders}
                selectedId={selected?.id ?? null}
                onSelect={setSelectedFolderId}
                onRemove={(id) => void handleRemove(id)}
                onToggleRecursive={(id, recursive) => updateFolder(id, { recursive })}
              />
            </div>
            <ResizableHandle
              className="hidden md:flex"
              onResize={(delta) => {
                const next = clampSidebarWidth(sidebarWidth + delta)
                setSidebarWidth(next)
                persistSidebarWidth(next)
              }}
              onDoubleClick={() => {
                setSidebarWidth(256)
                persistSidebarWidth(256)
              }}
            />
            {selected ? <TrustedFolderExplorer folder={selected} /> : null}
          </div>
        )}
      </div>

      <TrustedFolderAddDialog
        open={pendingPath != null}
        path={pendingPath ?? ''}
        onOpenChange={(open) => {
          if (!open) setPendingPath(null)
        }}
        onConfirm={(alias) => {
          if (!pendingPath) return
          addFolder({ path: pendingPath, alias })
          setPendingPath(null)
        }}
      />
    </div>
  )
}
