import { describe, expect, it } from 'bun:test'
import {
  isEntityMediaAttrType,
  isLikelyMediaFilePath,
  materializeEntitiesMediaFields,
  materializeEntityMediaFields,
  rewriteResourcePathToFilesTemplate,
  shouldMaterializeMediaValue,
} from './entity-media-templates'

describe('entity media templates', () => {
  it('detects image/blob attributes and materializable strings', () => {
    expect(isEntityMediaAttrType('image')).toBe(true)
    expect(isEntityMediaAttrType('blob')).toBe(true)
    expect(isEntityMediaAttrType('string')).toBe(false)
    expect(shouldMaterializeMediaValue('https://cdn.example/a.png')).toBe(true)
    expect(shouldMaterializeMediaValue('{{$files.photos}}')).toBe(true)
    expect(shouldMaterializeMediaValue('{{$files.photos/cat.jpg}}')).toBe(true)
    expect(shouldMaterializeMediaValue('/RESOURCES/dataInit/cars-transparent/Yellow/a.png')).toBe(
      true
    )
    expect(shouldMaterializeMediaValue({ ID: 'x' })).toBe(false)
    expect(shouldMaterializeMediaValue('{{$faker.image.avatar}}')).toBe(false)
    expect(shouldMaterializeMediaValue('data:image/svg+xml;base64,PHN2Zz4=')).toBe(true)
  })

  it('rewrites /RESOURCES/{alias}/… to $files templates', () => {
    expect(rewriteResourcePathToFilesTemplate('/RESOURCES/dataInit/cars/a.png')).toBe(
      '{{$files.dataInit/cars/a.png}}'
    )
    expect(rewriteResourcePathToFilesTemplate('https://x/a.png')).toBeNull()
    expect(isLikelyMediaFilePath('/RESOURCES/dataInit/a.png')).toBe(true)
    expect(isLikelyMediaFilePath('relative/a.png')).toBe(true)
    expect(isLikelyMediaFilePath('https://x/a.png')).toBe(false)
  })

  it('uploads faker URLs and $files templates, leaving other values alone', async () => {
    const uploaded: string[] = []
    const file = new File(['bytes'], 'cat.jpg', { type: 'image/jpeg' })
    const result = await materializeEntityMediaFields(
      {
        photo: 'https://images.example/p.jpg',
        docs: '{{$files.inbox/a.pdf}}',
        name: 'Ada',
        skip: { ID: 'keep' },
      },
      [
        { name: 'photo', type: 'image' },
        { name: 'docs', type: 'blob' },
        { name: 'name', type: 'string' },
        { name: 'skip', type: 'image' },
      ],
      {
        uploadFile: async (next, isImage) => {
          uploaded.push(`${next.name}:${isImage}`)
          return { ID: `id-${uploaded.length}` }
        },
        resolveFile: async () => file,
        fetchUrl: async () =>
          new Response(new Blob(['img'], { type: 'image/jpeg' }), { status: 200 }),
      }
    )

    expect(result.skip).toEqual({ ID: 'keep' })
    expect(result.name).toBe('Ada')
    expect([...uploaded].sort()).toEqual(['cat.jpg:false', 'p.jpg:true'])
    expect(result.photo).toEqual({ ID: expect.stringMatching(/^id-[12]$/) })
    expect(result.docs).toEqual({ ID: expect.stringMatching(/^id-[12]$/) })
    expect(result.photo).not.toEqual(result.docs)
  })

  it('uploads data:image URIs without fetching', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
    const uri = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`
    let fetched = 0
    const uploaded: File[] = []
    const result = await materializeEntityMediaFields(
      { logo: uri },
      [{ name: 'logo', type: 'image' }],
      {
        uploadFile: async (file) => {
          uploaded.push(file)
          return { ID: 'logo-1' }
        },
        fetchUrl: async () => {
          fetched += 1
          return new Response('nope', { status: 500 })
        },
      }
    )
    expect(fetched).toBe(0)
    expect(uploaded[0]?.name).toBe('templated-media.svg')
    expect(uploaded[0]?.type).toBe('image/svg+xml')
    expect(result.logo).toEqual({ ID: 'logo-1' })
  })

  it('uploads /RESOURCES paths via $files rewrite, omits missing files', async () => {
    const resolved: string[] = []
    const ok = await materializeEntityMediaFields(
      { photo: '/RESOURCES/dataInit/cars/a.png', label: 'Climo' },
      [
        { name: 'photo', type: 'image' },
        { name: 'label', type: 'string' },
      ],
      {
        uploadFile: async () => ({ ID: 'up-1' }),
        resolveFile: async (template) => {
          resolved.push(template)
          return new File(['x'], 'a.png', { type: 'image/png' })
        },
      }
    )
    expect(resolved).toEqual(['{{$files.dataInit/cars/a.png}}'])
    expect(ok.photo).toEqual({ ID: 'up-1' })
    expect(ok.label).toBe('Climo')

    const missing = await materializeEntityMediaFields(
      { photo: '/RESOURCES/dataInit/missing.png' },
      [{ name: 'photo', type: 'image' }],
      {
        uploadFile: async () => ({ ID: 'nope' }),
        resolveFile: async () => {
          throw new Error('not found')
        },
      }
    )
    expect(missing.photo).toBeUndefined()
    expect('photo' in missing).toBe(false)
  })

  it('omits plain path strings that REST cannot assign to picture attrs', async () => {
    const result = await materializeEntityMediaFields(
      { photo: 'cars/local-only.png' },
      [{ name: 'photo', type: 'image' }],
      {
        uploadFile: async () => ({ ID: 'x' }),
      }
    )
    expect('photo' in result).toBe(false)
  })

  it('uploads once per entity even when sources match (4D refs are single-use)', async () => {
    let uploads = 0
    let resolves = 0
    const rows = await materializeEntitiesMediaFields(
      [
        { photo: '/RESOURCES/dataInit/Colors/1.jpg', n: 1 },
        { photo: '/RESOURCES/dataInit/Colors/1.jpg', n: 2 },
        { photo: '/RESOURCES/dataInit/Colors/2.jpg', n: 3 },
      ],
      [{ name: 'photo', type: 'image' }],
      {
        concurrency: 2,
        resolveFile: async (template) => {
          resolves += 1
          return new File(['x'], template, { type: 'image/jpeg' })
        },
        uploadFile: async () => {
          uploads += 1
          return { ID: `up-${uploads}` }
        },
      }
    )
    expect(uploads).toBe(3)
    expect(resolves).toBe(2)
    const ids = rows.map((r) => (r.photo as { ID: string }).ID)
    expect(new Set(ids).size).toBe(3)
    expect(ids.every((id) => /^up-\d+$/.test(id))).toBe(true)
  })

  it('resolves random $files globs once per entity (not once per generate chunk)', async () => {
    let resolves = 0
    const rows = await materializeEntitiesMediaFields(
      [
        { photo: '{{$files.dataInit/*faces/**.jpg}}' },
        { photo: '{{$files.dataInit/*faces/**.jpg}}' },
        { photo: '{{$files.photos}}' },
      ],
      [{ name: 'photo', type: 'image' }],
      {
        resolveFile: async () => {
          resolves += 1
          return new File([String(resolves)], `face-${resolves}.jpg`, { type: 'image/jpeg' })
        },
        uploadFile: async (file) => ({ ID: file.name }),
      }
    )
    expect(resolves).toBe(3)
    expect(rows.map((r) => (r.photo as { ID: string }).ID)).toEqual([
      'face-1.jpg',
      'face-2.jpg',
      'face-3.jpg',
    ])
  })

  it('uploads distinct sources with bounded concurrency', async () => {
    let maxInFlight = 0
    let inFlight = 0
    const entities = Array.from({ length: 6 }, (_, i) => ({
      photo: `/RESOURCES/dataInit/Colors/${i + 1}.jpg`,
    }))
    await materializeEntitiesMediaFields(entities, [{ name: 'photo', type: 'image' }], {
      concurrency: 3,
      resolveFile: async (template) => new File(['x'], template, { type: 'image/jpeg' }),
      uploadFile: async () => {
        inFlight += 1
        maxInFlight = Math.max(maxInFlight, inFlight)
        await new Promise((r) => setTimeout(r, 30))
        inFlight -= 1
        return { ID: 'ok' }
      },
    })
    expect(maxInFlight).toBeGreaterThan(1)
    expect(maxInFlight).toBeLessThanOrEqual(3)
  })
})
