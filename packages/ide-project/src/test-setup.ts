import { Window } from 'happy-dom'

const window = new Window()
const globals = globalThis as typeof globalThis & {
  window?: Window
  document?: Document
  DOMParser?: typeof DOMParser
  XMLSerializer?: typeof XMLSerializer
}

globals.window = window
globals.document = window.document
globals.DOMParser = window.DOMParser
globals.XMLSerializer = window.XMLSerializer
