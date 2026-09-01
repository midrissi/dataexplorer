import type { ConfigurationContribution, SettingsSectionContribution } from './configuration'
import type { LanguageServerContribution } from './lsp'

/** Locales supported by the 4D Code shell (carya_min LOV). */
export type ExtensionLocale = 'en' | 'fr' | 'nl' | 'de' | 'es' | 'it'

/** Per-locale message bags. Keys are resolved via `ctx.i18n.t`. */
export type ExtensionMessageCatalog = Partial<Record<ExtensionLocale, Record<string, string>>>

/** Hosts where an extension is allowed to activate. */
export type ExtensionEnvironment = 'browser' | 'desktop'

export interface ExtensionManifest {
  id: string
  /**
   * Name in the Extension Manager. May be a message key resolved via `messages`
   * (falls back to this string when the catalog has no entry).
   */
  displayName: string
  /**
   * Short summary shown in the Extension Manager. May be a message key.
   */
  description?: string
  /** Semver-ish version string (display only). */
  version?: string
  /** Publisher / author label. */
  publisher?: string
  /**
   * Host environments this extension supports. Must be declared explicitly.
   * Unsupported environments never activate the extension and cannot enable it.
   */
  environments: ExtensionEnvironment[]
  /**
   * Extension Manager icon — Lucide id in kebab-case (`folder-tree`) or PascalCase (`FolderTree`).
   * User packages may also use a data URL (`data:image/…`).
   */
  icon?: string
  /** Markdown README shown in the Extension Manager (builtins typically import `README.md?raw`). */
  readme?: string
  /**
   * Optional localized README bodies. The host picks `locale → en → readme`.
   * Packed folders may also ship `README.<locale>.md` in `files` (same precedence).
   */
  readmeLocales?: Partial<Record<ExtensionLocale, string>>
  /**
   * Bundled text assets keyed by package-relative path (e.g. `media/icon.svg`, `CHANGELOG.md`).
   * Used by packed `.4de` user packages; builtins prefer Vite imports.
   */
  files?: Record<string, string>
  /**
   * Base64-encoded binary assets (e.g. contributed executables).
   * Extracted to the install root on `.4de` install; not used for unpacked folders.
   */
  binaries?: Record<string, string>
  /**
   * Path within `files` to a CommonJS entry that exports `activate` / `deactivate`.
   * Peer deps (`react`, `@4d/ide-extension-api`, `@4d/ide-host`, `@4d/ui`, `lucide-react`) are provided by the host.
   */
  main?: string
  /**
   * Optional per-locale strings for this extension’s assets: display name,
   * view/command/settings titles, configuration descriptions, and in-extension UI.
   * Contribution fields may be keys into this catalog; missing keys keep the literal.
   */
  messages?: ExtensionMessageCatalog
  /**
   * Other extension ids that must activate before this one (VS Code–style).
   * Host-supported deps must be enabled. Effective host environments are the
   * intersection of this extension’s `environments` with those of its
   * dependencies (e.g. a browser+desktop extension that depends on a
   * desktop-only package is treated as desktop-only).
   */
  extensionDependencies?: string[]
  contributes: ExtensionContributes
}

export interface ExtensionContributes {
  editors?: EditorContribution[]
  views?: {
    sidebar?: ViewContribution[]
    panel?: ViewContribution[]
  }
  commands?: CommandContribution[]
  /**
   * Command-palette submodes (quick picks) owned by this extension.
   * Runtime items come from `window.registerPaletteMode`.
   */
  paletteModes?: PaletteModeContribution[]
  languages?: LanguageContribution[]
  languageServers?: LanguageServerContribution[]
  keybindings?: KeybindingContribution[]
  debug?: DebugContribution[]
  settings?: SettingsSectionContribution[]
  configuration?: ConfigurationContribution
  /** Project-relative glob patterns mapped to explorer icons. */
  fileIcons?: FileIconContribution[]
  /**
   * Virtual explorer folders shown at the project tree root (ghost when missing).
   * Only active when the extension is enabled.
   */
  explorerFolders?: ExplorerFolderContribution[]
  /**
   * Status bar slots this extension may publish.
   * Runtime text comes from `window.setStatusBarItem`; disabled extensions never activate so their items stay absent.
   */
  statusBar?: StatusBarItemContribution[]
  /**
   * Icon buttons in the workbench title bar (next to the ⋮ menu when `alignment` is `right`).
   * Click runs the declared command.
   */
  titleBar?: TitleBarItemContribution[]
  /** Context / title menus keyed by menu id (e.g. `explorer/context`). */
  menus?: MenusContribution
  /**
   * Integrated terminal profiles shown in the Terminal panel “+” menu.
   * Runtime control: `ctx.terminal` (create / sendText / show / dispose).
   */
  terminal?: TerminalContribution
  /**
   * Native helpers shipped with the extension (relative to the install root).
   * Host resolves them via `ctx.extensionPath` and may spawn them with `ctx.process`.
   */
  executables?: ExecutableContribution[]
  /**
   * SCM integrations (e.g. commit-message generators for the git panel).
   * Runtime: `ctx.scm.registerCommitMessageProvider`.
   */
  scm?: ScmContribution
  /**
   * AI instruction packs (skills, rules, prompts) for agents such as Cline.
   * Paths are relative to the extension install root. Builtins without an
   * install path should also call `ctx.ai.contributePack` from `activate`
   * (Vite `?raw` / `import.meta.glob`) so content is available on disk for the sidecar.
   */
  ai?: AiContribution
  /**
   * Declares how agents should validate generated files for this extension.
   * Runtime validation requires a matching `ctx.fileValidation.registerProvider`
   * call from `activate`.
   */
  validation?: FileValidationContribution[]
}

/**
 * Documents validation expectations for agent-generated files.
 * Pair with a runtime provider registered via {@link FileValidationService.registerProvider}.
 */
export interface FileValidationContribution {
  /** Stable id (referenced from AI rules / skills). */
  id: string
  /** Glob matched against project-relative paths. */
  pattern: string
  /** Primary validation strategy. */
  strategy: 'schema' | 'lsp' | 'custom'
  /** Pack-relative JSON Schema path when `strategy` is `schema`. */
  schema?: string
  /** Language id when `strategy` is `lsp` (e.g. `4d`). */
  languageId?: string
  /** Short hint for agent rules (or message key). */
  hint?: string
}

/** Declares AI packs shipped with this extension. */
export interface AiContribution {
  packs?: AiPackContribution[]
}

/**
 * One pack root under the extension install directory.
 * Expected layout: `{path}/instructions/`, `{path}/rules/`, `{path}/skills/`,
 * optional `{path}/examples/`, `{path}/schemas/`.
 */
export interface AiPackContribution {
  /** Stable id (e.g. `4d.core`, `user.daylane`). */
  id: string
  /** Package-relative directory (`ai` or `ai/roles`). */
  path: string
  /** Higher loads earlier when multiple packs merge. @default 0 */
  priority?: number
}

/** Declares a binary or script relative to the extension install root. */
export interface ExecutableContribution {
  /** Stable id (e.g. `user.cline.sidecar`). */
  id: string
  /** Package-relative path (`dist/sidecar` or `dist/sidecar.exe`). */
  path: string
  /** Display name (or message key) shown in the install review dialog. */
  title?: string
}

/** Declares SCM providers contributed by this extension. */
export interface ScmContribution {
  /** Commit-message generators shown in the git commit box when registered. */
  commitMessage?: ScmCommitMessageContribution[]
}

export interface ScmCommitMessageContribution {
  id: string
  /** Button / picker label (or message key). */
  title: string
  /** Higher wins when multiple providers are registered. @default 0 */
  priority?: number
}

/** Declares shell profiles for the integrated terminal. */
export interface TerminalContribution {
  profiles?: TerminalProfileContribution[]
}

export interface TerminalProfileContribution {
  /** Unique id (e.g. `4d.git.shell`). */
  id: string
  /** Label or message key. */
  title: string
  /** Lucide icon id. */
  icon?: string
  /** Executable path or basename; omit = host default shell. */
  shell?: string
  /** Extra argv (when omitted, host may add `-l` for known login shells). */
  args?: string[]
  /** Working directory relative to the open project. @default 'project' */
  cwd?: 'project' | 'sources'
}

/** Declares a title-bar icon that runs a command. */
export interface TitleBarItemContribution {
  id: string
  /** Tooltip / a11y label (or message key). */
  title: string
  /** Lucide icon id (`settings`, `blocks`). */
  icon?: string
  /** Command to run on click. */
  command: string
  /** @default 'right' */
  alignment?: 'left' | 'right'
  /** Higher shows farther toward the outer edge (next to ⋮ on the right). @default 0 */
  priority?: number
}

/**
 * Declares a command-palette submode (e.g. git branch picker).
 * `title` / `hint` / `placeholder` may be extension message keys (resolved via `messages`).
 */
export interface PaletteModeContribution {
  id: string
  /** Quick-action title (or message key). */
  title: string
  /** Optional subtitle under the quick action (or message key). */
  hint?: string
  /** Search input placeholder when the mode is open (or message key). */
  placeholder?: string
  /** Lucide icon id (`git-branch`). */
  icon?: string
}

/** Declares a status-bar slot (alignment / priority). Text is set at runtime. */
export interface StatusBarItemContribution {
  id: string
  /** @default 'left' */
  alignment?: 'left' | 'right'
  /** Higher shows farther toward the outer edge. @default 0 */
  priority?: number
}

export type {
  ConfigurationContribution,
  ConfigurationPropertyEditor,
  ConfigurationPropertySchema,
  SettingsSectionContribution,
} from './configuration'
export type { LanguageServerContribution } from './lsp'

export interface EditorContribution {
  id: string
  /** Editor picker label (or message key). */
  label: string
  languages?: string[]
  filenamePatterns?: string[]
  priority?: number
  /**
   * When true, the host records undo/redo for this editor (content + viewState).
   * Monaco text editors should leave this unset so they keep native undo.
   */
  documentHistory?: boolean
}

export interface ViewContribution {
  id: string
  /** Activity bar / panel tab title (or message key). */
  title: string
  icon?: string
}

export interface CommandContribution {
  id: string
  /** Palette / menu title (or message key). */
  title: string
  /** Palette category (or message key). */
  category?: string
}

/** Declares a command entry in a workbench menu. */
export interface MenuItemContribution {
  command: string
  /**
   * Optional when-clause. Supported tokens (combinable with `&&`, prefix `!` to negate):
   * - `explorerResourceIsFolder`
   * - `resourceExtname == .ext`
   */
  when?: string
  /** Menu group id (extensions usually use `navigation` or `1_notes`). */
  group?: string
  /** Lower sorts earlier within the group. @default 0 */
  order?: number
}

export interface MenusContribution {
  'explorer/context'?: MenuItemContribution[]
}

export interface LanguageContribution {
  id: string
  extensions: string[]
  aliases?: string[]
}

export interface KeybindingContribution {
  command: string
  key: string
  when?: string
}

export interface DebugContribution {
  type: string
  label: string
}

/** Maps project-relative paths to an explorer icon (Lucide icon id + optional color class). */
export interface FileIconContribution {
  /** Glob matched against the project-relative path (`Sources/Classes/Foo.4dm`). Supports `*` and `**`. */
  pattern: string
  /** Lucide icon name in kebab-case, e.g. `function-square`, `shield`, `braces`. */
  icon: string
  /** Tailwind color class applied to the icon, e.g. `text-sky-500`. */
  color?: string
  /** Higher priority wins when multiple patterns match. @default 0 */
  priority?: number
  /** Match files, directories, or both. @default 'file' */
  when?: 'file' | 'directory' | 'both'
}

/**
 * Declares a top-level virtual explorer folder (4D project tree).
 * Shown even when missing on disk (`exists: false` / ghost). Prefer this over
 * hard-coding feature folders in the host when an extension owns the feature.
 */
export interface ExplorerFolderContribution {
  /** Folder basename shown in the tree (also used for path claim checks). */
  name: string
  /**
   * Path relative to `base` (e.g. `Project/Notes` under the package root).
   */
  path: string
  /** Where `path` is rooted. @default 'package' */
  base?: 'package' | 'sources'
  /**
   * Host or extension i18n key for the displayed label
   * (e.g. `explorer.folder.notes`). Falls back to `name`.
   */
  labelKey?: string
  /**
   * Insert after this curated folder name (e.g. `WebFolder`).
   * When omitted, appended after the last curated directory.
   */
  after?: string
}
