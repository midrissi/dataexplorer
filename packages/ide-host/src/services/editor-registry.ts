import type { EditorContribution, EditorPaneProps, ExtensionManifest } from '@4d/ide-extension-api'
import { BUILTIN_LANGUAGE_EXTENSIONS, inferLanguageId } from '@4d/ide-project'
import type { ComponentType } from 'react'
import { matchGlob } from '../lib/match-glob'

export interface EditorDescriptor {
  editorId: string
  label: string
  priority: number
}

export interface ResolvedEditor {
  editorId: string
  label: string
  component: ComponentType<EditorPaneProps>
  documentHistory?: boolean
}

export interface LanguageDescriptor {
  id: string
  label: string
  extensions: string[]
}

const LANGUAGE_LABELS: Record<string, string> = {
  '4d': '4D',
  abap: 'ABAP',
  bat: 'Batch',
  c: 'C',
  clojure: 'Clojure',
  coffeescript: 'CoffeeScript',
  cpp: 'C++',
  csharp: 'C#',
  css: 'CSS',
  dart: 'Dart',
  dockerfile: 'Dockerfile',
  dotenv: 'Dotenv',
  fsharp: 'F#',
  go: 'Go',
  graphql: 'GraphQL',
  handlebars: 'Handlebars',
  html: 'HTML',
  ini: 'Ini',
  java: 'Java',
  javascript: 'JavaScript',
  json: 'JSON',
  julia: 'Julia',
  kotlin: 'Kotlin',
  less: 'Less',
  lua: 'Lua',
  markdown: 'Markdown',
  mysql: 'MySQL',
  'objective-c': 'Objective-C',
  pascal: 'Pascal',
  perl: 'Perl',
  pgsql: 'PostgreSQL',
  php: 'PHP',
  plaintext: 'Plain Text',
  powershell: 'PowerShell',
  python: 'Python',
  r: 'R',
  ruby: 'Ruby',
  rust: 'Rust',
  scala: 'Scala',
  scss: 'SCSS',
  shell: 'Shell Script',
  sql: 'SQL',
  swift: 'Swift',
  typescript: 'TypeScript',
  vb: 'Visual Basic',
  xml: 'XML',
  yaml: 'YAML',
}

const BUILTIN_LANGUAGES: LanguageDescriptor[] = Object.entries(BUILTIN_LANGUAGE_EXTENSIONS).map(
  ([id, extensions]) => ({
    id,
    label: LANGUAGE_LABELS[id] ?? id,
    extensions: [...extensions],
  })
)

export function candidatePaths(fullPath: string, projectDir?: string | null): string[] {
  const normalized = fullPath.replace(/\\/g, '/')
  const paths = [normalized]
  if (projectDir) {
    const prefix = projectDir.replace(/\\/g, '/')
    if (normalized.startsWith(prefix)) {
      paths.push(normalized.slice(prefix.length).replace(/^\/+/, ''))
    }
  }
  return paths
}

function findEditorContribution(
  editorId: string,
  manifests: ExtensionManifest[]
): EditorContribution | undefined {
  for (const manifest of manifests) {
    const editor = manifest.contributes.editors?.find((entry) => entry.id === editorId)
    if (editor) return editor
  }
  return undefined
}

export { findEditorContribution }

export function editorMatchesFile(
  editor: EditorContribution,
  paths: string[],
  languageId: string
): boolean {
  const patterns = editor.filenamePatterns ?? []
  const languages = editor.languages ?? []
  const patternMatch =
    patterns.length === 0 ||
    patterns.some((pattern) => paths.some((path) => matchGlob(pattern, path)))
  const languageMatch = languages.length === 0 || languages.includes(languageId)
  return patternMatch && languageMatch
}

export function listEditorsForFile(options: {
  path: string
  languageId: string
  projectDir?: string | null
  manifests: ExtensionManifest[]
  registeredEditorIds: Iterable<string>
  ignoreLanguage?: boolean
}): EditorDescriptor[] {
  const paths = candidatePaths(options.path, options.projectDir)
  const registered = new Set(options.registeredEditorIds)
  const matches = new Map<string, EditorDescriptor>()

  for (const manifest of options.manifests) {
    for (const editor of manifest.contributes.editors ?? []) {
      if (!registered.has(editor.id)) continue
      const patterns = editor.filenamePatterns ?? []
      const languages = editor.languages ?? []
      const patternMatch =
        patterns.length === 0 ||
        patterns.some((pattern) => paths.some((path) => matchGlob(pattern, path)))
      const languageMatch =
        options.ignoreLanguage || languages.length === 0 || languages.includes(options.languageId)
      if (!patternMatch || !languageMatch) continue
      const existing = matches.get(editor.id)
      const priority = editor.priority ?? 0
      if (!existing || priority > existing.priority) {
        matches.set(editor.id, { editorId: editor.id, label: editor.label, priority })
      }
    }
  }

  return [...matches.values()].sort(
    (a, b) => b.priority - a.priority || a.label.localeCompare(b.label)
  )
}

export function resolveEditor(options: {
  path: string
  languageId: string
  editorId?: string | null
  projectDir?: string | null
  manifests: ExtensionManifest[]
  editors: Map<string, ComponentType<EditorPaneProps>>
}): ResolvedEditor | null {
  if (options.editorId) {
    const component = options.editors.get(options.editorId)
    const contribution = findEditorContribution(options.editorId, options.manifests)
    if (component) {
      return {
        editorId: options.editorId,
        label: contribution?.label ?? options.editorId,
        component,
        documentHistory: contribution?.documentHistory === true,
      }
    }
  }

  const matches = listEditorsForFile({
    path: options.path,
    languageId: options.languageId,
    projectDir: options.projectDir,
    manifests: options.manifests,
    registeredEditorIds: options.editors.keys(),
  })

  const best = matches[0]
  if (!best) return null
  const component = options.editors.get(best.editorId)
  if (!component) return null
  const contribution = findEditorContribution(best.editorId, options.manifests)
  return {
    editorId: best.editorId,
    label: best.label,
    component,
    documentHistory: contribution?.documentHistory === true,
  }
}

export function listLanguages(manifests: ExtensionManifest[]): LanguageDescriptor[] {
  const byId = new Map<string, LanguageDescriptor>()
  for (const language of BUILTIN_LANGUAGES) {
    byId.set(language.id, language)
  }
  for (const manifest of manifests) {
    for (const language of manifest.contributes.languages ?? []) {
      const existing = byId.get(language.id)
      const extensions = existing
        ? [...new Set([...existing.extensions, ...language.extensions])]
        : language.extensions
      byId.set(language.id, {
        id: language.id,
        label: language.aliases?.[0] ?? existing?.label ?? language.id,
        extensions,
      })
    }
  }
  return [...byId.values()].sort((a, b) => a.label.localeCompare(b.label))
}

export function inferDefaultLanguageId(path: string, manifests: ExtensionManifest[]): string {
  const lower = path.toLowerCase()
  for (const language of listLanguages(manifests)) {
    for (const extension of language.extensions) {
      if (lower.endsWith(extension.toLowerCase())) return language.id
    }
  }
  // Basename-only modes (Dockerfile, .env / .env.*) live in inferLanguageId.
  return inferLanguageId(path)
}
