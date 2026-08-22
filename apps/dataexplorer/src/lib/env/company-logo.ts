/** Offline letter-mark logos for `{{$faker.company.logo}}` (Faker has no company.logo). */

export const COMPANY_LOGO_SHAPES = [
  'disc',
  'squircle',
  'hexagon',
  'pill',
  'diamond',
  'shield',
  'banner',
  'ring',
] as const

export type CompanyLogoShape = (typeof COMPANY_LOGO_SHAPES)[number]

export type CompanyLogoSpec = {
  initials: string
  fill: string
  fill2: string
  ink: string
  shape: CompanyLogoShape
}

const BRAND_FILLS = [
  '#0F766E',
  '#1D4ED8',
  '#6D28D9',
  '#BE123C',
  '#C2410C',
  '#0F172A',
  '#166534',
  '#0369A1',
  '#9F1239',
  '#B45309',
  '#115E59',
  '#1E3A8A',
  '#3F6212',
  '#7C2D12',
  '#4C1D95',
  '#0E7490',
] as const

function round(n: number): number {
  return Math.round(n * 10) / 10
}

function parseHex(color: string): { r: number; g: number; b: number } | null {
  const hex = color.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
  }
}

function toHex(r: number, g: number, b: number): string {
  const byte = (n: number) => n.toString(16).padStart(2, '0')
  return `#${byte(r)}${byte(g)}${byte(b)}`
}

/** Mix `hex` toward another color (`t` 0..1). */
export function mixHex(hex: string, toward: string, t: number): string {
  const a = parseHex(hex)
  const b = parseHex(toward)
  if (!a || !b) return hex
  const blend = (from: number, to: number) => Math.round(from + (to - from) * t)
  return toHex(blend(a.r, b.r), blend(a.g, b.g), blend(a.b, b.b))
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex)
  if (!rgb) return 0
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b)
}

export function inkForFill(fill: string): string {
  return relativeLuminance(fill) > 0.42 ? '#0F172A' : '#FFFFFF'
}

export function companyLogoInitials(name: string): string {
  const parts = name.split(/[\s,./&+-]+/).filter((part) => /[A-Za-z0-9]/.test(part))
  const letters = parts
    .slice(0, 2)
    .map((part) => (part[0] ?? '').toUpperCase())
    .filter(Boolean)
  return letters.join('') || 'C'
}

function canvasSize(shape: CompanyLogoShape): { width: number; height: number } {
  if (shape === 'pill' || shape === 'banner') return { width: 320, height: 176 }
  return { width: 256, height: 256 }
}

function hexagonPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = []
  for (let i = 0; i < 6; i++) {
    const angle = ((-90 + i * 60) * Math.PI) / 180
    pts.push(`${round(cx + r * Math.cos(angle))},${round(cy + r * Math.sin(angle))}`)
  }
  return pts.join(' ')
}

function ringPath(cx: number, cy: number, outer: number, inner: number): string {
  return `M ${round(cx - outer)} ${cy} a ${outer} ${outer} 0 1 0 ${round(outer * 2)} 0 a ${outer} ${outer} 0 1 0 ${round(-outer * 2)} 0 M ${round(cx - inner)} ${cy} a ${inner} ${inner} 0 1 1 ${round(inner * 2)} 0 a ${inner} ${inner} 0 1 1 ${round(-inner * 2)} 0`
}

function shapeMarkup(
  shape: CompanyLogoShape,
  width: number,
  height: number
): { mark: string; cx: number; cy: number } {
  const cx = width / 2
  const cy = height / 2
  const fill = 'url(#lg)'

  switch (shape) {
    case 'disc': {
      const r = Math.min(width, height) * 0.46
      return { mark: `<circle cx="${cx}" cy="${cy}" r="${round(r)}" fill="${fill}"/>`, cx, cy }
    }
    case 'squircle': {
      const inset = 18
      const size = Math.min(width, height) - inset * 2
      const x = (width - size) / 2
      const y = (height - size) / 2
      return {
        mark: `<rect x="${round(x)}" y="${round(y)}" width="${round(size)}" height="${round(size)}" rx="44" fill="${fill}"/>`,
        cx,
        cy,
      }
    }
    case 'hexagon': {
      const r = Math.min(width, height) * 0.46
      return {
        mark: `<polygon points="${hexagonPoints(cx, cy, r)}" fill="${fill}"/>`,
        cx,
        cy,
      }
    }
    case 'pill': {
      const x = 10
      const y = 22
      const w = width - 20
      const h = height - 44
      return {
        mark: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`,
        cx,
        cy,
      }
    }
    case 'diamond': {
      const r = Math.min(width, height) * 0.46
      const pts = `${cx},${round(cy - r)} ${round(cx + r)},${cy} ${cx},${round(cy + r)} ${round(cx - r)},${cy}`
      return { mark: `<polygon points="${pts}" fill="${fill}"/>`, cx, cy }
    }
    case 'shield': {
      const top = 18
      const side = 42
      const d = `M ${cx} ${top} L ${width - side} ${top + 42} V ${cy + 8} C ${width - side} ${height - 46} ${cx} ${height - 14} ${cx} ${height - 14} C ${cx} ${height - 14} ${side} ${height - 46} ${side} ${cy + 8} V ${top + 42} Z`
      return { mark: `<path d="${d}" fill="${fill}"/>`, cx, cy: height * 0.46 }
    }
    case 'banner': {
      const d = `M 18 36 L ${width - 36} 36 L ${width - 12} ${cy} L ${width - 36} ${height - 36} L 18 ${height - 36} L 42 ${cy} Z`
      return { mark: `<path d="${d}" fill="${fill}"/>`, cx: width * 0.48, cy }
    }
    case 'ring': {
      const outer = Math.min(width, height) * 0.46
      const inner = outer * 0.58
      return {
        mark: `<path fill-rule="evenodd" d="${ringPath(cx, cy, outer, inner)}" fill="${fill}"/>`,
        cx,
        cy,
      }
    }
  }
}

function fontSizeFor(
  shape: CompanyLogoShape,
  initials: string,
  width: number,
  height: number
): number {
  const min = Math.min(width, height)
  const one = initials.length === 1
  if (shape === 'pill' || shape === 'banner') return one ? height * 0.48 : height * 0.4
  if (shape === 'ring') return one ? min * 0.28 : min * 0.22
  return one ? min * 0.42 : min * 0.32
}

/** Deterministic SVG — initials sit on the optical center (`dy` offsets cap-height). */
export function renderCompanyLogoSvg(spec: CompanyLogoSpec): string {
  const initials = spec.initials.replace(/[^A-Z0-9]/g, '').slice(0, 2) || 'C'
  const { width, height } = canvasSize(spec.shape)
  const { mark, cx, cy } = shapeMarkup(spec.shape, width, height)
  const fontSize = round(fontSizeFor(spec.shape, initials, width, height))
  const tracking = initials.length === 2 ? '-0.05em' : '0'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${spec.fill}"/><stop offset="1" stop-color="${spec.fill2}"/></linearGradient></defs>${mark}<text x="${round(cx)}" y="${round(cy)}" text-anchor="middle" dy="0.36em" font-family="ui-sans-serif,system-ui,sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="${tracking}" fill="${spec.ink}">${initials}</text></svg>`
}

function toAsciiBase64(text: string): string {
  if (typeof btoa === 'function') return btoa(text)
  return Buffer.from(text, 'utf8').toString('base64')
}

export function companyLogoDataUriFromSpec(spec: CompanyLogoSpec): string {
  return `data:image/svg+xml;base64,${toAsciiBase64(renderCompanyLogoSvg(spec))}`
}

type FakerLike = {
  company: { name: () => string }
  helpers: { arrayElement: <T>(items: ReadonlyArray<T> | T[]) => T }
}

/** Build a random letter-mark using the shared env Faker instance. */
export function generateCompanyLogoDataUri(faker: FakerLike): string {
  const fill = faker.helpers.arrayElement(BRAND_FILLS)
  const fill2 = mixHex(fill, '#020617', 0.28)
  return companyLogoDataUriFromSpec({
    initials: companyLogoInitials(faker.company.name()),
    fill,
    fill2,
    ink: inkForFill(fill),
    shape: faker.helpers.arrayElement(COMPANY_LOGO_SHAPES),
  })
}
