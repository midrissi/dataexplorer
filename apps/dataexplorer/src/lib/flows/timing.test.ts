import { describe, expect, test } from 'bun:test'
import {
  buildTimingReport,
  buildTimingSnapshot,
  formatDurationMs,
  isFlowTimingLogData,
} from './timing'

describe('formatDurationMs', () => {
  test('formats ms and seconds', () => {
    expect(formatDurationMs(12)).toBe('12ms')
    expect(formatDurationMs(1500)).toBe('1.50s')
    expect(formatDurationMs(12_500)).toBe('12.5s')
  })
})

describe('buildTimingReport', () => {
  test('lists completed blocks and total with emoji markers', () => {
    const snapshot = buildTimingSnapshot({
      runStartedAt: 1000,
      now: 2500,
      nodes: [
        {
          id: 'a',
          name: 'Start',
          type: 'manual',
          status: 'done',
          startedAt: 1000,
          endedAt: 1005,
        },
        {
          id: 'b',
          name: 'Query',
          type: 'query',
          status: 'done',
          startedAt: 1005,
          endedAt: 2000,
        },
        {
          id: 'c',
          name: 'Later',
          type: 'log',
          status: 'pending',
        },
      ],
    })

    const report = buildTimingReport(snapshot, { title: 'Timeline' })
    expect(report.totalMs).toBe(1500)
    expect(report.rows).toHaveLength(2)
    expect(report.text).toContain('⏱ Timeline · 1.50s total')
    expect(report.text).toContain('Start')
    expect(report.text).toContain('Query')
    expect(report.text).not.toContain('Later')
    expect(report.rows[1]?.percent).toBeGreaterThan(50)
    expect(isFlowTimingLogData(report.logData)).toBe(true)
    expect(report.logData.text).toContain('⏱')
    expect(report.logData.text).toContain('✓')
  })

  test('sort by duration descending', () => {
    const snapshot = buildTimingSnapshot({
      runStartedAt: 0,
      now: 100,
      nodes: [
        { id: 'a', name: 'Fast', type: 'log', status: 'done', startedAt: 0, endedAt: 10 },
        { id: 'b', name: 'Slow', type: 'query', status: 'done', startedAt: 0, endedAt: 90 },
      ],
    })
    const report = buildTimingReport(snapshot, { sort: 'duration' })
    expect(report.rows[0]?.name).toBe('Slow')
    expect(report.rows[1]?.name).toBe('Fast')
  })
})
