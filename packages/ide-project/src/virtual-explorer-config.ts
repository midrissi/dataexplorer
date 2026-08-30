/**
 * Single source of truth for the virtual 4D project explorer:
 * top-level folders/files, disk path mapping, database methods, and create defaults.
 *
 * Path templates use `{root}` (database package) and `{sources}` (`Project/Sources`).
 */

export type VirtualPathRoot = 'package' | 'sources'

export type VirtualFixedChildren = 'databaseMethods'

export interface VirtualFolderEntry {
  kind: 'directory'
  /** On-disk folder name (also used as tree `name` fallback). */
  name: string
  /** Relative to `{root}` or `{sources}`. */
  path: string
  /** Where `path` is rooted. */
  base: VirtualPathRoot
  /** i18n key for the displayed label. */
  labelKey?: string
  /**
   * When set, children are not listed from disk — a fixed catalog is used instead
   * (see `DATABASE_METHODS`). Missing files stay listed with `exists: false`.
   */
  fixedChildren?: VirtualFixedChildren
}

export interface VirtualFileEntry {
  kind: 'file'
  name: string
  path: string
  base: VirtualPathRoot
  labelKey?: string
  /**
   * Key into `VIRTUAL_FILE_DEFAULTS` for create-on-click content.
   * Defaults to lowercased `name` when omitted.
   */
  defaultKey?: string
}

export type VirtualExplorerEntry = VirtualFolderEntry | VirtualFileEntry

export interface DatabaseMethodSpec {
  /** Stable id used in i18n keys (`explorer.dbMethod.<id>`). */
  id: string
  /** On-disk file name under DatabaseMethods/. */
  fileName: string
}

/** Curated top-level explorer rows (order = display order). */
export const VIRTUAL_EXPLORER_ENTRIES: readonly VirtualExplorerEntry[] = [
  {
    kind: 'directory',
    name: 'DatabaseMethods',
    path: 'DatabaseMethods',
    base: 'sources',
    labelKey: 'explorer.folder.databaseMethods',
    fixedChildren: 'databaseMethods',
  },
  {
    kind: 'directory',
    name: 'Methods',
    path: 'Methods',
    base: 'sources',
    labelKey: 'explorer.folder.methods',
  },
  {
    kind: 'directory',
    name: 'Classes',
    path: 'Classes',
    base: 'sources',
    labelKey: 'explorer.folder.classes',
  },
  {
    kind: 'directory',
    name: 'Forms',
    path: 'Forms',
    base: 'sources',
    labelKey: 'explorer.folder.forms',
  },
  {
    kind: 'directory',
    name: 'Resources',
    path: 'Resources',
    base: 'package',
    labelKey: 'explorer.folder.resources',
  },
  {
    kind: 'directory',
    name: 'WebFolder',
    path: 'WebFolder',
    base: 'package',
    labelKey: 'explorer.folder.webFolder',
  },
  { kind: 'file', name: 'catalog.4DCatalog', path: 'catalog.4DCatalog', base: 'sources' },
  { kind: 'file', name: 'dependencies.json', path: 'dependencies.json', base: 'sources' },
  { kind: 'file', name: 'settings.4DSettings', path: 'settings.4DSettings', base: 'sources' },
  { kind: 'file', name: 'folders.json', path: 'folders.json', base: 'sources' },
  { kind: 'file', name: 'roles.json', path: 'roles.json', base: 'sources' },
  { kind: 'file', name: 'HTTPHandlers.json', path: 'HTTPHandlers.json', base: 'sources' },
]

/**
 * Database method hooks (classic 4D Explorer order).
 * Files: `{sources}/DatabaseMethods/<fileName>`.
 */
export const DATABASE_METHODS: readonly DatabaseMethodSpec[] = [
  { id: 'onStartup', fileName: 'onStartup.4dm' },
  { id: 'onExit', fileName: 'onExit.4dm' },
  { id: 'onDrop', fileName: 'onDrop.4dm' },
  { id: 'onSystemEvent', fileName: 'onSystemEvent.4dm' },
  { id: 'onWebConnection', fileName: 'onWebConnection.4dm' },
  { id: 'onWebAuthentication', fileName: 'onWebAuthentication.4dm' },
  { id: 'onWebSessionSuspend', fileName: 'onWebSessionSuspend.4dm' },
  { id: 'onBackupStartup', fileName: 'onBackupStartup.4dm' },
  { id: 'onBackupShutdown', fileName: 'onBackupShutdown.4dm' },
  { id: 'onServerStartup', fileName: 'onServerStartup.4dm' },
  { id: 'onServerShutdown', fileName: 'onServerShutdown.4dm' },
  { id: 'onServerOpenConnection', fileName: 'onServerOpenConnection.4dm' },
  { id: 'onServerCloseConnection', fileName: 'onServerCloseConnection.4dm' },
  { id: 'onSqlAuthentication', fileName: 'onSqlAuthentication.4dm' },
  { id: 'onRESTAuthentication', fileName: 'onRESTAuthentication.4dm' },
  { id: 'onHostDatabaseEvent', fileName: 'onHostDatabaseEvent.4dm' },
  { id: 'onMobileAppAuthentication', fileName: 'onMobileAppAuthentication.4dm' },
  { id: 'onMobileAppAction', fileName: 'onMobileAppAction.4dm' },
]

/**
 * Sources subfolders that are part of the 4D layout.
 * - Always claimed by virtual entries (or omitted from extras): see `hideFromExtras`
 * - `promoteIfPresent`: show at top level only when the folder exists on disk
 */
export const SOURCES_LAYOUT_FOLDERS: Readonly<
  Record<string, { hideFromExtras?: boolean; promoteIfPresent?: boolean }>
> = {
  Methods: { hideFromExtras: true },
  Classes: { hideFromExtras: true },
  DatabaseMethods: { hideFromExtras: true },
  Forms: { hideFromExtras: true },
  TableForms: { promoteIfPresent: true },
  Triggers: { promoteIfPresent: true },
  DerivedData: { hideFromExtras: true },
  Trash: { hideFromExtras: true },
}

/** Package-root names already covered by virtual entries (never listed as extras). */
export const PACKAGE_CLAIMED_NAMES = new Set(
  VIRTUAL_EXPLORER_ENTRIES.filter((entry) => entry.base === 'package').map((entry) => entry.name)
)

/**
 * Package-relative folders shown only when present on disk (not as ghosts).
 * Feature-owned folders (e.g. Notes via Daylane) should use `explorerFolders` instead.
 */
export const PACKAGE_PROMOTE_IF_PRESENT: readonly VirtualFolderEntry[] = [
  {
    kind: 'directory',
    name: 'Notes',
    /** Boards live under Project/Notes (package root hides the Project wrapper). */
    path: 'Project/Notes',
    base: 'package',
    labelKey: 'explorer.folder.notes',
  },
]

/** Always hide the `Project/` wrapper from the virtual top level. */
export const PACKAGE_HIDDEN_NAMES = new Set(['Project', ...PACKAGE_CLAIMED_NAMES])

export type VirtualDefaultContent =
  | string
  | ((ctx: { projectName: string; fileName: string }) => string)

/** Default file bodies when creating a missing virtual entry (keyed by lowercased basename). */
export const VIRTUAL_FILE_DEFAULTS: Readonly<Record<string, VirtualDefaultContent>> = {
  'dependencies.json': `${JSON.stringify({ dependencies: {} }, null, 2)}\n`,
  'folders.json': `${JSON.stringify({ trash: {} }, null, 2)}\n`,
  'roles.json': `${JSON.stringify({ privileges: [], roles: [] }, null, 2)}\n`,
  'httphandlers.json': '[]\n',
  'settings.4dsettings': `<?xml version="1.0" encoding="UTF-8"?><preferences stamp="1">
\t<com.4d>
\t\t<web>
\t\t\t<standalone_server>
\t\t\t\t<configuration allow_ssl="false" publish_at_startup="false"/>
\t\t\t\t<options>
\t\t\t\t\t<cors enabled="false"/>
\t\t\t\t</options>
\t\t\t\t<rest launch_at_startup="false"/>
\t\t\t</standalone_server>
\t\t</web>
\t</com.4d>
</preferences>
`,
  'catalog.4dcatalog': ({ projectName }) => {
    const uuid = crypto.randomUUID().replace(/-/g, '').toUpperCase()
    const safeName = projectName.replace(/[<>&'"]/g, '') || 'Untitled'
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE base SYSTEM "http://www.4d.com/dtd/2007/base.dtd" >
<base name="${safeName}" uuid="${uuid}" collation_locale="en">
\t<schema name="DEFAULT_SCHEMA"/>
</base>
`
  },
}

export function databaseMethodLabelKey(id: string): string {
  return `explorer.dbMethod.${id}`
}

export function resolveVirtualAbsolutePath(
  entry: Pick<VirtualExplorerEntry, 'base' | 'path'>,
  roots: { packageRoot: string; sourcesPath: string }
): string {
  const base = entry.base === 'package' ? roots.packageRoot : roots.sourcesPath
  return `${base.replace(/\\/g, '/').replace(/\/+$/, '')}/${entry.path}`.replace(/\\/g, '/')
}

export function defaultContentForPath(absolutePath: string, projectName: string): string {
  const fileName = absolutePath.replace(/\\/g, '/').split('/').pop() ?? ''
  const lower = fileName.toLowerCase()
  if (lower.endsWith('.4dm')) {
    const stem = fileName.replace(/\.4dm$/i, '')
    return `// ${stem}\n\n`
  }
  const template = VIRTUAL_FILE_DEFAULTS[lower]
  if (typeof template === 'function') return template({ projectName, fileName })
  if (typeof template === 'string') return template
  return ''
}
