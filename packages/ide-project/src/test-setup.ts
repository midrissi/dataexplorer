import { Window } from 'happy-dom'

const window = new Window()
const globals = globalThis as typeof globalThis & {
  window?: Window
  document?: Document
  DOMParser?: typeof DOMParser
  XMLSerializer?: typeof XMLSerializer
}

globals.window = window as unknown as Window
globals.document = window.document as unknown as Document
globals.DOMParser = window.DOMParser as unknown as typeof DOMParser
globals.XMLSerializer = window.XMLSerializer as unknown as typeof XMLSerializer
