import { createUri, type ExtensionContext, toDisposable } from '@4d/ide-extension-api'
import {
  ConfigurationForm,
  configurationStore,
  translateExtensionMessage,
  useWorkbenchStore,
} from '@4d/ide-host'
import {
  createNote,
  type NoteColor,
  notesSummary,
  parseNotesDocument,
  resolveLists,
  serializeNotesDocument,
} from './notes-document'
import { NotesEditorPane } from './notes-editor-pane'
import { NotesSidebarView } from './notes-sidebar-view'
import { registerDaylaneFileValidation } from './register-file-validation'

export { contributes } from './manifest'

const EXT_ID = 'user.daylane'
const STATUS_ID = 'user.daylane'

export async function activate(ctx: ExtensionContext): Promise<void> {
  await ensureJsonFileAssociation()
  registerDaylaneFileValidation(ctx)

  ctx.settings.registerSection(EXT_ID, ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="Daylane" />
  ))

  ctx.window.registerEditorProvider(EXT_ID, NotesEditorPane)
  ctx.window.registerViewProvider('sidebar', EXT_ID, NotesSidebarView)

  const refreshStatus = () => {
    const doc = ctx.documents.getActiveDocument()
    if (!doc?.uri.path.toLowerCase().endsWith('.4dnotes')) {
      ctx.window.setStatusBarItem(STATUS_ID, '')
      return
    }
    const parsed = parseNotesDocument(doc.content)
    if (!parsed.ok) {
      ctx.window.setStatusBarItem(STATUS_ID, 'Daylane: invalid', {
        severity: 'warning',
        tooltip: parsed.error,
      })
      return
    }
    const summary = notesSummary(parsed.document.notes, parsed.document.lists)
    ctx.window.setStatusBarItem(STATUS_ID, `Daylane ${summary.done}/${summary.total}`, {
      tooltip: translateExtensionMessage(EXT_ID, 'status.tooltip', {
        today: String(summary.today),
        doing: String(summary.doing),
        done: String(summary.done),
      }),
    })
  }

  refreshStatus()
  ctx.subscriptions.push(ctx.documents.onDidChange(() => refreshStatus()))

  const onTabFocus = () => refreshStatus()
  window.addEventListener('focus', onTabFocus)
  ctx.subscriptions.push(toDisposable(() => window.removeEventListener('focus', onTabFocus)))

  const unsubActive = useWorkbenchStore.subscribe((state, prev) => {
    if (state.activeGroupId !== prev.activeGroupId || state.activeTabUri !== prev.activeTabUri) {
      refreshStatus()
    }
  })
  ctx.subscriptions.push(toDisposable(unsubActive))

  ctx.commands.registerCommand(`${EXT_ID}.focusSidebar`, () => {
    useWorkbenchStore.getState().setActiveSidebarView(EXT_ID)
  })

  ctx.commands.registerCommand(`${EXT_ID}.openFile`, async (path: unknown) => {
    if (typeof path !== 'string' || !path) return
    await ctx.window.openEditor(createUri(path), {
      editorId: EXT_ID,
      languageId: 'json',
    })
    refreshStatus()
  })

  ctx.commands.registerCommand(`${EXT_ID}.newFile`, async (folderPath?: unknown) => {
    const project = ctx.project.getInfo()
    if (!project) {
      ctx.window.showErrorMessage('Open a project before creating a Daylane board.')
      return
    }

    const parent =
      typeof folderPath === 'string' && folderPath ? folderPath : `${project.projectDir}/Notes`

    await ctx.fs.mkdir(parent, { recursive: true })

    let name = 'Daylane.4dnotes'
    let target = `${parent.replace(/\/+$/, '')}/${name}`
    let n = 1
    while (await ctx.fs.exists(target)) {
      name = `Daylane-${n++}.4dnotes`
      target = `${parent.replace(/\/+$/, '')}/${name}`
    }

    const color = defaultNoteColor()
    const seed = serializeNotesDocument({
      version: 1,
      lists: resolveLists(undefined),
      notes: [
        createNote({
          title: 'Plan the day',
          body: 'Pull 3 tasks into Today. Keep Doing to one focus item.',
          defaultColor: color,
          column: 'today',
        }),
        createNote({
          title: 'Inbox capture',
          body: 'Dump ideas here without prioritizing yet.',
          defaultColor: color,
          column: 'later',
        }),
        createNote({
          title: 'Ship one thing',
          body: 'Move here when you start — finish before picking another.',
          defaultColor: color,
          column: 'doing',
        }),
      ],
    })
    await ctx.fs.writeTextFile(target, seed)
    await ctx.project.refresh()
    await ctx.window.openEditor(createUri(target), {
      editorId: EXT_ID,
      languageId: 'json',
    })
    refreshStatus()
  })

  ctx.commands.registerCommand(`${EXT_ID}.addNote`, async () => {
    const doc = ctx.documents.getActiveDocument()
    if (!doc?.uri.path.toLowerCase().endsWith('.4dnotes')) {
      ctx.window.showErrorMessage('Open a Daylane board (.4dnotes) to add a task.')
      return
    }
    await appendNoteToPath(ctx, doc.uri.path, doc.content)
    refreshStatus()
  })

  ctx.commands.registerCommand(`${EXT_ID}.insertQuickNote`, async (path: unknown) => {
    if (typeof path !== 'string' || !path) return
    const content = (await ctx.fs.exists(path))
      ? await ctx.fs.readTextFile(path)
      : serializeNotesDocument({ version: 1, notes: [], lists: resolveLists(undefined) })
    await appendNoteToPath(ctx, path, content)
    await ctx.window.openEditor(createUri(path), {
      editorId: EXT_ID,
      languageId: 'json',
    })
    refreshStatus()
  })
}

async function ensureJsonFileAssociation(): Promise<void> {
  const key = '4d.preferences.fileAssociations'
  const lines = configurationStore.get<string[]>(key) ?? []
  const alreadyMapped = lines.some((line) => {
    const trimmed = line.trim().toLowerCase()
    if (!trimmed || trimmed.startsWith('#')) return false
    const separator = trimmed.indexOf('=')
    if (separator <= 0) return false
    return trimmed.slice(0, separator).trim() === '*.4dnotes'
  })
  if (alreadyMapped) return
  await configurationStore.update(key, [...lines, '*.4dnotes=json'])
}

async function appendNoteToPath(
  ctx: ExtensionContext,
  path: string,
  content: string
): Promise<void> {
  const parsed = parseNotesDocument(content)
  if (!parsed.ok) {
    ctx.window.showErrorMessage(parsed.error)
    return
  }
  const next = {
    version: 1 as const,
    lists: resolveLists(parsed.document),
    notes: [
      createNote({
        title: 'Quick task',
        body: '',
        defaultColor: defaultNoteColor(),
        column: 'today',
      }),
      ...parsed.document.notes,
    ],
  }
  const serialized = serializeNotesDocument(next)
  const uri = createUri(path)
  const open = ctx.documents.get(uri)
  if (open) {
    await ctx.documents.applyEdit(uri, serialized)
  } else {
    await ctx.fs.writeTextFile(path, serialized)
  }
}

function defaultNoteColor(): NoteColor | 'random' {
  const value = configurationStore.get<string>(`${EXT_ID}.defaultColor`)
  if (
    value === 'sky' ||
    value === 'emerald' ||
    value === 'rose' ||
    value === 'violet' ||
    value === 'amber' ||
    value === 'random'
  ) {
    return value
  }
  return 'random'
}

export function deactivate(): void {}
