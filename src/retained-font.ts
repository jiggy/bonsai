import { brotliDecompressSync } from 'node:zlib'

export const embeddedWoff2 = (path: string) => /\.woff2\.base64\.txt$/i.test(path)

// WOFF2 known table indices for single CFF OpenType fonts. Exclude custom
// tables, bitmap/SVG glyphs, collections, metadata and private payloads.
const fontTables = new Set([0, 1, 2, 3, 4, 5, 6, 7, 13, 14, 19, 25, 26, 27, 28, 30, 31])
const requiredTables = [0, 1, 2, 3, 4, 5, 6, 7, 13]
const maxEncodedBytes = 4 * 1024 * 1024
const maxTableBytes = 16 * 1024 * 1024

function patchedBrotli() {
  // Bun before 1.4.4 bundles a decoder affected by CVE-2026-111497.
  const version = /^(\d+)\.(\d+)\.(\d+)$/.exec(process.versions.bun ?? '')
  if (!version) return false
  const major = Number(version[1])
  const minor = Number(version[2])
  const patch = Number(version[3])
  return major > 1 || (major === 1 && (minor > 4 || (minor === 4 && patch >= 4)))
}

function woff2Tables(font: Buffer): Map<number, Buffer> | undefined {
  if (
    font.length < 48 ||
    font.toString('latin1', 0, 8) !== 'wOF2OTTO' ||
    font.readUInt32BE(8) !== font.length ||
    font.readUInt16BE(14) !== 0 ||
    font.subarray(28, 48).some((byte) => byte !== 0)
  )
    return undefined

  const tableCount = font.readUInt16BE(12)
  if (tableCount < requiredTables.length || tableCount > fontTables.size) return undefined
  const lengths = new Map<number, number>()
  let position = 48
  let total = 0
  let sfntSize = 12 + tableCount * 16
  for (let table = 0; table < tableCount; table++) {
    // The full flags byte must be a known table index. This admits null transforms.
    const tag = font.readUInt8(position++)
    if (!fontTables.has(tag) || lengths.has(tag)) return undefined
    let length = 0
    let byte = font.readUInt8(position++)
    if (byte === 0x80) return undefined
    while (byte >= 128) {
      length = length * 128 + (byte & 127)
      if (length > maxTableBytes / 128) return undefined
      byte = font.readUInt8(position++)
    }
    length = length * 128 + byte
    total += length
    if (length === 0 || total > maxTableBytes) return undefined
    sfntSize += Math.ceil(length / 4) * 4
    lengths.set(tag, length)
  }
  const compressedLength = font.readUInt32BE(20)
  const end = position + compressedLength
  if (
    compressedLength === 0 ||
    end > font.length ||
    font.length - end > (4 - (end % 4)) % 4 ||
    font.subarray(end).some((byte) => byte !== 0) ||
    font.readUInt32BE(16) !== sfntSize ||
    !requiredTables.every((tag) => lengths.has(tag))
  )
    return undefined

  const { buffer, engine } = brotliDecompressSync(font.subarray(position, end), {
    info: true,
    maxOutputLength: total,
  }) as unknown as { buffer: Buffer; engine: { bytesWritten: number } }
  if (engine.bytesWritten !== compressedLength || buffer.length !== total) return undefined
  let offset = 0
  return new Map(
    [...lengths].map(([tag, length]) => {
      const start = offset
      offset += length
      return [tag, buffer.subarray(start, offset)]
    }),
  )
}

function cffIndexEnd(cff: Buffer, index: number) {
  // The Name and Top DICT INDEX each have one entry in this font profile.
  if (cff.readUInt16BE(index) !== 1) return 0
  const width = cff.readUInt8(index + 2)
  if (width < 1 || width > 4 || cff.readUIntBE(index + 3, width) !== 1) return 0
  const last = cff.readUIntBE(index + 3 + width, width)
  const end = index + 3 + 2 * width + last - 1
  return last > 1 && end <= cff.length ? end : 0
}

function cffFont(tables: Map<number, Buffer>) {
  const head = tables.get(1)!
  const hhea = tables.get(2)!
  const maxp = tables.get(4)!
  const cmap = tables.get(0)!
  const cff = tables.get(13)!
  const glyphs = maxp.readUInt16BE(4)
  const metrics = hhea.readUInt16BE(34)
  const mappings = cmap.readUInt16BE(2)
  const cmapDirectoryEnd = 4 + mappings * 8
  const header = cff.readUInt8(2)
  const nameIndexEnd = header >= 4 ? cffIndexEnd(cff, header) : 0
  return (
    head.length === 54 &&
    head.readUInt32BE(0) === 0x00010000 &&
    head.readUInt32BE(12) === 0x5f0f3cf5 &&
    maxp.length === 6 &&
    maxp.readUInt32BE(0) === 0x00005000 &&
    hhea.length === 36 &&
    hhea.readUInt32BE(0) === 0x00010000 &&
    metrics > 0 &&
    metrics <= glyphs &&
    tables.get(3)!.length === 2 * (metrics + glyphs) &&
    cmap.readUInt16BE(0) === 0 &&
    mappings > 0 &&
    cmapDirectoryEnd < cmap.length &&
    Array.from({ length: mappings }, (_, record) => cmap.readUInt32BE(8 + record * 8)).every(
      (offset) => offset >= cmapDirectoryEnd && offset + 2 <= cmap.length,
    ) &&
    cff.readUInt16BE(0) === 0x0100 &&
    cff.readUInt8(3) >= 1 &&
    cff.readUInt8(3) <= 4 &&
    nameIndexEnd > 0 &&
    cffIndexEnd(cff, nameIndexEnd) > 0
  )
}

/** Prove the supported passive WOFF2 structure without loading a font renderer. */
export function passiveEmbeddedFont(bytes: Buffer) {
  if (bytes.length > maxEncodedBytes || !patchedBrotli()) return false
  const text = bytes.toString('latin1')
  if (/[^\t\n\r -~]/.test(text)) return false
  const encoded = text.trim()
  const font = Buffer.from(encoded, 'base64')
  if (font.toString('base64') !== encoded) return false
  try {
    const tables = woff2Tables(font)
    return tables !== undefined && cffFont(tables)
  } catch {
    return false
  }
}
