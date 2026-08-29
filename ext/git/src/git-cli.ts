import type { ExtensionContext, ProcessRunResult } from '@4d/ide-extension-api'
import { logGitCommand } from './git-output-log'

export class GitCliError extends Error {
  readonly result: ProcessRunResult
  constructor(message: string, result: ProcessRunResult) {
    super(message)
    this.name = 'GitCliError'
    this.result = result
  }
}

export type GitRunner = {
  run(args: string[], options?: { cwd?: string; timeoutMs?: number }): Promise<ProcessRunResult>
}

export function createGitRunner(
  ctx: ExtensionContext,
  getProgram: () => string,
  getCwd: () => string | null
): GitRunner {
  return {
    async run(args, options) {
      const cwd = options?.cwd ?? getCwd()
      if (!cwd) {
        throw new Error('No Git repository')
      }
      const program = getProgram()
      const started = performance.now()
      const result = await ctx.process.run({
        program,
        args,
        cwd,
        timeoutMs: options?.timeoutMs,
      })
      logGitCommand(ctx.output, {
        program,
        args,
        cwd,
        result,
        durationMs: Math.round(performance.now() - started),
      })
      return result
    },
  }
}

export async function gitExec(
  runner: GitRunner,
  args: string[],
  options?: { cwd?: string; timeoutMs?: number; allowFailure?: boolean }
): Promise<ProcessRunResult> {
  const result = await runner.run(args, options)
  if (result.exitCode !== 0 && !options?.allowFailure) {
    const detail = (result.stderr || result.stdout).trim() || `exit ${result.exitCode}`
    throw new GitCliError(`git ${args[0] ?? ''} failed: ${detail}`, result)
  }
  return result
}

export async function gitText(
  runner: GitRunner,
  args: string[],
  options?: { cwd?: string; timeoutMs?: number; allowFailure?: boolean }
): Promise<string> {
  const result = await gitExec(runner, args, options)
  return result.stdout.replace(/\n$/, '')
}
