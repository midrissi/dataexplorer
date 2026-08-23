import { beforeEach, describe, expect, it } from 'bun:test'
import { consoleService } from '~/lib/console'
import { flushConsoleLogQueue, resetConsoleLogQueueForTests } from '~/lib/console-log-queue'
import { useConsoleStore } from '~/store/console'
import { useSettingsStore } from '~/store/settings'

describe('console log queue', () => {
  beforeEach(() => {
    resetConsoleLogQueueForTests()
    useConsoleStore.setState({ entries: [], filter: 'all', errorCount: 0, warnCount: 0 })
    useSettingsStore.setState({ logNetwork: true, logFilesystem: true, logConsole: true })
  })

  it('does not append synchronously; coalesces start+update into one finished row', () => {
    const id = consoleService.fileStart({ method: 'READ', path: '/photos/a.jpg' })
    expect(useConsoleStore.getState().entries).toHaveLength(0)

    consoleService.fileUpdate(id, { pending: false, durationMs: 12, sizeBytes: 4096 })
    expect(useConsoleStore.getState().entries).toHaveLength(0)

    flushConsoleLogQueue()
    const [entry] = useConsoleStore.getState().entries
    expect(entry.level).toBe('file')
    expect(entry.file?.pending).toBe(false)
    expect(entry.file?.durationMs).toBe(12)
    expect(entry.file?.sizeBytes).toBe(4096)
  })

  it('skips filesystem rows when logFilesystem is off', () => {
    useSettingsStore.setState({ logFilesystem: false })
    const id = consoleService.fileStart({ method: 'READ', path: '/photos/a.jpg' })
    consoleService.fileUpdate(id, { pending: false, durationMs: 1 })
    flushConsoleLogQueue()
    expect(useConsoleStore.getState().entries).toHaveLength(0)
  })

  it('skips console messages when logConsole is off', () => {
    useSettingsStore.setState({ logConsole: false })
    consoleService.warn('hidden')
    flushConsoleLogQueue()
    expect(useConsoleStore.getState().entries).toHaveLength(0)
  })

  it('maintains running error and warn counts', () => {
    consoleService.error('boom')
    consoleService.warn('careful')
    flushConsoleLogQueue()
    expect(useConsoleStore.getState().errorCount).toBe(1)
    expect(useConsoleStore.getState().warnCount).toBe(1)
  })
})
