import { crc32 as nodeCrc32 } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import { crc32, zip } from './zip'

/**
 * The archive an export downloads as, read back as an unzipping program reads it: from the end
 * record, through the central directory, to each entry's local header and its stored bytes.
 */

const text = (value: string) => new TextEncoder().encode(value)

interface Read {
  path: string
  bytes: Uint8Array
  crc: number
  flags: number
  date: number
}

/** The entries of an archive, read from its central directory. */
function unzip(archive: Uint8Array): Read[] {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength)
  const end = archive.length - 22
  expect(view.getUint32(end, true)).toBe(0x06054b50)
  const count = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const entries: Read[] = []
  for (let index = 0; index < count; index += 1) {
    expect(view.getUint32(at, true)).toBe(0x02014b50)
    const flags = view.getUint16(at + 8, true)
    const method = view.getUint16(at + 10, true)
    const date = view.getUint16(at + 14, true)
    const crc = view.getUint32(at + 16, true)
    const size = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const extra = view.getUint16(at + 30, true)
    const comment = view.getUint16(at + 32, true)
    const local = view.getUint32(at + 42, true)
    const path = new TextDecoder().decode(archive.subarray(at + 46, at + 46 + nameLength))
    expect(method).toBe(0)
    expect(view.getUint32(local, true)).toBe(0x04034b50)
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    entries.push({ path, bytes: archive.subarray(start, start + size), crc, flags, date })
    at += 46 + nameLength + extra + comment
  }
  return entries
}

describe('zip', () => {
  it('stores each file with its path, its bytes and their CRC-32', () => {
    const files = [
      { path: 'tokens.json', bytes: text('{}\n') },
      { path: 'icons/étoile.svg', bytes: text('<svg/>') },
      { path: 'fonts/brand.woff2', bytes: new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 255]) },
      { path: 'empty.txt', bytes: new Uint8Array() },
    ]
    const entries = unzip(zip(files))
    expect(entries.map((entry) => entry.path)).toEqual(files.map((file) => file.path))
    for (const [index, entry] of entries.entries()) {
      const bytes = files[index]!.bytes
      expect([...entry.bytes]).toEqual([...bytes])
      expect(entry.crc).toBe(nodeCrc32(bytes))
      expect(entry.flags & (1 << 11)).not.toBe(0)
    }
  })

  it('makes the same archive from the same files', () => {
    const files = [{ path: 'a.txt', bytes: text('a') }]
    expect([...zip(files)]).toEqual([...zip(files)])
  })

  it('computes the CRC-32 every reader checks', () => {
    expect(crc32(text('123456789'))).toBe(0xcbf43926)
    expect(crc32(new Uint8Array())).toBe(0)
  })
})
