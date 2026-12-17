declare module '*.css'

type MarkdownItPlugin = (md: import('markdown-it').MarkdownIt, ...params: unknown[]) => void

declare module 'markdown-it-abbr' {
  const plugin: MarkdownItPlugin
  export default plugin
}

declare module 'markdown-it-deflist' {
  const plugin: MarkdownItPlugin
  export default plugin
}

declare module 'markdown-it-footnote' {
  const plugin: MarkdownItPlugin
  export default plugin
}

declare module 'markdown-it-ins' {
  const plugin: MarkdownItPlugin
  export default plugin
}

declare module 'markdown-it-mark' {
  const plugin: MarkdownItPlugin
  export default plugin
}

declare module 'markdown-it-sub' {
  const plugin: MarkdownItPlugin
  export default plugin
}

declare module 'markdown-it-sup' {
  const plugin: MarkdownItPlugin
  export default plugin
}
