import { useEffect, useState } from 'react'

function prefersDarkTheme(): boolean {
  if (typeof document === 'undefined') return false
  const root = document.documentElement
  if (root.classList.contains('dark')) return true
  if (root.classList.contains('light')) return false
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

function removeMermaidArtifacts(id: string) {
  document.getElementById(`d${id}`)?.remove()
  document.getElementById(id)?.remove()
}

let mermaidSeq = 0

/** Lazy-rendered mermaid diagram; SVG is kept in React state so parent re-renders cannot revert to source. */
export function MarkdownMermaid({ source }: { source: string }) {
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const id = `mdmmd${++mermaidSeq}`

    void (async () => {
      try {
        const mermaid = (await import('mermaid')).default
        if (cancelled) return
        // Mermaid v13 draws SVG labels in core (htmlLabels / flowchart.htmlLabels removed).
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: prefersDarkTheme() ? 'dark' : 'neutral',
          fontFamily: 'inherit',
          flowchart: {
            useMaxWidth: true,
          },
        })
        const { svg: next } = await mermaid.render(id, source)
        removeMermaidArtifacts(id)
        if (cancelled) return
        setError(null)
        setSvg(next)
      } catch (err) {
        removeMermaidArtifacts(id)
        if (cancelled) return
        setSvg(null)
        setError(err instanceof Error ? err.message : String(err))
      }
    })()

    return () => {
      cancelled = true
      removeMermaidArtifacts(id)
    }
  }, [source])

  if (svg) {
    return (
      <div
        className="md-mermaid md-mermaid-ready"
        role="img"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG is produced by mermaid under securityLevel strict
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    )
  }

  if (error) {
    return (
      <div className="md-mermaid md-mermaid-error" role="alert">
        <p className="md-mermaid-error-msg">Mermaid: {error}</p>
        <pre className="md-mermaid-fallback">{source}</pre>
      </div>
    )
  }

  return (
    <div className="md-mermaid md-mermaid-loading" aria-busy="true">
      <span className="sr-only">Rendering diagram</span>
      <div className="md-mermaid-skeleton" />
    </div>
  )
}
