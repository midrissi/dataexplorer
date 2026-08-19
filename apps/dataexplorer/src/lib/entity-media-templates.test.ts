import { describe, expect, it } from 'bun:test'
import {
  isEntityMediaAttrType,
  materializeEntityMediaFields,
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
    expect(shouldMaterializeMediaValue({ ID: 'x' })).toBe(false)
    expect(shouldMaterializeMediaValue('{{$faker.image.avatar}}')).toBe(false)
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
})
