import { describe, expect, it } from 'bun:test'
import MarkdownIt from 'markdown-it'
import { vueMustachePlugin } from '../.vitepress/theme/markdown/vue-mustache'

function render(md: string): string {
  const parser = new MarkdownIt()
  vueMustachePlugin(parser)
  return parser.render(md)
}

describe('vueMustachePlugin', () => {
  it('adds v-pre to fenced blocks that contain templates', () => {
    const html = render('```text\n{{$pick | from:draft,published}}\n```\n')
    expect(html).toContain('<pre v-pre')
    expect(html).toContain('{{$pick | from:draft,published}}')
  })

  it('adds v-pre to inline code that contains templates', () => {
    expect(render('leftover `{{` braces')).toContain('<code v-pre>{{</code>')
  })

  it('leaves ordinary code alone', () => {
    expect(render('`1.4.x`')).toContain('<code>1.4.x</code>')
    expect(render('```js\nconst n = 1\n```\n')).not.toContain('v-pre')
  })
})
