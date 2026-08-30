import type * as Monaco from 'monaco-editor'

export const DOTENV_LANGUAGE_ID = 'dotenv'

let registered = false

/**
 * Register a Dotenv monarch grammar (KEY=value, # comments, export).
 * Monaco does not ship this language; VS Code uses id `dotenv`.
 */
export function ensureDotenvMonacoReady(monaco: typeof Monaco): void {
  if (registered) {
    if (!monaco.languages.getLanguages().some((lang) => lang.id === DOTENV_LANGUAGE_ID)) {
      registered = false
    } else {
      return
    }
  }
  registered = true

  monaco.languages.register({
    id: DOTENV_LANGUAGE_ID,
    extensions: ['.env'],
    aliases: ['Dotenv', 'dotenv', 'env'],
    filenames: ['.env'],
    filenamePatterns: ['**/.env', '**/.env.*', '**/*.env'],
  })

  monaco.languages.setLanguageConfiguration(DOTENV_LANGUAGE_ID, {
    comments: { lineComment: '#' },
    autoClosingPairs: [
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    surroundingPairs: [
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
  })

  monaco.languages.setMonarchTokensProvider(DOTENV_LANGUAGE_ID, {
    defaultToken: '',
    tokenPostfix: '.dotenv',
    tokenizer: {
      root: [
        [/^\s*#.*$/, 'comment'],
        [
          /^\s*(export)(\s+)([A-Za-z_][\w.-]*)(\s*)(=)(\s*)(.*)$/,
          ['keyword', '', 'key', '', 'delimiter', '', 'string'],
        ],
        [/^\s*([A-Za-z_][\w.-]*)(\s*)(=)(\s*)(.*)$/, ['key', '', 'delimiter', '', 'string']],
        [/^\s*[A-Za-z_][\w.-]*\s*$/, 'key'],
        [/.+/, 'string'],
      ],
    },
  })
}
