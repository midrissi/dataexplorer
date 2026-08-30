/** Monaco / VS Code language ids with common extensions (lowercase). */
export const BUILTIN_LANGUAGE_EXTENSIONS: Record<string, readonly string[]> = {
  '4d': ['.4dm'],
  abap: ['.abap'],
  bat: ['.bat', '.cmd'],
  c: ['.c', '.h'],
  clojure: ['.clj', '.cljs', '.cljc'],
  coffeescript: ['.coffee'],
  cpp: ['.cpp', '.cc', '.cxx', '.hpp', '.hh', '.hxx'],
  csharp: ['.cs'],
  css: ['.css'],
  csv: ['.csv', '.tsv'],
  dart: ['.dart'],
  dockerfile: ['.dockerfile'],
  dotenv: ['.env'],
  fsharp: ['.fs', '.fsi', '.fsx', '.fsscript'],
  go: ['.go'],
  graphql: ['.graphql', '.gql'],
  handlebars: ['.hbs', '.handlebars'],
  html: ['.html', '.htm', '.xhtml'],
  ini: ['.ini', '.cfg', '.conf'],
  java: ['.java'],
  javascript: ['.js', '.cjs', '.mjs', '.jsx'],
  json: ['.json', '.jsonc', '.4dproject', '.4dform'],
  julia: ['.jl'],
  kotlin: ['.kt', '.kts'],
  less: ['.less'],
  lua: ['.lua'],
  markdown: ['.md', '.markdown', '.mdown'],
  mysql: ['.mysql'],
  'objective-c': ['.m', '.mm'],
  pascal: ['.pas', '.pp', '.inc'],
  perl: ['.pl', '.pm'],
  pgsql: ['.pgsql'],
  php: ['.php', '.php4', '.php5', '.phtml'],
  plaintext: ['.txt', '.text', '.log'],
  powershell: ['.ps1', '.psm1', '.psd1'],
  python: ['.py', '.pyw', '.pyi'],
  r: ['.r', '.rhistory', '.rprofile', '.rt'],
  ruby: ['.rb', '.ruby'],
  rust: ['.rs'],
  scala: ['.scala', '.sc'],
  scss: ['.scss'],
  shell: ['.sh', '.bash', '.zsh', '.ksh'],
  sql: ['.sql'],
  swift: ['.swift'],
  typescript: ['.ts', '.mts', '.cts', '.tsx'],
  vb: ['.vb'],
  xml: ['.xml', '.xsd', '.xsl', '.xslt', '.4dcatalog', '.4dsettings'],
  yaml: ['.yaml', '.yml'],
}

const EXTENSION_LANGUAGE: Record<string, string> = (() => {
  const map: Record<string, string> = {}
  for (const [languageId, extensions] of Object.entries(BUILTIN_LANGUAGE_EXTENSIONS)) {
    for (const ext of extensions) {
      map[ext] = languageId
    }
  }
  return map
})()

const KNOWN_BASENAME_LANGUAGE: Record<string, string> = {
  dockerfile: 'dockerfile',
  containerfile: 'dockerfile',
}

function isDotenvBasename(base: string): boolean {
  return base === '.env' || base.startsWith('.env.') || base.endsWith('.env')
}

export function inferLanguageId(filePath: string): string {
  const lower = filePath.toLowerCase().replace(/\\/g, '/')
  const base = lower.slice(lower.lastIndexOf('/') + 1)

  if (KNOWN_BASENAME_LANGUAGE[base]) return KNOWN_BASENAME_LANGUAGE[base]
  if (isDotenvBasename(base)) return 'dotenv'

  // Prefer longest extension match (e.g. .d.ts → typescript if mapped; else .ts)
  let bestExt = ''
  let bestLang = 'plaintext'
  for (const [ext, lang] of Object.entries(EXTENSION_LANGUAGE)) {
    if (base.endsWith(ext) && ext.length > bestExt.length) {
      bestExt = ext
      bestLang = lang
    }
  }
  return bestLang
}

/** File extension including the leading dot, preserving original case; null if none. */
export function fileExtensionOf(filePath: string): string | null {
  const normalized = filePath.replace(/\\/g, '/')
  const base = normalized.slice(normalized.lastIndexOf('/') + 1)
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return null
  return base.slice(dot)
}
