import type { EditorPaneProps, ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { type ComponentType, useEffect, useSyncExternalStore } from 'react'
import { type CatalogCacheSnapshot, projectCatalogCache } from './catalog/cache'
import type { ProjectCatalog } from './catalog/project-catalog'
import { HttpHandlersEditorPane } from './http-handlers/editor-pane'
import { contributes, HTTP_HANDLERS_EDITOR_ID, ROLES_EDITOR_ID } from './manifest'
import { registerCoreAiPack } from './register-ai-pack'
import { registerCoreFileValidation } from './register-file-validation'
import { RolesEditorPane } from './roles/editor-pane'

export { contributes }

export type CatalogPaneProps = EditorPaneProps & {
  catalog: ProjectCatalog
  catalogSnapshot: CatalogCacheSnapshot
  reloadCatalog: () => void
}

function withCatalog(Pane: ComponentType<CatalogPaneProps>) {
  return function CatalogBoundEditor(props: EditorPaneProps) {
    const snapshot = useSyncExternalStore(
      projectCatalogCache.subscribe,
      projectCatalogCache.getSnapshot,
      projectCatalogCache.getSnapshot
    )

    useEffect(() => {
      void projectCatalogCache.ensureLoaded()
    }, [])

    return (
      <Pane
        {...props}
        catalog={snapshot.catalog}
        catalogSnapshot={snapshot}
        reloadCatalog={() => {
          void projectCatalogCache.reload()
        }}
      />
    )
  }
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  registerCoreAiPack(ctx)
  registerCoreFileValidation(ctx)
  projectCatalogCache.bind(ctx)
  void projectCatalogCache.ensureLoaded()

  ctx.workspace.onDidOpenProject(() => {
    void projectCatalogCache.reload()
  })
  ctx.workspace.onDidCloseProject(() => {
    projectCatalogCache.reset()
  })

  ctx.window.registerEditorProvider(ROLES_EDITOR_ID, withCatalog(RolesEditorPane))
  ctx.window.registerEditorProvider(HTTP_HANDLERS_EDITOR_ID, withCatalog(HttpHandlersEditorPane))

  ctx.commands.registerCommand('4d.core.openRoles', async () => {
    const info = ctx.project.getInfo()
    if (!info) return
    await ctx.window.openEditor(createUri(`${info.sourcesPath}/roles.json`), {
      editorId: ROLES_EDITOR_ID,
      languageId: 'json',
    })
  })

  ctx.commands.registerCommand('4d.core.openHttpHandlers', async () => {
    const info = ctx.project.getInfo()
    if (!info) return
    await ctx.window.openEditor(createUri(`${info.sourcesPath}/HTTPHandlers.json`), {
      editorId: HTTP_HANDLERS_EDITOR_ID,
      languageId: 'json',
    })
  })

  ctx.commands.registerCommand('4d.core.reloadCatalog', async () => {
    await projectCatalogCache.reload()
  })
}

export function deactivate(): void {}
