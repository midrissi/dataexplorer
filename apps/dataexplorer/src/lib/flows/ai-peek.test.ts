import { describe, expect, it } from 'bun:test'
import { peekCsvText } from './ai-peek'

describe('peekCsvText', () => {
  it('returns headers and truncates rows', () => {
    const lines = ['a,b', '1,2', '3,4', '5,6', '7,8', '9,10', '11,12']
    const peeked = peekCsvText(lines.join('\n'), { maxRows: 5 })
    expect(peeked).toEqual({
      headers: ['a', 'b'],
      rows: [
        ['1', '2'],
        ['3', '4'],
        ['5', '6'],
        ['7', '8'],
        ['9', '10'],
      ],
      truncatedRows: true,
      truncatedBytes: false,
    })
  })

  it('marks truncatedBytes when requested', () => {
    const peeked = peekCsvText('x,y\n1,2', { truncatedBytes: true })
    expect(peeked?.truncatedBytes).toBe(true)
    expect(peeked?.truncatedRows).toBe(false)
  })
})
