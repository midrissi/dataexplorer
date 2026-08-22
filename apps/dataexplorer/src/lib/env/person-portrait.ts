/** Offline portrait marks for `{{$faker.image.personPortrait}}` (no CDN fetch). */

const FEMALE_FILLS = ['#BE185D', '#9D174D', '#A21CAF', '#7C3AED', '#DB2777'] as const
const MALE_FILLS = ['#1D4ED8', '#0369A1', '#0F766E', '#1E3A8A', '#334155'] as const

type FakerLike = {
  helpers: { arrayElement: <T>(items: ReadonlyArray<T> | T[]) => T }
  number: { int: (opts: { min: number; max: number }) => number }
}

function round(n: number): number {
  return Math.round(n * 10) / 10
}

function toAsciiBase64(text: string): string {
  if (typeof btoa === 'function') return btoa(text)
  return Buffer.from(text, 'utf8').toString('base64')
}

export function renderPersonPortraitSvg(spec: {
  gender: 'female' | 'male'
  fill: string
  hair: number
}): string {
  const cx = 64
  const cy = 58
  const hair =
    spec.gender === 'female'
      ? `<ellipse cx="64" cy="${round(40 + spec.hair)}" rx="38" ry="28" fill="${spec.fill}"/>`
      : `<rect x="28" y="${round(22 + spec.hair)}" width="72" height="22" rx="8" fill="${spec.fill}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" data-gender="${spec.gender}"><rect width="128" height="128" rx="24" fill="#F1F5F9"/><circle cx="${cx}" cy="${cy}" r="28" fill="#FDE68A"/>${hair}<circle cx="54" cy="56" r="3.2" fill="#0F172A"/><circle cx="74" cy="56" r="3.2" fill="#0F172A"/><path d="M54 72 Q64 80 74 72" fill="none" stroke="#0F172A" stroke-width="2.4" stroke-linecap="round"/><path d="M36 118 Q64 92 92 118" fill="${spec.fill}"/></svg>`
}

export function generatePersonPortraitDataUri(
  faker: FakerLike,
  gender?: 'female' | 'male'
): string {
  const sex = gender ?? faker.helpers.arrayElement(['female', 'male'] as const)
  const fill = faker.helpers.arrayElement(sex === 'female' ? FEMALE_FILLS : MALE_FILLS)
  const hair = faker.number.int({ min: 0, max: 6 })
  const svg = renderPersonPortraitSvg({ gender: sex, fill, hair })
  return `data:image/svg+xml;base64,${toAsciiBase64(svg)}`
}
