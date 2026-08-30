import { existsSync, readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { createPrompter } from './prompt'

export type ExtensionInitOptions = {
  /** Target directory (relative or absolute). */
  dir?: string
  /** Skip prompts; use defaults + explicit fields. */
  yes?: boolean
  id?: string
  displayName?: string
  description?: string
  publisher?: string
  packageName?: string
  icon?: string
  /** `both` | `desktop` | `browser` */
  environments?: 'both' | 'desktop' | 'browser'
  sidebar?: boolean
  editor?: boolean
  settings?: boolean
  /** Custom file extension without leading dots, e.g. `myext` → `.myext`. */
  fileExt?: string
  /** Pre-seeded prompt answers (tests). */
  answers?: Record<string, string>
}

export type ExtensionInitResult = {
  root: string
  id: string
  displayName: string
  packageName: string
  filesWritten: string[]
  monorepo: boolean
}

export type RequirementCheck = {
  ok: boolean
  label: string
  detail?: string
}

const MIN_BUN_MAJOR = 1

/** Validate extension id (`publisher.name` style). */
export function isValidExtensionId(id: string): boolean {
  return /^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/.test(id)
}

export function slugifyPackageSegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-')
}

export function defaultIdFromFolder(folderName: string): string {
  const slug = slugifyPackageSegment(folderName) || 'my-ext'
  return `user.${slug}`
}

export function defaultDisplayNameFromId(id: string): string {
  const leaf = id.split('.').pop() ?? id
  return leaf
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

/** Walk parents for a Bun/npm workspace that includes `ext/*`. */
export function detectMonorepoRoot(fromDir: string): string | null {
  let current = resolve(fromDir)
  for (let i = 0; i < 8; i++) {
    const pkgPath = join(current, 'package.json')
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
          workspaces?: string[] | { packages?: string[] }
        }
        const list = Array.isArray(pkg.workspaces)
          ? pkg.workspaces
          : (pkg.workspaces?.packages ?? [])
        if (list.some((w) => w === 'ext/*' || w.includes('ext/'))) {
          return current
        }
      } catch {
        /* continue */
      }
    }
    const parent = resolve(current, '..')
    if (parent === current) break
    current = parent
  }
  return null
}

export function checkInitRequirements(opts: {
  targetDir: string
  interactive: boolean
  forceYes: boolean
}): RequirementCheck[] {
  const checks: RequirementCheck[] = []

  const bunVersion = typeof Bun !== 'undefined' ? Bun.version : null
  if (!bunVersion) {
    checks.push({
      ok: false,
      label: 'Bun runtime',
      detail: '4dext must run under Bun (https://bun.sh)',
    })
  } else {
    const major = Number.parseInt(bunVersion.split('.')[0] ?? '0', 10)
    checks.push({
      ok: major >= MIN_BUN_MAJOR,
      label: `Bun ${bunVersion}`,
      detail: major >= MIN_BUN_MAJOR ? undefined : `Need Bun ≥ ${MIN_BUN_MAJOR}.x`,
    })
  }

  const parent = resolve(opts.targetDir, '..')
  checks.push({
    ok: existsSync(parent),
    label: 'Parent directory exists',
    detail: existsSync(parent) ? parent : `Missing parent: ${parent}`,
  })

  if (existsSync(opts.targetDir)) {
    checks.push({
      ok: false,
      label: 'Target directory free',
      detail: `Already exists: ${opts.targetDir}`,
    })
  } else {
    checks.push({ ok: true, label: 'Target directory free' })
  }

  if (!opts.forceYes && !opts.interactive) {
    checks.push({
      ok: false,
      label: 'Interactive terminal',
      detail: 'stdin is not a TTY — pass --yes (and flags) for non-interactive init',
    })
  } else {
    checks.push({
      ok: true,
      label: opts.forceYes ? 'Non-interactive (--yes)' : 'Interactive terminal',
    })
  }

  return checks
}

export type ScaffoldInput = {
  root: string
  id: string
  displayName: string
  description: string
  publisher: string
  packageName: string
  icon: string
  environments: Array<'browser' | 'desktop'>
  sidebar: boolean
  editor: boolean
  settings: boolean
  fileExt: string
  monorepo: boolean
}

function depSpec(monorepo: boolean, fallbackVersion: string): string {
  return monorepo ? 'workspace:*' : fallbackVersion
}

export function buildScaffoldFiles(input: ScaffoldInput): Record<string, string> {
  const {
    id,
    displayName,
    description,
    publisher,
    packageName,
    icon,
    environments,
    sidebar,
    editor,
    settings,
    fileExt,
    monorepo,
  } = input

  const ext = fileExt.replace(/^\.+/, '') || 'myext'
  const dotExt = `.${ext}`
  const glob = `**/*${dotExt}`

  const files: Record<string, string> = {}

  files['package.json'] = `${JSON.stringify(
    {
      name: packageName,
      private: true,
      version: '0.1.0',
      type: 'module',
      description,
      scripts: {
        lint: 'biome lint ./src',
        typecheck: 'tsc --noEmit',
        build: '4dext build .',
        pack: '4dext pack .',
      },
      dependencies: {
        '@4d/ide-extension-api': depSpec(monorepo, '*'),
        '@4d/ide-host': depSpec(monorepo, '*'),
        '@4d/ui': depSpec(monorepo, '*'),
        'lucide-react': '1.24.0',
        react: '19.2.7',
      },
      devDependencies: {
        '@4d/ide-extension-pack': depSpec(monorepo, '*'),
        '@types/react': '19.2.17',
        typescript: '7.0.2',
      },
      peerDependencies: {
        react: '19.2.7',
      },
    },
    null,
    2
  )}\n`

  files['tsconfig.json'] = `${JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        lib: ['ES2022', 'DOM', 'DOM.Iterable'],
        module: 'ESNext',
        moduleResolution: 'bundler',
        jsx: 'react-jsx',
        strict: true,
        skipLibCheck: true,
        noEmit: true,
      },
      include: ['src'],
      exclude: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    },
    null,
    2
  )}\n`

  files['src/vite-env.d.ts'] = `/// <reference types="vite/client" />

declare module '*.md?raw' {
  const content: string
  export default content
}
`

  files['README.md'] = `# ${displayName}

${description}

## Develop

\`\`\`bash
bunx 4dext build .
\`\`\`

Then in the IDE: **Extensions → Load unpacked folder…** → this directory.

## Pack

\`\`\`bash
bun run pack
\`\`\`

Install the \`.4de\` via **Extensions → Install from file…**, then reload.
`

  files['CHANGELOG.md'] = `# Changelog

## 0.1.0

- Initial scaffold from \`4dext init\`
`

  files['src/messages/en.ts'] = `export const en: Record<string, string> = {
  'meta.displayName': ${JSON.stringify(displayName)},
  'meta.description': ${JSON.stringify(description)},
  'commands.category': ${JSON.stringify(displayName)},
  'commands.hello': 'Say Hello',
${sidebar ? `  'sidebar.title': ${JSON.stringify(displayName)},\n` : ''}${
  editor
    ? `  'editors.label': ${JSON.stringify(displayName)},
  'commands.newFile': 'New ${displayName} File…',
`
    : ''
}${
  settings
    ? `  'settings.title': ${JSON.stringify(displayName)},
  'config.enabled': 'Enabled',
  'config.enabled.description': 'Enable ${displayName} features',
`
    : ''
}}
`

  files['src/messages/index.ts'] = `import { defineExtensionMessages } from '@4d/ide-extension-api'
import { en } from './en'

export const messages = defineExtensionMessages(en)
`

  const contribParts: string[] = []
  if (editor) {
    contribParts.push(`    languages: [
      {
        id: 'json',
        extensions: ['${dotExt}'],
        aliases: ['JSON'],
      },
    ],
    editors: [
      {
        id: ${JSON.stringify(id)},
        label: 'editors.label',
        filenamePatterns: ['${glob}'],
        priority: 20,
        documentHistory: true,
      },
    ],`)
  }
  if (sidebar) {
    contribParts.push(`    views: {
      sidebar: [{ id: ${JSON.stringify(id)}, title: 'sidebar.title', icon: ${JSON.stringify(icon)} }],
    },`)
  }
  contribParts.push(`    commands: [
      {
        id: ${JSON.stringify(`${id}.hello`)},
        title: 'commands.hello',
        category: 'commands.category',
      },${
        editor
          ? `
      {
        id: ${JSON.stringify(`${id}.newFile`)},
        title: 'commands.newFile',
        category: 'commands.category',
      },`
          : ''
      }
    ],`)
  if (settings) {
    contribParts.push(`    settings: [{ id: ${JSON.stringify(id)}, title: 'settings.title', order: 90 }],
    configuration: {
      title: 'settings.title',
      properties: {
        enabled: {
          type: 'boolean',
          default: true,
          description: 'config.enabled.description',
          order: 10,
        },
      },
    },`)
  }

  files['src/manifest.ts'] = `import type { ExtensionManifest } from '@4d/ide-extension-api'
import { messages } from './messages'

export const contributes: ExtensionManifest = {
  id: ${JSON.stringify(id)},
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: ${JSON.stringify(publisher)},
  environments: ${JSON.stringify(environments)},
  icon: ${JSON.stringify(icon)},
  messages,
  contributes: {
${contribParts.join('\n')}
  },
}
`

  files['src/runtime.tsx'] = `export { activate, deactivate } from './index'
`

  const activateImports: string[] = []
  if (editor) {
    activateImports.push(`import { createUri, type ExtensionContext } from '@4d/ide-extension-api'`)
  } else {
    activateImports.push(`import { type ExtensionContext } from '@4d/ide-extension-api'`)
  }
  if (settings) {
    activateImports.push(`import { ConfigurationForm } from '@4d/ide-host'`)
  }
  if (sidebar) {
    activateImports.push(`import { SidebarView } from './sidebar-view'`)
  }
  if (editor) {
    activateImports.push(`import { EditorPane } from './editor-pane'`)
  }

  const activateBody: string[] = []
  if (settings) {
    activateBody.push(`  ctx.settings.registerSection(EXT_ID, ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} />
  ))
`)
  }
  if (editor) {
    activateBody.push(`  ctx.window.registerEditorProvider(EXT_ID, EditorPane)
`)
  }
  if (sidebar) {
    activateBody.push(`  ctx.window.registerViewProvider('sidebar', EXT_ID, SidebarView)
`)
  }
  activateBody.push(`  ctx.subscriptions.push(
    ctx.commands.registerCommand(\`\${EXT_ID}.hello\`, () => {
      ctx.window.showInformationMessage(ctx.i18n.t('meta.displayName') + ' — hello!')
    })
  )
`)
  if (editor) {
    activateBody.push(`  ctx.subscriptions.push(
    ctx.commands.registerCommand(\`\${EXT_ID}.newFile\`, async () => {
      const project = ctx.project.getInfo()
      if (!project) {
        ctx.window.showErrorMessage('Open a project first.')
        return
      }
      const target = \`\${project.projectDir}/untitled${dotExt}\`
      if (!(await ctx.fs.exists(target))) {
        await ctx.fs.writeTextFile(target, '{\\n  \\n}\\n')
      }
      await ctx.project.refresh()
      await ctx.window.openEditor(createUri(target), {
        editorId: EXT_ID,
        languageId: 'json',
      })
    })
  )
`)
  }

  files['src/index.tsx'] = `${activateImports.join('\n')}

export { contributes } from './manifest'

const EXT_ID = ${JSON.stringify(id)}

export async function activate(ctx: ExtensionContext): Promise<void> {
${activateBody.join('\n')}
}

export function deactivate(): void {}
`

  if (sidebar) {
    files['src/sidebar-view.tsx'] = `import type { ViewPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation } from '@4d/ide-host'

const EXT_ID = ${JSON.stringify(id)}

export function SidebarView({ project }: ViewPaneProps) {
  const t = useExtensionTranslation(EXT_ID)
  if (!project) {
    return (
      <div className="p-3 text-muted-foreground text-xs">Open a project to get started.</div>
    )
  }
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <p className="font-medium text-xs">{t('sidebar.title')}</p>
      <p className="text-muted-foreground text-[11px]">{project.name}</p>
    </div>
  )
}
`
  }

  if (editor) {
    files['src/editor-pane.tsx'] = `import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation } from '@4d/ide-host'

const EXT_ID = ${JSON.stringify(id)}

export function EditorPane({ document, onChange, onSave }: EditorPaneProps) {
  const t = useExtensionTranslation(EXT_ID)
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-3 py-2 font-medium text-xs">{t('editors.label')}</div>
      <textarea
        className="min-h-0 flex-1 resize-none bg-transparent p-3 font-mono text-xs outline-none"
        value={document.content}
        onChange={(e) => onChange(e.target.value, { coalesce: 'typing' })}
        onBlur={() => void onSave()}
        spellCheck={false}
      />
    </div>
  )
}
`
  }

  return files
}

export async function writeScaffoldFiles(
  root: string,
  files: Record<string, string>
): Promise<string[]> {
  const written: string[] = []
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel)
    await mkdir(resolve(abs, '..'), { recursive: true })
    await writeFile(abs, content, 'utf8')
    written.push(rel)
  }
  return written.sort()
}

export async function initExtension(
  cwd: string,
  options: ExtensionInitOptions = {}
): Promise<ExtensionInitResult> {
  console.log('')
  console.log('🧩  4dext init — scaffold a 4D IDE extension')
  console.log('')

  const forceYes = options.yes === true
  const answerBag: Record<string, string> = { ...(options.answers ?? {}) }
  if (options.id) answerBag.id = options.id
  if (options.displayName) answerBag.displayName = options.displayName
  if (options.description) answerBag.description = options.description
  if (options.publisher) answerBag.publisher = options.publisher
  if (options.packageName) answerBag.packageName = options.packageName
  if (options.icon) answerBag.icon = options.icon
  if (options.environments) answerBag.environments = options.environments
  if (options.fileExt) answerBag.fileExt = options.fileExt
  if (options.sidebar !== undefined) answerBag.sidebar = options.sidebar ? 'y' : 'n'
  if (options.editor !== undefined) answerBag.editor = options.editor ? 'y' : 'n'
  if (options.settings !== undefined) answerBag.settings = options.settings ? 'y' : 'n'
  if (forceYes) {
    // Ensure prompter stays non-interactive
    answerBag.__yes = '1'
  }

  const prompter = await createPrompter({
    answers: forceYes || Object.keys(answerBag).length > 0 ? answerBag : undefined,
  })

  try {
    const suggestedDir = options.dir ?? 'my-ext'
    const dirInput = await prompter.prompt('dir', '📁 Folder name / path', suggestedDir)
    const root = resolve(cwd, dirInput)

    console.log('')
    console.log('🔍  Checking requirements…')
    const checks = checkInitRequirements({
      targetDir: root,
      interactive: prompter.interactive,
      forceYes,
    })
    for (const check of checks) {
      console.log(
        `  ${check.ok ? '✅' : '❌'}  ${check.label}${check.detail ? ` — ${check.detail}` : ''}`
      )
    }
    if (checks.some((c) => !c.ok)) {
      throw new Error('Requirements not met — fix the issues above and try again.')
    }
    console.log('')

    const folderBase = basename(root)
    const defaultId = defaultIdFromFolder(folderBase)
    let id = await prompter.prompt('id', '🆔 Extension id', defaultId)
    while (!isValidExtensionId(id)) {
      console.log('  ⚠️  Use dotted lowercase ids like user.my-ext')
      id = await prompter.prompt('id', '🆔 Extension id', defaultId)
      if (forceYes && !isValidExtensionId(id)) {
        throw new Error(`Invalid extension id: ${id}`)
      }
    }

    const displayName = await prompter.prompt(
      'displayName',
      '✨ Display name',
      defaultDisplayNameFromId(id)
    )
    const description = await prompter.prompt(
      'description',
      '📝 Description',
      `${displayName} extension for the 4D IDE`
    )
    const publisher = await prompter.prompt('publisher', '👤 Publisher', 'Local')
    const defaultPkg = monorepoPackageName(id, detectMonorepoRoot(cwd) != null)
    const packageName = await prompter.prompt('packageName', '📦 npm package name', defaultPkg)
    const icon = await prompter.prompt('icon', '🎨 Lucide icon id', 'puzzle')

    const envChoice = await prompter.choose(
      'environments',
      '🖥️  Host environments',
      [
        { value: 'both', label: 'Browser + desktop' },
        { value: 'desktop', label: 'Desktop only' },
        { value: 'browser', label: 'Browser only' },
      ],
      'both'
    )

    const sidebar = await prompter.confirm('sidebar', '📂 Include sidebar view?', true)
    const editor = await prompter.confirm('editor', '📄 Include custom editor?', true)
    let fileExt = 'myext'
    if (editor) {
      fileExt = await prompter.prompt('fileExt', '📎 File extension (without dot)', 'myext')
    }
    const settings = await prompter.confirm('settings', '⚙️  Include settings section?', true)

    const monorepo = detectMonorepoRoot(cwd) != null
    const environments =
      envChoice === 'desktop'
        ? (['desktop'] as const)
        : envChoice === 'browser'
          ? (['browser'] as const)
          : (['browser', 'desktop'] as const)

    console.log('')
    console.log('🛠️  Writing scaffold…')

    const files = buildScaffoldFiles({
      root,
      id,
      displayName,
      description,
      publisher,
      packageName,
      icon,
      environments: [...environments],
      sidebar,
      editor,
      settings,
      fileExt,
      monorepo,
    })

    await mkdir(root, { recursive: true })
    const filesWritten = await writeScaffoldFiles(root, files)

    for (const rel of filesWritten) {
      console.log(`  📝  ${rel}`)
    }

    console.log('')
    console.log('🎉  Extension ready!')
    console.log('')
    console.log('Next steps:')
    console.log(`  1. 📂  cd ${dirInput}`)
    if (!monorepo) {
      console.log('  2. 📥  bun install   # link peer packages / publish locals as needed')
      console.log('  3. 🔨  bun run build')
      console.log('  4. 🚀  IDE → Extensions → Load unpacked folder…')
      console.log('  5. 📦  bun run pack   # when you want a .4de')
    } else {
      console.log('  2. 🔨  bun run build   # from the new folder')
      console.log('  3. 🚀  IDE → Extensions → Load unpacked folder…')
      console.log('  4. 📦  bun run pack   # ships a .4de')
    }
    console.log('')
    console.log(`📖  Docs: apps/ide/docs/extension-tutorial.md`)
    console.log('')

    return {
      root,
      id,
      displayName,
      packageName,
      filesWritten,
      monorepo,
    }
  } finally {
    prompter.close()
  }
}

function monorepoPackageName(id: string, inMonorepo: boolean): string {
  const leaf = id.split('.').pop() ?? 'my-ext'
  return inMonorepo ? `@4d/ide-${leaf}` : `@local/${leaf}`
}
