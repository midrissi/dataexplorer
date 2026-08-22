import { describe, expect, it } from 'bun:test'
import {
  COMPANY_LOGO_SHAPES,
  companyLogoDataUriFromSpec,
  companyLogoInitials,
  inkForFill,
  mixHex,
  relativeLuminance,
  renderCompanyLogoSvg,
} from './company-logo'

describe('companyLogoInitials', () => {
  it('takes the first letter of the first two words', () => {
    expect(companyLogoInitials('Globex Manufacturing')).toBe('GM')
    expect(companyLogoInitials('Acme')).toBe('A')
    expect(companyLogoInitials('foo-bar')).toBe('FB')
    expect(companyLogoInitials('')).toBe('C')
  })
})

describe('renderCompanyLogoSvg', () => {
  it('optically centers initials on the mark (not a baseline y hack)', () => {
    const svg = renderCompanyLogoSvg({
      initials: 'GM',
      fill: '#0F766E',
      fill2: '#115E59',
      ink: '#FFFFFF',
      shape: 'disc',
    })
    expect(svg).toContain('text-anchor="middle"')
    expect(svg).toContain('dy="0.36em"')
    expect(svg).toMatch(/<text x="128" y="128"/)
    expect(svg).toContain('>GM</text>')
    expect(svg).toContain('<circle')
    expect(svg).not.toContain('width="256" height="256"><rect width="256"')
  })

  it('uses landscape canvases for pill and banner', () => {
    const pill = renderCompanyLogoSvg({
      initials: 'AB',
      fill: '#1D4ED8',
      fill2: '#1E3A8A',
      ink: '#FFFFFF',
      shape: 'pill',
    })
    const banner = renderCompanyLogoSvg({
      initials: 'AB',
      fill: '#BE123C',
      fill2: '#9F1239',
      ink: '#FFFFFF',
      shape: 'banner',
    })
    expect(pill).toContain('width="320" height="176"')
    expect(pill).toContain('<rect')
    expect(banner).toContain('width="320" height="176"')
    expect(banner).toContain('<path')
  })

  it('emits a distinct mark for every shape', () => {
    const tags = COMPANY_LOGO_SHAPES.map((shape) => {
      const svg = renderCompanyLogoSvg({
        initials: 'Q',
        fill: '#0F172A',
        fill2: '#020617',
        ink: '#FFFFFF',
        shape,
      })
      if (svg.includes('<circle')) return 'circle'
      if (svg.includes('<polygon')) return 'polygon'
      if (svg.includes('fill-rule="evenodd"')) return 'ring'
      if (svg.includes('<path')) return 'path'
      if (svg.includes('<rect')) return 'rect'
      return 'other'
    })
    expect(new Set(tags).size).toBeGreaterThanOrEqual(4)
    expect(tags).toContain('circle')
    expect(tags).toContain('polygon')
    expect(tags).toContain('ring')
  })

  it('strips unsafe initials', () => {
    const svg = renderCompanyLogoSvg({
      initials: '<x>',
      fill: '#166534',
      fill2: '#14532D',
      ink: '#FFFFFF',
      shape: 'hexagon',
    })
    expect(svg).not.toContain('<x>')
    expect(svg).toContain('>C</text>')
  })
})

describe('logo color helpers', () => {
  it('picks dark ink on light fills and white on dark fills', () => {
    expect(inkForFill('#F8FAFC')).toBe('#0F172A')
    expect(inkForFill('#0F172A')).toBe('#FFFFFF')
    expect(relativeLuminance('#FFFFFF')).toBeGreaterThan(relativeLuminance('#000000'))
  })

  it('mixes toward a darker stop for the gradient', () => {
    expect(mixHex('#1D4ED8', '#020617', 0.28).toLowerCase()).not.toBe('#1d4ed8')
  })

  it('encodes a data URI', () => {
    const uri = companyLogoDataUriFromSpec({
      initials: 'Z',
      fill: '#0369A1',
      fill2: '#0E7490',
      ink: '#FFFFFF',
      shape: 'shield',
    })
    expect(uri).toMatch(/^data:image\/svg\+xml;base64,/)
  })
})
