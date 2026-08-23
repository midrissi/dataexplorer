import { consoleService } from '~/lib/console'
import { isLogFilesystemEnabled } from '~/lib/console-log-queue'
import type { FileIoDetails, FileIoMethod } from '~/store/console'
import { splitTrustedIoDisplay } from './io-display'

let suppressFileIoLog = 0

export function isTrustedFileIoLogSuppressed(): boolean {
  return suppressFileIoLog > 0
}

/** Skip Console rows for background polls / fingerprint checks (not user-facing I/O). */
export async function withoutTrustedFileIoLog<T>(run: () => Promise<T>): Promise<T> {
  suppressFileIoLog += 1
  try {
    return await run()
  } finally {
    suppressFileIoLog -= 1
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/** Log a trusted-folder filesystem call in the app Console (same timeline as HTTP). */
export async function withTrustedFileIoLog<T>(
  method: FileIoMethod,
  path: string,
  run: () => Promise<T>,
  summarize?: (value: T) => Pick<FileIoDetails, 'sizeBytes' | 'itemCount' | 'mime'>
): Promise<T> {
  if (suppressFileIoLog > 0) return run()
  if (!isLogFilesystemEnabled()) return run()
  const display = splitTrustedIoDisplay(path)
  const started =
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now()
  const id = consoleService.fileStart({
    method,
    path: display.path,
    folder: display.folder || undefined,
    absolutePath: path,
  })
  try {
    const value = await run()
    const extra = summarize?.(value) ?? {}
    const ended =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now()
    consoleService.fileUpdate(id, {
      pending: false,
      durationMs: Math.max(0, Math.round(ended - started)),
      ...extra,
    })
    return value
  } catch (err) {
    const ended =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now()
    consoleService.fileUpdate(id, {
      pending: false,
      durationMs: Math.max(0, Math.round(ended - started)),
      error: errorMessage(err),
    })
    throw err
  }
}
