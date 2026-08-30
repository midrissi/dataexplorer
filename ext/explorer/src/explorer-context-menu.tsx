import {
  listEditorsForFile,
  listExplorerContextMenuCommands,
  translateExtensionMessage,
  useIdeTranslation,
  useWorkbenchStore,
} from '@4d/ide-host'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  useConfirm,
} from '@4d/ui'
import { useEffect, useMemo, useState } from 'react'
import {
  explorerTreeRoot,
  getExplorerCapabilities,
  resolveCreateParentPath,
} from './explorer-capabilities'
import { getExplorerClipboard, subscribeExplorerClipboard } from './explorer-clipboard'
import type { ExplorerCreateKind } from './explorer-create-row'
import type { ExplorerSelectionItem } from './explorer-selection'
import { getOsRevealLabelKey } from './os-reveal-label'

export type ExplorerContextTarget = {
  path: string
  name: string
  kind: 'file' | 'directory'
  x: number
  y: number
  exists?: boolean
  /** When right-clicking inside a multi-selection, act on these items. */
  selection?: ExplorerSelectionItem[]
}

function runCommand(id: string, ...args: unknown[]) {
  window.dispatchEvent(new CustomEvent('ide-command', { detail: { id, args } }))
}

const CREATE_LABEL: Record<
  ExplorerCreateKind,
  'explorer.newFile' | 'explorer.newFolder' | 'explorer.newMethod' | 'explorer.newClass'
> = {
  file: 'explorer.newFile',
  directory: 'explorer.newFolder',
  method: 'explorer.newMethod',
  class: 'explorer.newClass',
}

export function ExplorerContextMenu({
  target,
  onClose,
  onRename,
  onCreate,
}: {
  target: ExplorerContextTarget | null
  onClose: () => void
  onRename: (path: string) => void
  onCreate: (kind: ExplorerCreateKind, parentPath: string) => void
}) {
  const { t } = useIdeTranslation()
  const { confirm, ConfirmDialog } = useConfirm()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const editorsMap = useWorkbenchStore((s) => s.editors)
  const project = useWorkbenchStore((s) => s.project)
  const [clipboardVersion, setClipboardVersion] = useState(0)

  useEffect(() => subscribeExplorerClipboard(() => setClipboardVersion((v) => v + 1)), [])

  const hasClipboard = useMemo(() => {
    void clipboardVersion
    return (getExplorerClipboard()?.paths.length ?? 0) > 0
  }, [clipboardVersion])

  const actionItems = useMemo((): ExplorerSelectionItem[] => {
    if (!target) return []
    const multi = target.selection
    if (multi && multi.length > 1 && multi.some((item) => item.path === target.path)) {
      return multi
    }
    return [{ path: target.path, kind: target.kind }]
  }, [target])

  const multi = actionItems.length > 1

  const caps = useMemo(() => {
    if (!target || !project) return null
    return getExplorerCapabilities({
      path: target.path,
      kind: target.kind,
      projectDir: project.projectDir,
      sourcesPath: project.sourcesPath,
      exists: target.exists,
    })
  }, [target, project])

  const multiCaps = useMemo(() => {
    if (!project || actionItems.length === 0) {
      return { canCut: false, canCopy: false, canDelete: false, canExclude: false }
    }
    let canCut = false
    let canCopy = false
    let canDelete = false
    let canExclude = false
    for (const item of actionItems) {
      const itemCaps = getExplorerCapabilities({
        path: item.path,
        kind: item.kind,
        projectDir: project.projectDir,
        sourcesPath: project.sourcesPath,
      })
      if (itemCaps.canCut) canCut = true
      if (itemCaps.canCopy) canCopy = true
      if (itemCaps.canDelete) canDelete = true
      if (itemCaps.canExclude) canExclude = true
    }
    return { canCut, canCopy, canDelete, canExclude }
  }, [actionItems, project])

  const editors = useMemo(() => {
    if (target?.kind !== 'file' || !caps?.canOpenWith) return []
    return listEditorsForFile({
      path: target.path,
      languageId: '',
      projectDir: project?.rootPath ?? project?.projectDir ?? null,
      manifests,
      registeredEditorIds: editorsMap.keys(),
      ignoreLanguage: true,
    })
  }, [target, caps?.canOpenWith, manifests, editorsMap, project?.rootPath, project?.projectDir])

  const extensionMenuItems = useMemo(() => {
    if (!target) return []
    return listExplorerContextMenuCommands(manifests, {
      path: target.path,
      kind: target.kind,
    })
  }, [target, manifests])

  // Keep ConfirmDialog mounted when the menu closes — otherwise Delete's confirm()
  // unmounts with `target` and the dialog never appears.
  if (!target || !project || !caps) {
    return <ConfirmDialog />
  }

  const isDir = target.kind === 'directory'
  const missing = target.exists === false
  const createParent = resolveCreateParentPath(target.path, target.kind, project.projectDir)
  const showOpenBlock =
    !multi && !missing && (caps.canOpen || (caps.canOpenWith && editors.length > 0))
  const showNew = !multi && caps.canCreate.length > 0
  const soleCreate = caps.canCreate.length === 1 ? caps.canCreate[0] : undefined
  const showEdit =
    multiCaps.canCut ||
    multiCaps.canCopy ||
    (!multi && caps.canPaste && hasClipboard) ||
    (!multi && caps.canPaste)
  const showMutate = (!multi && caps.canRename) || multiCaps.canDelete || multiCaps.canExclude
  const showExtensionMenus = !multi && extensionMenuItems.length > 0

  const requestDelete = () => {
    const deletable = actionItems.filter(
      (item) =>
        getExplorerCapabilities({
          path: item.path,
          kind: item.kind,
          projectDir: project.projectDir,
          sourcesPath: project.sourcesPath,
        }).canDelete
    )
    if (deletable.length === 0) return
    const pending = confirm({
      title: t('explorer.deleteConfirmTitle'),
      description:
        deletable.length === 1
          ? t('explorer.deleteConfirmDescription', {
              name:
                deletable[0]?.path === explorerTreeRoot(project)
                  ? project.name
                  : (deletable[0]?.path.split('/').pop() ?? deletable[0]?.path),
            })
          : t('explorer.deleteConfirmDescriptionMany', { count: String(deletable.length) }),
      confirmText: t('explorer.delete'),
      cancelText: t('explorer.cancel'),
      variant: 'destructive',
    })
    onClose()
    void pending.then((ok) => {
      if (!ok) return
      runCommand(
        '4d.explorer.delete',
        deletable.map((item) => item.path),
        true,
        deletable.map((item) => item.kind)
      )
    })
  }

  const cutSelection = () => {
    const cuttable = actionItems.filter(
      (item) =>
        getExplorerCapabilities({
          path: item.path,
          kind: item.kind,
          projectDir: project.projectDir,
          sourcesPath: project.sourcesPath,
        }).canCut
    )
    if (cuttable.length === 0) return
    runCommand(
      '4d.explorer.cut',
      cuttable.map((item) => item.path),
      cuttable.map((item) => item.kind)
    )
  }

  const copySelection = () => {
    runCommand(
      '4d.explorer.copy',
      actionItems.map((item) => item.path)
    )
  }

  const excludeSelection = () => {
    const excludable = actionItems.filter(
      (item) =>
        getExplorerCapabilities({
          path: item.path,
          kind: item.kind,
          projectDir: project.projectDir,
          sourcesPath: project.sourcesPath,
        }).canExclude
    )
    if (excludable.length === 0) return
    runCommand(
      '4d.explorer.exclude',
      excludable.map((item) => item.path),
      excludable.map((item) => item.kind)
    )
  }

  return (
    <>
      <ConfirmDialog />
      <DropdownMenu
        open
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      >
        <DropdownMenuContent
          className="min-w-44"
          style={{ position: 'fixed', left: target.x, top: target.y }}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          {missing ? (
            <DropdownMenuItem
              onSelect={() => runCommand('4d.explorer.ensureEntry', target.path, target.kind)}
            >
              {t('explorer.createMissing')}
            </DropdownMenuItem>
          ) : null}

          {!multi && !missing && caps.canOpen && !isDir ? (
            <DropdownMenuItem onSelect={() => runCommand('4d.explorer.openFile', target.path)}>
              {t('explorer.open')}
            </DropdownMenuItem>
          ) : null}

          {!multi && caps.canOpenWith && !isDir && editors.length > 0 ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>{t('explorer.openWith')}</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-64 overflow-y-auto">
                {editors.map((editor) => (
                  <DropdownMenuItem
                    key={editor.editorId}
                    onSelect={() =>
                      runCommand('4d.explorer.openWith', target.path, editor.editorId)
                    }
                  >
                    {(() => {
                      const owner = manifests.find((manifest) =>
                        (manifest.contributes.editors ?? []).some(
                          (entry) => entry.id === editor.editorId
                        )
                      )
                      return owner
                        ? translateExtensionMessage(owner.id, editor.label)
                        : editor.label
                    })()}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : null}

          {showExtensionMenus ? (
            <>
              {showOpenBlock ? <DropdownMenuSeparator /> : null}
              {extensionMenuItems.map((item) => {
                const title = translateExtensionMessage(item.extensionId, item.title)
                return (
                  <DropdownMenuItem
                    key={item.commandId}
                    onSelect={() => runCommand(item.commandId, target.path, target.kind)}
                  >
                    {title}
                  </DropdownMenuItem>
                )
              })}
            </>
          ) : null}

          {(showOpenBlock || showExtensionMenus) && (showNew || showEdit || showMutate) ? (
            <DropdownMenuSeparator />
          ) : null}

          {soleCreate ? (
            <DropdownMenuItem
              onSelect={() => {
                onClose()
                onCreate(soleCreate, createParent)
              }}
            >
              {t(CREATE_LABEL[soleCreate])}
            </DropdownMenuItem>
          ) : showNew ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>{t('explorer.new')}</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {caps.canCreate.map((kind) => (
                  <DropdownMenuItem
                    key={kind}
                    onSelect={() => {
                      onClose()
                      onCreate(kind, createParent)
                    }}
                  >
                    {t(CREATE_LABEL[kind])}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : null}

          {showNew && showEdit ? <DropdownMenuSeparator /> : null}

          {multiCaps.canCut ? (
            <DropdownMenuItem onSelect={cutSelection}>{t('explorer.cut')}</DropdownMenuItem>
          ) : null}
          {multiCaps.canCopy ? (
            <DropdownMenuItem onSelect={copySelection}>{t('explorer.copy')}</DropdownMenuItem>
          ) : null}
          {!multi && caps.canPaste ? (
            <DropdownMenuItem
              disabled={!hasClipboard}
              onSelect={() => runCommand('4d.explorer.paste', target.path, target.kind)}
            >
              {t('explorer.paste')}
            </DropdownMenuItem>
          ) : null}

          {showEdit && showMutate ? <DropdownMenuSeparator /> : null}

          {!multi && caps.canRename ? (
            <DropdownMenuItem
              onSelect={() => {
                onClose()
                onRename(target.path)
              }}
            >
              {t('explorer.rename')}
            </DropdownMenuItem>
          ) : null}
          {multiCaps.canDelete ? (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={requestDelete}
            >
              {t('explorer.delete')}
            </DropdownMenuItem>
          ) : null}
          {multiCaps.canExclude ? (
            <DropdownMenuItem onSelect={excludeSelection}>{t('explorer.exclude')}</DropdownMenuItem>
          ) : null}

          {(showOpenBlock || showExtensionMenus || showNew || showEdit || showMutate) &&
          !multi &&
          caps.canReveal ? (
            <DropdownMenuSeparator />
          ) : null}
          {!multi && caps.canReveal ? (
            <DropdownMenuItem onSelect={() => runCommand('4d.explorer.revealInOs', target.path)}>
              {t(getOsRevealLabelKey())}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
