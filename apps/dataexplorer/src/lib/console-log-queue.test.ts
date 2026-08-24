import { beforeEach, describe, expect, it } from 'bun:test'
import { consoleService } from '~/lib/console'
import { ALL_CONSOLE_FILTERS } from '~/lib/console-filter'
import { flushConsoleLogQueue, resetConsoleLogQueueForTests } from '~/lib/console-log-queue'
import { setActiveConsoleLimit } from '~/lib/log-retention'
import { registerTrustedFolderFsAPI } from '~/lib/trusted-folders/fs-api'
import {
  readTrustedFileBytesCached,
  resetTrustedFileReadCacheForTests,
} from '~/lib/trusted-folders/read-cache'
import { useConsoleStore } from '~/store/console'
import { useSettingsStore } from '~/store/settings'

describe('console log queue', () => {
  beforeEach(() => {
    resetConsoleLogQueueForTests()
    useConsoleStore.setState({
      entries: [],
      filters: ALL_CONSOLE_FILTERS,
      errorCount: 0,
      warnCount: 0,
    })
    useSettingsStore.setState({
      logNetwork: true,
      logFilesystem: true,
      logConsole: true,
      consoleLimit: 50,
    })
    setActiveConsoleLimit(50)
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

  it('keeps network rows when the console limit is 0 (unlimited)', () => {
    setActiveConsoleLimit(0)
    const id = consoleService.networkStart({
      method: 'GET',
      url: 'https://example.test/rest',
      requestHeaders: {},
    })
    consoleService.networkUpdate(id, { pending: false, status: 200, durationMs: 8 })
    flushConsoleLogQueue()
    expect(useConsoleStore.getState().entries).toHaveLength(1)
    expect(useConsoleStore.getState().entries[0]?.network?.url).toBe('https://example.test/rest')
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

  it('does not log trusted-folder READs when log is false', async () => {
    resetTrustedFileReadCacheForTests()
    let reads = 0
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async () => {
        reads += 1
        return { name: 'a.jpg', bytes: new Uint8Array([1]), mime: 'image/jpeg' }
      },
    })
    await readTrustedFileBytesCached('/tmp/a.jpg', { log: false })
    flushConsoleLogQueue()
    expect(useConsoleStore.getState().entries).toHaveLength(0)
    await readTrustedFileBytesCached('/tmp/a.jpg', { log: false })
    expect(reads).toBe(1)
    registerTrustedFolderFsAPI(null)
    resetTrustedFileReadCacheForTests()
  })
})
