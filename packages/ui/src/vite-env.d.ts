/** Vite worker import typings (no dependency on the `vite` package). */
declare module '*?worker' {
  const workerConstructor: {
    new (options?: { name?: string }): Worker
  }
  export default workerConstructor
}

declare module 'monaco-editor/esm/vs/editor/standalone/browser/standaloneServices.js' {
  export const StandaloneServices: { get: (id: unknown) => unknown }
}

declare module 'monaco-editor/esm/vs/editor/common/services/languageFeatures.js' {
  export const ILanguageFeaturesService: unknown
}

declare module 'monaco-editor/esm/vs/platform/layout/browser/layoutService.js' {
  export const ILayoutService: unknown
}

declare module 'monaco-editor/esm/vs/platform/contextview/browser/contextViewService.js' {
  export const ContextViewHandler: {
    prototype: {
      showContextView: (delegate: unknown, container?: HTMLElement, shadowRoot?: boolean) => unknown
    }
  }
  export const ContextViewService: unknown
}
