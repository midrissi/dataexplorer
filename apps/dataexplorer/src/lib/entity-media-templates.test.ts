import { describe, expect, it } from 'bun:test'
import {
  isEntityMediaAttrType,
  isLikelyMediaFilePath,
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

    expect(result.photo).toEqual({ ID: 'id-1' })
    expect(result.docs).toEqual({ ID: 'id-2' })
    expect(result.skip).toEqual({ ID: 'keep' })
    expect(result.name).toBe('Ada')
    expect(uploaded).toEqual(['p.jpg:true', 'cat.jpg:false'])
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
})
