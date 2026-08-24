import { beforeEach, describe, expect, it } from 'bun:test'
import { ALL_CONSOLE_FILTERS } from '~/lib/console-filter'
import { MAX_CONSOLE_ENTRIES, useConsoleStore } from '~/store/console'
import { useSettingsStore } from '~/store/settings'
import { consoleService } from './console'
import { flushConsoleLogQueue, resetConsoleLogQueueForTests } from './console-log-queue'

describe('consoleService', () => {
  beforeEach(() => {
    resetConsoleLogQueueForTests()
    useConsoleStore.setState({
      entries: [],
      filters: ALL_CONSOLE_FILTERS,
      showDecodedUrls: false,
      errorCount: 0,
      warnCount: 0,
    })
  })

  it('keeps object messages and additional arguments structured', () => {
    const message = { event: 'loaded', count: 3 }
    const details = { source: 'catalog' }

    consoleService.info(message, details, 42)
    flushConsoleLogQueue()

    const [entry] = useConsoleStore.getState().entries
    expect(entry.level).toBe('info')
    expect(entry.message).toBe(message)
    expect(entry.args).toEqual([details, 42])
  })

  it('clears entries and updates the filter', () => {
    consoleService.warn('warning')
    flushConsoleLogQueue()
    useConsoleStore.getState().setFilters(['warn'])
    expect(useConsoleStore.getState().filters).toEqual(['warn'])

    consoleService.clear()
    expect(useConsoleStore.getState().entries).toEqual([])
  })

  it('removes a single entry by id', () => {
    consoleService.log('keep')
    consoleService.warn('drop')
    flushConsoleLogQueue()
    const entries = useConsoleStore.getState().entries
    expect(entries).toHaveLength(2)
    const dropId = entries.find((entry) => entry.message === 'drop')?.id
    expect(dropId).toBeDefined()
    if (dropId) useConsoleStore.getState().remove(dropId)
    expect(useConsoleStore.getState().entries.map((entry) => entry.message)).toEqual(['keep'])
  })

  it('caps the in-memory log buffer', () => {
    useSettingsStore.getState().setConsoleLimit(MAX_CONSOLE_ENTRIES)
    for (let index = 0; index <= MAX_CONSOLE_ENTRIES; index += 1) {
      consoleService.log(index)
    }
    flushConsoleLogQueue()

    const entries = useConsoleStore.getState().entries
    expect(entries).toHaveLength(MAX_CONSOLE_ENTRIES)
    expect(entries[0]?.message).toBe(1)
  })

  it('records trusted-file I/O start and settle', () => {
    const id = consoleService.fileStart({ method: 'READ', path: '/tmp/photos/a.csv' })
    consoleService.fileUpdate(id, {
      pending: false,
      durationMs: 8,
      sizeBytes: 128,
      mime: 'text/csv',
    })
    flushConsoleLogQueue()

    const [entry] = useConsoleStore.getState().entries
    expect(entry.level).toBe('file')
    expect(entry.file?.method).toBe('READ')
    expect(entry.file?.pending).toBe(false)
    expect(entry.file?.sizeBytes).toBe(128)
    expect(entry.message).toBe('READ /tmp/photos/a.csv')
  })
})
