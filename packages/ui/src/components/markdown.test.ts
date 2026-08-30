import { describe, expect, test } from 'bun:test'
import { markdownToBlocks } from './markdown'

describe('markdown typographer', () => {
  test('applies replacements and smart quotes', () => {
    const blocks = markdownToBlocks(`(c) (C) (r) (R) (tm) (TM) +-

test.. test...

"Smartypants, double quotes" and 'single quotes'

foo -- bar --- baz
`)
    const html = blocks
      .filter((block) => block.type === 'html')
      .map((block) => block.html)
      .join('')

    expect(html).toContain('©')
    expect(html).toContain('®')
    expect(html).toContain('™')
    expect(html).toContain('±')
    expect(html).toContain('…')
    expect(html).toContain('–')
    expect(html).toContain('—')
    expect(html).toContain('“')
    expect(html).toContain('”')
    expect(html).toContain('‘')
    expect(html).toContain('’')
  })
})

describe('markdown images', () => {
  test('renders zoomable figures with caption from title', () => {
    const blocks = markdownToBlocks(
      '![Minion](https://example.com/minion.png)\n\n![Stormtroopocat](https://example.com/storm.jpg "The Stormtroopocat")'
    )
    const html = blocks
      .filter((block) => block.type === 'html')
      .map((block) => block.html)
      .join('')

    expect(html).toContain('data-md-image')
    expect(html).toContain('md-figure')
    expect(html).toContain('role="button"')
    expect(html).toContain('The Stormtroopocat')
    expect(html).toContain('md-figure-hint')
  })
})
