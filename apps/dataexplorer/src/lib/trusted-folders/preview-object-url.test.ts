import { afterAll, afterEach, beforeAll, describe, expect, it, mock } from 'bun:test'
import {
  loadPreviewObjectUrl,
  peekPreviewObjectUrl,
  releasePreviewObjectUrl,
  resetPreviewObjectUrlCache,
  retainPreviewObjectUrl,
} from './preview-object-url'

const createObjectURL = mock((blob: Blob) => `blob:${(blob as File).name ?? 'x'}`)
const revokeObjectURL = mock((_url: string) => {})

describe('preview object url cache', () => {
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL

  beforeAll(() => {
    URL.createObjectURL = createObjectURL as typeof URL.createObjectURL
    URL.revokeObjectURL = revokeObjectURL as typeof URL.revokeObjectURL
  })

  afterAll(() => {
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
  })

  afterEach(() => {
    resetPreviewObjectUrlCache()
    createObjectURL.mockClear()
    revokeObjectURL.mockClear()
  })

  function blob(name: string) {
    return new File([name], name, { type: 'image/png' })
  }

  it('reuses a loaded url and dedupes in-flight reads', async () => {
    let loads = 0
    const loader = async () => {
      loads += 1
      return blob('car.png')
    }
    const first = loadPreviewObjectUrl('/tmp/car.png', loader)
    const second = loadPreviewObjectUrl('/tmp/car.png', loader)
    expect(await first).toBe(await second)
    expect(loads).toBe(1)
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(peekPreviewObjectUrl('/tmp/car.png')).toBe('blob:car.png')
  })

  it('keeps the url across a strict-mode unmount/remount', async () => {
    const url = await loadPreviewObjectUrl('/tmp/car.png', async () => blob('car.png'))
    retainPreviewObjectUrl('/tmp/car.png')
    releasePreviewObjectUrl('/tmp/car.png')
    retainPreviewObjectUrl('/tmp/car.png')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(peekPreviewObjectUrl('/tmp/car.png')).toBe(url)
    expect(revokeObjectURL).not.toHaveBeenCalled()
  })

  it('revokes after the last subscriber is gone', async () => {
    const url = await loadPreviewObjectUrl('/tmp/car.png', async () => blob('car.png'))
    retainPreviewObjectUrl('/tmp/car.png')
    releasePreviewObjectUrl('/tmp/car.png')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(peekPreviewObjectUrl('/tmp/car.png')).toBeNull()
    expect(revokeObjectURL).toHaveBeenCalledWith(url)
  })
})
