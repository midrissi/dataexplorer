export type MarkdownImageOpen = {
  src: string
  alt: string
}

function isImageOnlyParagraph(el: Element): el is HTMLParagraphElement {
  if (el.tagName !== 'P') return false
  const meaningful = [...el.childNodes].filter((node) => {
    if (node.nodeType === 3) return Boolean(node.textContent?.trim())
    return node.nodeType === 1
  })
  return (
    meaningful.length >= 1 &&
    meaningful.every((node) => node instanceof HTMLElement && node.matches('[data-md-image]'))
  )
}

/** Wrap consecutive image-only paragraphs in a gallery grid. */
export function wrapMarkdownImageGalleries(root: HTMLElement): void {
  // Same-paragraph multi-image (soft-break markdown) → mark the paragraph itself.
  for (const paragraph of root.querySelectorAll('p')) {
    if (paragraph.parentElement?.classList.contains('md-figure-gallery')) continue
    const figures = [...paragraph.children].filter((child) => child.matches('[data-md-image]'))
    if (figures.length < 2) continue
    if (figures.length !== paragraph.children.length) continue
    paragraph.classList.add('md-figure-gallery', 'md-figure-gallery-inline')
  }

  const children = [...root.children]
  let i = 0
  while (i < children.length) {
    if (!isImageOnlyParagraph(children[i])) {
      i += 1
      continue
    }
    const start = i
    while (i < children.length && isImageOnlyParagraph(children[i])) i += 1
    if (i - start < 2) continue

    const group = children.slice(start, i)
    if (group[0]?.parentElement?.classList.contains('md-figure-gallery')) continue

    const gallery = document.createElement('div')
    gallery.className = 'md-figure-gallery'
    group[0].before(gallery)
    for (const paragraph of group) {
      gallery.append(paragraph)
    }
  }
}

function imageFromFigure(figure: Element): MarkdownImageOpen | null {
  const img = figure.querySelector('img')
  if (!img) return null
  const src = img.currentSrc || img.getAttribute('src') || ''
  if (!src) return null
  return { src, alt: img.getAttribute('alt') ?? '' }
}

/**
 * Make markdown figures open a zoom dialog via event delegation (Strict Mode safe).
 * Returns a disposer for listeners.
 */
export function enhanceMarkdownImages(
  root: HTMLElement,
  onOpen: (image: MarkdownImageOpen) => void
): () => void {
  wrapMarkdownImageGalleries(root)

  const onClick = (event: MouseEvent) => {
    const target = event.target
    if (!(target instanceof Element)) return
    const figure = target.closest('[data-md-image]')
    if (!figure || !root.contains(figure)) return
    const image = imageFromFigure(figure)
    if (!image) return
    event.preventDefault()
    event.stopPropagation()
    onOpen(image)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    const target = event.target
    if (!(target instanceof Element)) return
    const figure = target.closest('[data-md-image]')
    if (!figure || figure !== target || !root.contains(figure)) return
    const image = imageFromFigure(figure)
    if (!image) return
    event.preventDefault()
    onOpen(image)
  }

  root.addEventListener('click', onClick)
  root.addEventListener('keydown', onKeyDown)

  return () => {
    root.removeEventListener('click', onClick)
    root.removeEventListener('keydown', onKeyDown)
  }
}
