/// <reference path="../markdown-it-plugins.d.ts" />
import hljs from 'highlight.js'
import DOMPurify from 'isomorphic-dompurify'
import MarkdownIt from 'markdown-it'
import markdownItAbbr from 'markdown-it-abbr'
import markdownItContainer from 'markdown-it-container'
import markdownItDeflist from 'markdown-it-deflist'
import { full as emojiPlugin } from 'markdown-it-emoji'
import markdownItFootnote from 'markdown-it-footnote'
import markdownItIns from 'markdown-it-ins'
import markdownItMark from 'markdown-it-mark'
import markdownItSub from 'markdown-it-sub'
import markdownItSup from 'markdown-it-sup'
import { useEffect, useMemo, useRef } from 'react'
import { cn } from '../lib/utils'
import { MarkdownMermaid } from './markdown-mermaid'
import './markdown.css'

const CONTAINER_NAMES = ['warning', 'info', 'tip', 'note', 'danger'] as const

function createMarkdownIt(): MarkdownIt {
  const md = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: true,
    breaks: false,
    highlight(str, lang) {
      if (lang && hljs.getLanguage(lang)) {
        try {
          return hljs.highlight(str, { language: lang, ignoreIllegals: true }).value
        } catch {
          // fall through
        }
      }
      return ''
    },
  })

  md.use(emojiPlugin)
    .use(markdownItSub)
    .use(markdownItSup)
    .use(markdownItIns)
    .use(markdownItMark)
    .use(markdownItFootnote)
    .use(markdownItDeflist)
    .use(markdownItAbbr)

  for (const name of CONTAINER_NAMES) {
    const label = name.charAt(0).toUpperCase() + name.slice(1)
    md.use(markdownItContainer, name, {
      render(tokens: { nesting: number }[], idx: number) {
        if (tokens[idx].nesting === 1) {
          return (
            `<aside class="md-container md-container-${name}" data-md-type="${name}">` +
            `<span class="md-container-badge">${label}</span>` +
            `<div class="md-container-body">\n`
          )
        }
        return '</div></aside>\n'
      },
    })
  }

  const defaultLinkOpen =
    md.renderer.rules.link_open ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options))

  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    const href = token.attrGet('href') ?? ''
    if (/^https?:\/\//i.test(href)) {
      token.attrSet('target', '_blank')
      token.attrSet('rel', 'noopener noreferrer')
    }
    return defaultLinkOpen(tokens, idx, options, env, self)
  }

  const defaultFence =
    md.renderer.rules.fence ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options))

  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    const info = token.info ? md.utils.unescapeAll(token.info).trim() : ''
    const lang = info ? info.split(/\s+/g)[0] : ''
    const highlighted = defaultFence(tokens, idx, options, env, self)
    const langLabel = lang || 'text'
    return `<div class="md-code-block" data-lang="${md.utils.escapeHtml(langLabel)}">${highlighted}</div>`
  }

  return md
}

const md = createMarkdownIt()

function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ADD_ATTR: ['target', 'rel', 'data-lang', 'data-md-type'],
    ADD_TAGS: ['aside'],
  })
}

function fenceLang(info: string | undefined): string {
  const raw = info ? md.utils.unescapeAll(info).trim() : ''
  const lang = raw.split(/\s+/g)[0]
  return lang ? lang.toLowerCase() : ''
}

export type MarkdownBlock =
  | { type: 'html'; html: string; key: string }
  | { type: 'mermaid'; source: string; key: string }

function blockKey(kind: 'html' | 'mermaid', body: string, seen: Map<string, number>): string {
  let hash = 5381
  for (let i = 0; i < body.length; i++) {
    hash = Math.imul(hash, 33) ^ body.charCodeAt(i)
  }
  const base = `${kind}-${(hash >>> 0).toString(36)}`
  const n = seen.get(base) ?? 0
  seen.set(base, n + 1)
  return n === 0 ? base : `${base}-${n}`
}

/** Split markdown into HTML segments and mermaid diagrams (rendered as React nodes). */
export function markdownToBlocks(source: string): MarkdownBlock[] {
  const tokens = md.parse(source, {})
  const blocks: MarkdownBlock[] = []
  const seen = new Map<string, number>()
  let start = 0

  const flushHtml = (end: number) => {
    if (end <= start) return
    const html = sanitizeHtml(md.renderer.render(tokens.slice(start, end), md.options, {}))
    if (html.trim()) blocks.push({ type: 'html', html, key: blockKey('html', html, seen) })
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token?.type !== 'fence') continue
    if (fenceLang(token.info) !== 'mermaid') continue
    flushHtml(i)
    const mermaidSource = token.content.replace(/\n$/, '')
    blocks.push({
      type: 'mermaid',
      source: mermaidSource,
      key: blockKey('mermaid', mermaidSource, seen),
    })
    start = i + 1
  }
  flushHtml(tokens.length)
  return blocks
}

function enhanceCodeBlocks(root: HTMLElement) {
  for (const block of root.querySelectorAll<HTMLElement>('.md-code-block')) {
    if (block.dataset.enhanced === '1') continue
    block.dataset.enhanced = '1'

    const pre = block.querySelector('pre')
    if (!pre) continue

    const lang = block.dataset.lang || 'text'
    const toolbar = document.createElement('div')
    toolbar.className = 'md-code-toolbar'
    toolbar.innerHTML = `<span class="md-code-lang">${lang}</span>`

    const copyBtn = document.createElement('button')
    copyBtn.type = 'button'
    copyBtn.className = 'md-code-copy'
    copyBtn.textContent = 'Copy'
    copyBtn.addEventListener('click', () => {
      const code = pre.querySelector('code')?.textContent ?? pre.textContent ?? ''
      void navigator.clipboard.writeText(code).then(() => {
        copyBtn.textContent = 'Copied!'
        window.setTimeout(() => {
          copyBtn.textContent = 'Copy'
        }, 1200)
      })
    })
    toolbar.appendChild(copyBtn)
    pre.insertBefore(toolbar, pre.firstChild)
  }
}

function MarkdownHtml({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = ref.current
    if (root) enhanceCodeBlocks(root)
  }, [])
  return (
    <div
      ref={ref}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: HTML is produced by markdown-it and sanitized with DOMPurify
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

export type MarkdownProps = {
  /** Markdown source string */
  children: string
  className?: string
  /**
   * `default` — docs-style preview.
   * `chat` — assistant messages; ~13px body, headings stay close to body.
   * `compact` — dense UI (terminal, side panels); 11px body, smaller headings.
   * `dense` — canvas notes; 10px body so more content fits.
   */
  density?: 'default' | 'chat' | 'compact' | 'dense'
}

/**
 * Renders markdown with markdown-it feature parity for the common demo set:
 * GFM-like tables/autolink, typographer, emoji, sub/sup, insert, mark,
 * footnotes, definition lists, abbreviations, custom containers,
 * syntax-highlighted fenced code, and Mermaid diagrams.
 */
export function Markdown({ children, className, density = 'default' }: MarkdownProps) {
  const blocks = useMemo(() => markdownToBlocks(children), [children])

  return (
    <div
      className={cn(
        'md-preview',
        density === 'chat' && 'md-preview-chat',
        density === 'compact' && 'md-preview-compact',
        density === 'dense' && 'md-preview-compact md-preview-dense',
        className
      )}
    >
      {blocks.map((block) =>
        block.type === 'mermaid' ? (
          <MarkdownMermaid key={block.key} source={block.source} />
        ) : (
          <MarkdownHtml key={block.key} html={block.html} />
        )
      )}
    </div>
  )
}

/** @deprecated Kept for API compatibility; rendering no longer uses react-markdown components. */
export const markdownComponents = {}
