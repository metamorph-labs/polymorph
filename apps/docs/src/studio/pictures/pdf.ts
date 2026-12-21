/**
 * A small PDF writer: one page for each picture, with a caption above it, and an outline that
 * lists the pages by name. It writes PDF 1.7 with the standard Helvetica faces, which every
 * reader has, so nothing is embedded but the pictures.
 *
 * A picture is red, green and blue bytes compressed with zlib's deflate, which PDF reads as
 * `FlateDecode`, so it keeps every pixel. The browser compresses it (`CompressionStream`), and no
 * library is loaded.
 *
 * The caption is drawn in Helvetica, which writes the Windows Latin characters; a character
 * outside them is drawn as a question mark. The outline and the document's title keep every
 * character, as PDF writes them in UTF-16.
 */

/** A picture's pixels: rows of red, green and blue bytes from the top, compressed with deflate. */
export interface PdfPicture {
  width: number
  height: number
  deflated: Uint8Array
}

export interface PdfPage {
  /** The page's name in the outline and its caption: the screen's name. */
  title: string
  /** A line under the title: the state, the size. */
  detail?: string
  picture: PdfPicture
  /** The size the picture is drawn at, in points: a CSS pixel of the screen is a point. */
  width: number
  height: number
}

export interface PdfDocument {
  title: string
  pages: readonly PdfPage[]
  /** When it was made; now when absent. */
  at?: Date
}

/** How tall the caption above each picture is, in points, and how far its text is from the edge. */
export const CAPTION = 56
const INSET = 24

/** Bytes compressed with zlib's deflate, as PDF's `FlateDecode` reads them. */
export async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** The characters of Windows Latin from 0x80 to 0x9F, which differ from Unicode's. */
const WIN_ANSI: Record<number, number> = {
  0x20ac: 0x80,
  0x201a: 0x82,
  0x0192: 0x83,
  0x201e: 0x84,
  0x2026: 0x85,
  0x2020: 0x86,
  0x2021: 0x87,
  0x02c6: 0x88,
  0x2030: 0x89,
  0x0160: 0x8a,
  0x2039: 0x8b,
  0x0152: 0x8c,
  0x017d: 0x8e,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95,
  0x2013: 0x96,
  0x2014: 0x97,
  0x02dc: 0x98,
  0x2122: 0x99,
  0x0161: 0x9a,
  0x203a: 0x9b,
  0x0153: 0x9c,
  0x017e: 0x9e,
  0x0178: 0x9f,
}

/** A text as a PDF literal string in Windows Latin, escaped. */
export function latinString(text: string): number[] {
  const bytes = [0x28]
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0x3f
    let byte =
      (code >= 0x20 && code < 0x7f) || (code >= 0xa0 && code <= 0xff) ? code : WIN_ANSI[code]
    if (byte === undefined) byte = 0x3f
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) bytes.push(0x5c)
    bytes.push(byte)
  }
  bytes.push(0x29)
  return bytes
}

/** A text as a PDF hex string in UTF-16 with its byte order mark: every character kept. */
export function unicodeString(text: string): string {
  let hex = 'FEFF'
  for (let at = 0; at < text.length; at++) {
    hex += text.charCodeAt(at).toString(16).toUpperCase().padStart(4, '0')
  }
  return `<${hex}>`
}

/** A number as PDF writes it: at most two decimals, never an exponent. */
const n = (value: number) => String(Math.round(value * 100) / 100)

/** A date as PDF writes it: `D:20261221093000Z`. */
const pdfDate = (at: Date) => `D:${at.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`

const encoder = new TextEncoder()

/** The document's bytes. */
export function pdfBytes(document: PdfDocument): Uint8Array<ArrayBuffer> {
  const chunks: Uint8Array[] = []
  let length = 0
  const offsets: number[] = []
  const write = (part: string | Uint8Array | number[]) => {
    const bytes =
      typeof part === 'string'
        ? encoder.encode(part)
        : part instanceof Uint8Array
          ? part
          : Uint8Array.from(part)
    chunks.push(bytes)
    length += bytes.length
  }
  const object = (id: number, body: string) => {
    offsets[id] = length
    write(`${String(id)} 0 obj\n${body}\nendobj\n`)
  }
  const stream = (id: number, dictionary: string, bytes: Uint8Array) => {
    offsets[id] = length
    write(`${String(id)} 0 obj\n<< ${dictionary} /Length ${String(bytes.length)} >>\nstream\n`)
    write(bytes)
    write('\nendstream\nendobj\n')
  }

  // The fixed objects, then four for each page: the page, its contents, its picture and its
  // entry in the outline.
  const CATALOG = 1
  const PAGES = 2
  const OUTLINES = 3
  const FONT = 4
  const BOLD = 5
  const INFO = 6
  const pageId = (index: number) => 7 + index * 4
  const count = document.pages.length

  // A comment of bytes above 127 on the second line tells a reader the file holds binary data.
  write('%PDF-1.7\n')
  write([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])

  object(
    CATALOG,
    `<< /Type /Catalog /Pages ${String(PAGES)} 0 R${
      count === 0 ? '' : ` /Outlines ${String(OUTLINES)} 0 R /PageMode /UseOutlines`
    } >>`,
  )
  const kids = document.pages.map((_, index) => `${String(pageId(index))} 0 R`).join(' ')
  object(PAGES, `<< /Type /Pages /Kids [${kids}] /Count ${String(count)} >>`)
  object(
    OUTLINES,
    count === 0
      ? '<< /Type /Outlines /Count 0 >>'
      : `<< /Type /Outlines /First ${String(pageId(0) + 3)} 0 R /Last ${String(pageId(count - 1) + 3)} 0 R /Count ${String(count)} >>`,
  )
  object(FONT, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  object(
    BOLD,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  )
  object(
    INFO,
    `<< /Title ${unicodeString(document.title)} /Producer (Polymorph Studio) /CreationDate (${pdfDate(document.at ?? new Date())}) >>`,
  )

  document.pages.forEach((page, index) => {
    const id = pageId(index)
    const [contents, picture, entry] = [id + 1, id + 2, id + 3]
    const height = page.height + CAPTION
    object(
      id,
      `<< /Type /Page /Parent ${String(PAGES)} 0 R /MediaBox [0 0 ${n(page.width)} ${n(height)}] /Resources << /Font << /F1 ${String(FONT)} 0 R /F2 ${String(BOLD)} 0 R >> /XObject << /Im1 ${String(picture)} 0 R >> >> /Contents ${String(contents)} 0 R >>`,
    )
    const text = [
      ...encoder.encode(
        `q ${n(page.width)} 0 0 ${n(page.height)} 0 0 cm /Im1 Do Q\n` +
          `0.85 G 1 w 0 ${n(page.height)} m ${n(page.width)} ${n(page.height)} l S\n` +
          `BT /F2 16 Tf 0 g ${n(INSET)} ${n(page.height + 30)} Td `,
      ),
      ...latinString(page.title),
      ...encoder.encode(' Tj ET\n'),
      ...(page.detail === undefined
        ? []
        : [
            ...encoder.encode(`BT /F1 10 Tf 0.4 g ${n(INSET)} ${n(page.height + 13)} Td `),
            ...latinString(page.detail),
            ...encoder.encode(' Tj ET\n'),
          ]),
    ]
    stream(contents, '', Uint8Array.from(text))
    stream(
      picture,
      `/Type /XObject /Subtype /Image /Width ${String(page.picture.width)} /Height ${String(page.picture.height)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode`,
      page.picture.deflated,
    )
    const links = [
      index > 0 ? `/Prev ${String(pageId(index - 1) + 3)} 0 R` : '',
      index < count - 1 ? `/Next ${String(pageId(index + 1) + 3)} 0 R` : '',
    ].filter((link) => link !== '')
    object(
      entry,
      `<< /Title ${unicodeString(page.title)} /Parent ${String(OUTLINES)} 0 R ${links.join(' ')} /Dest [${String(id)} 0 R /Fit] >>`,
    )
  })

  const size = 7 + count * 4
  const xref = length
  let table = `xref\n0 ${String(size)}\n0000000000 65535 f \n`
  for (let id = 1; id < size; id++) {
    table += `${String(offsets[id] ?? 0).padStart(10, '0')} 00000 n \n`
  }
  write(table)
  write(
    `trailer\n<< /Size ${String(size)} /Root ${String(CATALOG)} 0 R /Info ${String(INFO)} 0 R >>\nstartxref\n${String(xref)}\n%%EOF\n`,
  )

  const out = new Uint8Array(length)
  let at = 0
  for (const chunk of chunks) {
    out.set(chunk, at)
    at += chunk.length
  }
  return out
}
