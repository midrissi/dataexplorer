import { describe, expect, test } from 'bun:test'
import { generatePersonPortraitDataUri, renderPersonPortraitSvg } from './person-portrait'

const fakerStub = {
  helpers: {
    arrayElement: <T>(items: ReadonlyArray<T> | T[]) => items[0] as T,
  },
  number: { int: () => 2 },
}

describe('person portrait', () => {
  test('renders gender-tinted SVG data URIs without HTTP', () => {
    const female = generatePersonPortraitDataUri(fakerStub, 'female')
    const male = generatePersonPortraitDataUri(fakerStub, 'male')
    expect(female.startsWith('data:image/svg+xml;base64,')).toBe(true)
    expect(male.startsWith('data:image/svg+xml;base64,')).toBe(true)
    expect(atob(female.split(',')[1] ?? '')).toContain('data-gender="female"')
    expect(atob(male.split(',')[1] ?? '')).toContain('data-gender="male"')
    expect(female).not.toBe(male)
  })

  test('svg marks include gender', () => {
    expect(renderPersonPortraitSvg({ gender: 'female', fill: '#BE185D', hair: 1 })).toContain(
      'data-gender="female"'
    )
  })
})
