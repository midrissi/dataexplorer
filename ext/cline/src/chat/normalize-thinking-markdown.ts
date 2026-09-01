/**
 * Thinking streams often glue section titles onto the previous sentence:
 * `...possibilities!**Proposing actions**` → break into separate markdown blocks.
 */
export function normalizeThinkingMarkdown(text: string): string {
  // Bold phrases that look like section titles (capitalized, not a short inline word).
  const title = '\\*\\*[A-Z][^\\*\\n]{8,}?\\*\\*'
  return (
    text
      // Glued to prior text with no whitespace: `end!**Title**`
      .replace(new RegExp(`([^\\s\\n])(${title})`, 'g'), '$1\n\n$2')
      // Single newline before a title → blank line so markdown starts a new block
      .replace(new RegExp(`([^\\n])\\n(${title})`, 'g'), '$1\n\n$2')
      .replace(new RegExp(`(${title})\\n([^\\n*#])`, 'g'), '$1\n\n$2')
      .replace(/([^\s\n])(#{1,6}\s+\S)/g, '$1\n\n$2')
      .replace(/([^\n])\n(#{1,6}\s+\S)/g, '$1\n\n$2')
  )
}
