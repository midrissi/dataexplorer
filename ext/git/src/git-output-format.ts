const MAX_STREAM_CHARS = 64_000

export function truncateGitStream(text: string, maxChars = MAX_STREAM_CHARS): string {
  if (text.length <= maxChars) return text
  return `${text.slice(0, maxChars)}\n… truncated (${text.length - maxChars} more chars)`
}

export function formatGitArgsForLog(args: string[]): string {
  return args.map((arg) => (/[\s"'$`\\]/.test(arg) ? JSON.stringify(arg) : arg)).join(' ')
}
