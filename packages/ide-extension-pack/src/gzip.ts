/** Gzip helpers — browser CompressionStream or Bun.gzipSync / gunzipSync. */

export async function gzipCompress(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream !== 'undefined') {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  const bunGzip = (globalThis as { Bun?: { gzipSync?: (b: Uint8Array) => Uint8Array } }).Bun
    ?.gzipSync
  if (typeof bunGzip === 'function') {
    return bunGzip(bytes)
  }
  throw new Error('gzip compression is not available in this environment')
}

export async function gzipDecompress(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([bytes as BlobPart])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  const bunGunzip = (globalThis as { Bun?: { gunzipSync?: (b: Uint8Array) => Uint8Array } }).Bun
    ?.gunzipSync
  if (typeof bunGunzip === 'function') {
    return bunGunzip(bytes)
  }
  throw new Error('gzip decompression is not available in this environment')
}

/** True when bytes look like a gzip stream (magic 1f 8b). */
export function isGzipBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b
}
