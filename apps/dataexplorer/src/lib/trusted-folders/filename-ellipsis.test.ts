import { describe, expect, it } from 'bun:test'
import { ellipsizeMiddle, estimatedCharsPerLine, wrapFilenameTwoLines } from './filename-ellipsis'

describe('estimatedCharsPerLine', () => {
  it('returns a fallback for empty metrics', () => {
    expect(estimatedCharsPerLine(0, 12)).toBe(8)
    expect(estimatedCharsPerLine(80, 0)).toBe(8)
  })

  it('estimates from width and font size', () => {
    expect(estimatedCharsPerLine(84, 12, 0.6)).toBe(11)
  })
})

describe('ellipsizeMiddle', () => {
  it('returns short strings unchanged', () => {
    expect(ellipsizeMiddle('car.png', 20)).toBe('car.png')
  })

  it('keeps the start and the extension side', () => {
    expect(ellipsizeMiddle('4T011055Z-001.tgz', 15)).toBe('4T0110…-001.tgz')
  })
})

describe('wrapFilenameTwoLines', () => {
  it('leaves names that fit on two lines alone', () => {
    expect(wrapFilenameTwoLines('car.png', 12)).toBe('car.png')
    expect(wrapFilenameTwoLines('shutterstock_62.png', 12)).toBe('shutterstock_62.png')
  })

  it('puts overflow on a second line with a middle ellipsis', () => {
    const name = 'takeout-20230704T011055Z-001.tgz'
    expect(wrapFilenameTwoLines(name, 15)).toBe('takeout-2023070\n4T0110…-001.tgz')
  })
})
