import type * as Monaco from 'monaco-editor'

export const FOUR_D_LANGUAGE_ID = '4d'

const KEYWORDS =
  'Break Catch Continue Else False For Function If Method Null Procedure Repeat Return True Try Until Use While property return var Class Constructor exposed extends'

const TYPE_KEYWORDS =
  'Boolean Blob Collection Date Integer Longint Object Picture Pointer Real Text Time Variant String Number'

const MONARCH_RULES: Monaco.editor.ITokenThemeRule[] = [
  { token: 'comment', foreground: '6A737D', fontStyle: 'italic' },
  { token: 'keyword', foreground: '034D00', fontStyle: 'bold' },
  { token: 'type', foreground: '068C00', fontStyle: 'bold' },
  { token: 'string', foreground: 'A31515' },
  { token: 'number', foreground: '098658' },
  { token: 'variable', foreground: '0031FF' },
  { token: 'operator', foreground: '333333' },
  { token: 'meta', foreground: '795E26' },
  { token: 'identifier', foreground: '001080' },
]

const MONARCH_RULES_DARK: Monaco.editor.ITokenThemeRule[] = [
  { token: 'comment', foreground: '8F8F8F', fontStyle: 'italic' },
  { token: 'keyword', foreground: 'C586C0', fontStyle: 'bold' },
  { token: 'type', foreground: '59BB00', fontStyle: 'bold' },
  { token: 'string', foreground: 'CE9178' },
  { token: 'number', foreground: 'B5CEA8' },
  { token: 'variable', foreground: '18B3F1' },
  { token: 'operator', foreground: 'D4D4D4' },
  { token: 'meta', foreground: 'DCDCAA' },
  { token: 'identifier', foreground: '9CDCFE' },
]

const FOUR_D_SEMANTIC_COLORS_LIGHT = {
  method: '#000088',
  'method.defaultLibrary': '#068c00',
  'method.plugin': '#000000',
  property: '#a0806b',
  function: '#5f8e5e',
  parameter: '#000b76',
  'variable.interprocess': '#ff0088',
  'variable.process': '#0000ff',
  'variable.local': '#0031ff',
  keyword: '#034d00',
  table: '#532300',
  field: '#323232',
  comment: '#535353',
  type: '#068c00',
  constant: '#4d004d',
  string: '#a31515',
  error: '#ff0000',
  command: '#5f8e5e',
}

const FOUR_D_SEMANTIC_COLORS_DARK = {
  method: '#1B79F3',
  'method.defaultLibrary': '#59BB00',
  'method.plugin': '#BFBFBF',
  property: '#A0806B',
  function: '#4EC36E',
  parameter: '#0C70FF',
  'variable.interprocess': '#FF0088',
  'variable.process': '#53B0EB',
  'variable.local': '#18B3F1',
  keyword: '#C586C0',
  table: '#CF5600',
  field: '#9C6765',
  comment: '#8F8F8F',
  type: '#59BB00',
  constant: '#FA647F',
  string: '#CE9178',
  error: '#F44747',
  command: '#4EC36E',
}

let languageRegistered = false

export function registerFourDMonacoLanguage(monaco: typeof Monaco): void {
  const languageConfiguration: Monaco.languages.LanguageConfiguration = {
    comments: { lineComment: '//', blockComment: ['/*', '*/'] },
    brackets: [
      ['{', '}'],
      ['[', ']'],
      ['(', ')'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
    ],
    wordPattern:
      /(-?\d*\.\d\w*)|([^`~!@#%^&*()\-=+[{\]}\\|;:'",.<>/?\s]+)|(?<=[a-zA-Z]) ?(?=[a-zA-Z])/,
  }

  if (
    languageRegistered ||
    monaco.languages.getLanguages().some((lang) => lang.id === FOUR_D_LANGUAGE_ID)
  ) {
    monaco.languages.setLanguageConfiguration(FOUR_D_LANGUAGE_ID, languageConfiguration)
    languageRegistered = true
    return
  }

  monaco.languages.register({
    id: FOUR_D_LANGUAGE_ID,
    aliases: ['4D', '4dm'],
    extensions: ['.4dm'],
  })

  monaco.languages.setMonarchTokensProvider(FOUR_D_LANGUAGE_ID, {
    ignoreCase: true,
    defaultToken: '',
    keywords: KEYWORDS.split(/\s+/),
    typeKeywords: TYPE_KEYWORDS.split(/\s+/),
    operators: [
      '->',
      ':=',
      '=',
      '<>',
      '<=',
      '>=',
      '<',
      '>',
      '+',
      '-',
      '*',
      '/',
      '%',
      '&',
      '|',
      '^',
    ],
    symbols: /[=><!~?:&|+\-*/^%]+/,
    escapes: /\\(?:[abfnrtv\\"']|x[0-9A-Fa-f]{1,4}|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})/,
    tokenizer: {
      root: [
        [/#DECLARE\b/i, 'meta'],
        [/EXPOSED\b/i, 'keyword'],
        [/Class\s+extends\b/i, 'keyword'],
        [/Case\s+of\b/i, 'keyword'],
        [/Class\s+constructor\b/i, 'keyword'],
        [/End\s+case\b/i, 'keyword'],
        [/End\s+for\s+each\b/i, 'keyword'],
        [/End\s+for\b/i, 'keyword'],
        [/End\s+if\b/i, 'keyword'],
        [/End\s+method\b/i, 'keyword'],
        [/End\s+procedure\b/i, 'keyword'],
        [/End\s+try\b/i, 'keyword'],
        [/End\s+use\b/i, 'keyword'],
        [/End\s+while\b/i, 'keyword'],
        [/For\s+each\b/i, 'keyword'],
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
        [/"([^"\\]|\\.)*$/, 'string.invalid'],
        [/"/, 'string', '@string'],
        [/\$[\w]+/, 'variable'],
        [/<>[\w]+/, 'variable'],
        [/\b\d[\d_]*(\.\d[\d_]*)?([eE][-+]?\d+)?\b/, 'number'],
        [
          /[a-zA-Z_][\w]*/,
          {
            cases: {
              '@keywords': 'keyword',
              '@typeKeywords': 'type',
              '@default': 'identifier',
            },
          },
        ],
        [/[{}()[\]]/, '@brackets'],
        [/@symbols/, { cases: { '@operators': 'operator', '@default': '' } }],
        [/[,;:]/, 'delimiter'],
        [/\s+/, 'white'],
      ],
      comment: [
        [/[^/*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/[/*]/, 'comment'],
      ],
      string: [
        [/[^\\"]+/, 'string'],
        [/@escapes/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/"/, 'string', '@pop'],
      ],
    },
  })

  monaco.languages.setLanguageConfiguration(FOUR_D_LANGUAGE_ID, languageConfiguration)

  languageRegistered = true
}

/** Re-apply 4D syntax + semantic colors on top of the transparent editor themes. */
export function patchMonacoThemesForFourD(monaco: typeof Monaco): void {
  monaco.editor.defineTheme('dataexplorer-vs-transparent', {
    base: 'vs',
    inherit: true,
    rules: MONARCH_RULES,
    colors: {
      'editor.background': '#00000000',
      'minimap.background': '#00000000',
      'editorOverviewRuler.background': '#00000000',
      'scrollbar.shadow': '#00000000',
    },
    semanticTokenColors: FOUR_D_SEMANTIC_COLORS_LIGHT,
  } as Monaco.editor.IStandaloneThemeData)

  monaco.editor.defineTheme('dataexplorer-vs-dark-transparent', {
    base: 'vs-dark',
    inherit: true,
    rules: MONARCH_RULES_DARK,
    colors: {
      'editor.background': '#00000000',
      'minimap.background': '#00000000',
      'editorOverviewRuler.background': '#00000000',
      'scrollbar.shadow': '#00000000',
    },
    semanticTokenColors: FOUR_D_SEMANTIC_COLORS_DARK,
  } as Monaco.editor.IStandaloneThemeData)
}

export function ensureFourDMonacoReady(monaco: typeof Monaco): void {
  registerFourDMonacoLanguage(monaco)
  patchMonacoThemesForFourD(monaco)
}

export const DEFAULT_FOUR_D_SEMANTIC_LEGEND = {
  tokenTypes: [
    'method',
    'method.defaultLibrary',
    'method.plugin',
    'property',
    'function',
    'parameter',
    'variable.interprocess',
    'variable.process',
    'variable.local',
    'keyword',
    'table',
    'field',
    'comment',
    'type',
    'constant',
    'string',
    'error',
    'command',
  ],
  tokenModifiers: ['declaration', 'defaultLibrary', 'readonly'],
}
