import type * as Monaco from 'monaco-editor'

const LANGUAGE_ID = '4d'

const KEYWORDS =
  'Break Catch Continue Else False For Function If Method Null Procedure Repeat Return True Try Until Use While property return var'

const TYPE_KEYWORDS =
  'Boolean Blob Collection Date Integer Longint Object Picture Pointer Real Text Time Variant String Number'

let registered = false

export function registerFourDLanguage(monaco: typeof Monaco): void {
  if (registered) return
  if (monaco.languages.getLanguages().some((lang) => lang.id === LANGUAGE_ID)) {
    registered = true
    return
  }

  monaco.languages.register({ id: LANGUAGE_ID, aliases: ['4D', '4dm'] })
  monaco.languages.setMonarchTokensProvider(LANGUAGE_ID, {
    ignoreCase: true,
    keywords: KEYWORDS.split(/\s+/),
    typeKeywords: TYPE_KEYWORDS.split(/\s+/),
    operators: ['->', ':=', '=', '<>', '<=', '>=', '<', '>', '+', '-', '*', '/', '%', '&', '|', '^'],
    symbols: /[=><!~?:&|+\-*/^%]+/,
    tokenizer: {
      root: [
        [/#DECLARE\b/i, 'keyword'],
        [/\/\/.*$/, 'comment'],
        [/\$[\w]+/, 'variable'],
        [/\b\d+\b/, 'number'],
        [/[a-zA-Z_][\w]*/, { cases: { '@keywords': 'keyword', '@typeKeywords': 'type', '@default': 'identifier' } }],
      ],
    },
  })
  registered = true
}
