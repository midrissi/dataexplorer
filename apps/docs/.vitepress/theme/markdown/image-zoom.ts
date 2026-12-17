function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

/**
 * VitePress markdown-it plugin: screenshot components + zoomable images.
 * Uses a structural `md` param so VitePress and markdown-it package types both work.
 */
export function imageZoomPlugin(md: {
  renderer: {
    // biome-ignore lint/suspicious/noExplicitAny: bridge VitePress vs markdown-it types
    rules: Record<string, ((...args: any[]) => string) | undefined>
  }
}): void {
  const defaultRender =
    md.renderer.rules.image ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options))

  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    const rawSrc = token.attrGet('src')
    const src = rawSrc == null ? '' : String(rawSrc)
    const alt = token.content

    if (src.includes('/screenshots/')) {
      return `<DocScreenshot src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" />`
    }

    token.attrSet('data-zoomable', '')
    return defaultRender(tokens, idx, options, env, self)
  }
}
