import { describe, expect, test } from 'bun:test'
import { expandGlobBraces, matchGlob } from './match-glob'

describe('matchGlob', () => {
  test('matches simple and double-star patterns', () => {
    expect(matchGlob('**/*.png', 'Sources/Images/a.png')).toBe(true)
    expect(matchGlob('**/*.png', 'a.png')).toBe(true)
    expect(matchGlob('**/*.png', 'Sources/Images/a.jpg')).toBe(false)
    expect(matchGlob('Sources/TableForms/**', 'Sources/TableForms/1/form.png')).toBe(true)
    expect(matchGlob('Sources/TableForms/**', 'Sources/TableForms')).toBe(true)
  })

  test('expands brace alternatives', () => {
    expect(expandGlobBraces('**/*.{png,jpg}')).toEqual(['**/*.png', '**/*.jpg'])
    expect(matchGlob('**/*.{png,jpg,gif}', 'Images/a.PNG')).toBe(true)
    expect(matchGlob('**/*.{csv,tsv}', 'data/report.tsv')).toBe(true)
    expect(matchGlob('**/*.{csv,tsv}', 'data/report.txt')).toBe(false)
  })
})
