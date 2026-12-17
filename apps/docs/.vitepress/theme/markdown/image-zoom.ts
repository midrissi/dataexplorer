type MdToken = {
  attrGet(name: string): string | number | null
  content: string
  attrSet(name: string, value: string): void
}

type MdRenderSelf = {
  renderToken(tokens: MdToken[], idx: number, options: unknown): string
}

type MdRenderRule = (
  tokens: MdToken[],
  idx: number,
  options: unknown,
  env: unknown,
  self: MdRenderSelf
) => string

type MdLike = {
  renderer: {
    rules: {
      image?: MdRenderRule
      [key: string]: MdRenderRule | undefined
    }
  }
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

function asMdLike(md: unknown): MdLike {
  return md as MdLike
}

/** VitePress markdown-it plugin: screenshot components + zoomable images. */
export function imageZoomPlugin(md: unknown): void {
  const { renderer } = asMdLike(md)
  const defaultRender: MdRenderRule =
    renderer.rules.image ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options))

  renderer.rules.image = (tokens, idx, options, env, self) => {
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
