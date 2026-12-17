function withVPre(html: string, tag: 'pre' | 'code', content: string): string {
  if (html.includes('v-pre') || !content.includes('{{')) return html
  return html.replace(`<${tag}`, `<${tag} v-pre`)
}

/**
 * Keep `{{templates}}` in docs examples from being compiled as Vue interpolations.
 * Uses a structural `md` param so VitePress and markdown-it package types both work.
 */
export function vueMustachePlugin(md: {
  renderer: {
    // biome-ignore lint/suspicious/noExplicitAny: bridge VitePress vs markdown-it types
    rules: Record<string, ((...args: any[]) => string) | undefined>
  }
}): void {
  const fence = md.renderer.rules.fence
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const html = fence
      ? fence(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options)
    return withVPre(html, 'pre', tokens[idx]?.content ?? '')
  }

  const codeInline = md.renderer.rules.code_inline
  md.renderer.rules.code_inline = (tokens, idx, options, env, self) => {
    const html = codeInline
      ? codeInline(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options)
    return withVPre(html, 'code', tokens[idx]?.content ?? '')
  }
}
