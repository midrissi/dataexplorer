type MdToken = {
  content?: string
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
      fence?: MdRenderRule
      code_inline?: MdRenderRule
      [key: string]: MdRenderRule | undefined
    }
  }
}

function withVPre(html: string, tag: 'pre' | 'code', content: string): string {
  if (html.includes('v-pre') || !content.includes('{{')) return html
  return html.replace(`<${tag}`, `<${tag} v-pre`)
}

function asMdLike(md: unknown): MdLike {
  return md as MdLike
}

/** Keep `{{templates}}` in docs examples from being compiled as Vue interpolations. */
export function vueMustachePlugin(md: unknown): void {
  const { renderer } = asMdLike(md)
  const fence = renderer.rules.fence
  renderer.rules.fence = (tokens, idx, options, env, self) => {
    const html = fence
      ? fence(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options)
    return withVPre(html, 'pre', tokens[idx]?.content ?? '')
  }

  const codeInline = renderer.rules.code_inline
  renderer.rules.code_inline = (tokens, idx, options, env, self) => {
    const html = codeInline
      ? codeInline(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options)
    return withVPre(html, 'code', tokens[idx]?.content ?? '')
  }
}
