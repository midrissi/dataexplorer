import type { ExtensionContext, ProcessRunResult } from '@4d/ide-extension-api'
import { shouldLogOutput } from '@4d/ide-host'
import { formatGitArgsForLog, truncateGitStream } from './git-output-format'
import { EXT_ID } from './manifest'

export type GitCommandLogPayload = {
  program: string
  args: string[]
  cwd: string
  exitCode: number
  durationMs: number
  stdout: string
  stderr: string
}

/** Log a completed git process when verbosity is verbose/trace. */
export function logGitCommand(
  output: ExtensionContext['output'],
  entry: {
    program: string
    args: string[]
    cwd: string
    result: ProcessRunResult
    durationMs: number
  }
): void {
  if (!shouldLogOutput(EXT_ID, 'rpc')) return

  const channel = output.createOutputChannel('Git')
  const failed = entry.result.exitCode !== 0
  const summary = failed
    ? `git ${formatGitArgsForLog(entry.args)}  ✗ exit ${entry.result.exitCode}`
    : `git ${formatGitArgsForLog(entry.args)}`

  const payload: GitCommandLogPayload = {
    program: entry.program,
    args: entry.args,
    cwd: entry.cwd,
    exitCode: entry.result.exitCode,
    durationMs: entry.durationMs,
    stdout: truncateGitStream(entry.result.stdout),
    stderr: truncateGitStream(entry.result.stderr),
  }

  channel.appendLine(summary, failed ? 'error' : 'out', payload)

  if (shouldLogOutput(EXT_ID, 'raw')) {
    channel.show()
  }
}

/** High-level Git Output lines (info verbosity). Skipped when every command is already logged. */
export function logGitEvent(output: ExtensionContext['output'], line: string): void {
  if (!shouldLogOutput(EXT_ID, 'event')) return
  if (shouldLogOutput(EXT_ID, 'rpc')) return
  const kind = /failed|error|✗/i.test(line) ? 'error' : 'event'
  output.createOutputChannel('Git').appendLine(line, kind)
}
