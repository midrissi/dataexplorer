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
  it('keeps short names on one line and wraps at the line width', () => {
    expect(wrapFilenameTwoLines('car.png', 12)).toBe('car.png')
    expect(wrapFilenameTwoLines('shutterstock_62.png', 12)).toBe('shutterstock\n_62.png')
  })

  it('keeps the extension on the second line instead of splitting it', () => {
    expect(wrapFilenameTwoLines('MTk0NDcuanBn.jpg', 15)).toBe('MTk0NDcuanBn\n.jpg')
  })

  it('puts overflow on a second line with a middle ellipsis', () => {
    const name = 'takeout-20230704T011055Z-001.tgz'
    expect(wrapFilenameTwoLines(name, 15)).toBe('takeout-2023070\n4T0110…-001.tgz')
  })
})
