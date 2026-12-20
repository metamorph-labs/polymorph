/**
 * A ZIP archive of files, stored without compression: what Studio downloads when a person exports
 * a project's design and keeps it in no folder. Every operating system opens one.
 *
 * Each entry carries the CRC-32 of its bytes and the same date, the earliest the format can write,
 * so the same files make the same archive. A name is written in UTF-8, which the archive says
 * with the general-purpose flag's bit 11.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let byte = 0; byte < 256; byte += 1) {
    let crc = byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
    table[byte] = crc >>> 0
  }
  return table
})()

/** The CRC-32 of bytes, as ZIP and PNG compute it. */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] as number) ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/** 1 January 1980, midnight, as an MS-DOS date and time. */
const DOS_DATE = (0 << 9) | (1 << 5) | 1
const DOS_TIME = 0
/** The names are UTF-8. */
const UTF8 = 1 << 11
/** Version 2.0 of the format, which stored entries need. */
const VERSION = 20

/** The most an archive written without the format's 64-bit extension may hold. */
const MAX_ENTRIES = 0xffff
const MAX_SIZE = 0xffffffff

/** One file of an archive: its path, with `/` between folders, and its bytes. */
export interface ZipEntry {
  path: string
  bytes: Uint8Array
}

/** An archive of the entries, in the order given. */
export function zip(entries: readonly ZipEntry[]): Uint8Array<ArrayBuffer> {
  if (entries.length > MAX_ENTRIES) throw new Error('an archive holds at most 65535 files')
  const encoder = new TextEncoder()
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const entry of entries) {
    const name = encoder.encode(entry.path)
    const size = entry.bytes.length
    if (size > MAX_SIZE || offset > MAX_SIZE) throw new Error('an archive is at most 4 GB')
    const crc = crc32(entry.bytes)

    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, VERSION, true)
    local.setUint16(6, UTF8, true)
    local.setUint16(8, 0, true) // stored
    local.setUint16(10, DOS_TIME, true)
    local.setUint16(12, DOS_DATE, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, size, true)
    local.setUint32(22, size, true)
    local.setUint16(26, name.length, true)
    local.setUint16(28, 0, true)
    parts.push(new Uint8Array(local.buffer), name, entry.bytes)

    const record = new DataView(new ArrayBuffer(46))
    record.setUint32(0, 0x02014b50, true)
    record.setUint16(4, VERSION, true)
    record.setUint16(6, VERSION, true)
    record.setUint16(8, UTF8, true)
    record.setUint16(10, 0, true)
    record.setUint16(12, DOS_TIME, true)
    record.setUint16(14, DOS_DATE, true)
    record.setUint32(16, crc, true)
    record.setUint32(20, size, true)
    record.setUint32(24, size, true)
    record.setUint16(28, name.length, true)
    record.setUint16(30, 0, true)
    record.setUint16(32, 0, true)
    record.setUint16(34, 0, true)
    record.setUint16(36, 0, true)
    record.setUint32(38, 0, true)
    record.setUint32(42, offset, true)
    central.push(new Uint8Array(record.buffer), name)

    offset += 30 + name.length + size
  }
  const directorySize = central.reduce((total, part) => total + part.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(4, 0, true)
  end.setUint16(6, 0, true)
  end.setUint16(8, entries.length, true)
  end.setUint16(10, entries.length, true)
  end.setUint32(12, directorySize, true)
  end.setUint32(16, offset, true)
  end.setUint16(20, 0, true)

  const all = [...parts, ...central, new Uint8Array(end.buffer)]
  const out = new Uint8Array(all.reduce((total, part) => total + part.length, 0))
  let at = 0
  for (const part of all) {
    out.set(part, at)
    at += part.length
  }
  return out
}
