import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': 'Workbench',
  'meta.description': 'Core IDE shell provided by @4d/ide-host.',
  'editors.text': 'Text Editor',
  'languages.plaintext': 'Plain Text',
}

export const workbenchMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Coque principale de l’IDE fournie par @4d/ide-host.',
    'editors.text': 'Éditeur de texte',
    'languages.plaintext': 'Texte brut',
  },
  nl: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Kern-IDE-schil geleverd door @4d/ide-host.',
    'editors.text': 'Teksteditor',
    'languages.plaintext': 'Platte tekst',
  },
  de: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Kern-IDE-Hülle von @4d/ide-host.',
    'editors.text': 'Texteditor',
    'languages.plaintext': 'Klartext',
  },
  es: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Núcleo del IDE proporcionado por @4d/ide-host.',
    'editors.text': 'Editor de texto',
    'languages.plaintext': 'Texto sin formato',
  },
  it: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Shell principale dell’IDE fornita da @4d/ide-host.',
    'editors.text': 'Editor di testo',
    'languages.plaintext': 'Testo semplice',
  },
})
