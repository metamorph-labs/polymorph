/**
 * A still picture of the screen frame's page: an SVG document whose `foreignObject` holds a copy
 * of the page with every style, font and picture it draws written into it.
 *
 * Studio shows the picture in an `<img>` in place of a live frame. An SVG loaded as an image
 * loads nothing from outside itself, so each font file and picture is written in as a `data:`
 * address, and each stylesheet the page has is copied in as text. No canvas is drawn on, so
 * nothing taints one and no browser's canvas limits apply.
 *
 * In the picture the SVG element is the document's root, so `:root` in a sheet is read as `html`,
 * the element that carries the theme's attributes in the copy.
 */

const XHTML = 'http://www.w3.org/1999/xhtml'
const SVG = 'http://www.w3.org/2000/svg'

/** A font the frame loaded from bytes it was sent, which no stylesheet names. */
export interface SentFace {
  family: string
  bytes: Uint8Array
  weight?: string
  style?: string
}

export interface Snapshot {
  svg: string
  width: number
  height: number
}

/** Bytes as base64, in pieces, so a large file does not overflow the call stack. */
function base64(bytes: Uint8Array): string {
  let text = ''
  for (let at = 0; at < bytes.length; at += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  }
  return btoa(text)
}

/** A file as a `data:` address, or `null` when it cannot be read. */
async function dataAddress(url: string): Promise<string | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const type = response.headers.get('content-type')?.split(';')[0] ?? 'application/octet-stream'
    const bytes = new Uint8Array(await response.arrayBuffer())
    return `data:${type};base64,${base64(bytes)}`
  } catch {
    return null
  }
}

/** The addresses a `src` descriptor of a `@font-face` rule names. */
const URL_IN_CSS = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g

/** Whether a face the document holds is loaded and matches a rule's family, range and style. */
function loadedFace(rule: CSSFontFaceRule, faces: readonly FontFace[]): boolean {
  const family = rule.style.getPropertyValue('font-family').replace(/^['"]|['"]$/g, '')
  const range = rule.style.getPropertyValue('unicode-range')
  const style = rule.style.getPropertyValue('font-style') || 'normal'
  return faces.some(
    (face) =>
      face.status === 'loaded' &&
      face.family.replace(/^['"]|['"]$/g, '') === family &&
      (range === '' || face.unicodeRange.replace(/\s/g, '') === range.replace(/\s/g, '')) &&
      face.style === style,
  )
}

/**
 * Every rule the page's sheets hold, as text, with each font a face uses written in and each
 * face it does not use left out.
 */
async function sheetsText(): Promise<string> {
  const faces = [...document.fonts]
  const parts: string[] = []
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      // A sheet from another origin keeps its rules from the page.
      continue
    }
    const base = sheet.href ?? document.baseURI
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule)) {
        parts.push(rule.cssText)
        continue
      }
      if (!loadedFace(rule, faces)) continue
      let text = rule.cssText
      for (const [whole, , address] of [...text.matchAll(URL_IN_CSS)]) {
        if (address === undefined || address.startsWith('data:')) continue
        const inline = await dataAddress(new URL(address, base).href)
        text = text.replace(whole, inline === null ? 'local("")' : `url("${inline}")`)
      }
      parts.push(text)
    }
  }
  return parts.join('\n').replace(/:root\b/g, 'html')
}

/** A length in a viewport unit: `100dvh`, `50vw`. */
const VIEWPORT_LENGTH = /(?<![\w.-])(\d*\.?\d+)(d|s|l)?v(h|w|min|max)\b/g

/**
 * Rules with each viewport length written in pixels of the frame's viewport. An engine sizes the
 * viewport of an SVG drawn as an image in its own way, and a shell that is `100dvh` tall would
 * then be shorter or taller in the picture than in the frame.
 */
export function inViewport(text: string, width: number, height: number): string {
  const sides = { h: height, w: width, min: Math.min(width, height), max: Math.max(width, height) }
  // An address (a font written in as a data address) is left as it is.
  return text
    .split(/(url\([^)]*\))/)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part.replace(
            VIEWPORT_LENGTH,
            (_whole, amount: string, _kind, axis: keyof typeof sides) =>
              `${String((Number(amount) * sides[axis]) / 100)}px`,
          ),
    )
    .join('')
}

/**
 * Every element in its settled state. An SVG shown as an image starts each entrance animation at its
 * beginning, and the picture is read at once, so a chart that fades in would not be in it. This is
 * what a member draws where a person asks for reduced motion. A scrollbar is left out too: a picture
 * does not scroll.
 */
const SETTLED =
  '*,*::before,*::after{animation:none!important;transition:none!important;scrollbar-width:none!important}'

/** The type of a font file, by its first bytes. */
function fontType(bytes: Uint8Array): string {
  const tag = String.fromCharCode(...bytes.subarray(0, 4))
  if (tag === 'wOF2') return 'font/woff2'
  if (tag === 'wOFF') return 'font/woff'
  if (tag === 'OTTO') return 'font/otf'
  return 'font/ttf'
}

/** The `@font-face` rules for the faces the frame made from bytes. */
function sentFacesText(faces: readonly SentFace[]): string {
  return faces
    .map((face) => {
      const family = face.family.replace(/["\\]/g, '')
      const descriptors = [
        `font-family:"${family}"`,
        `src:url("data:${fontType(face.bytes)};base64,${base64(face.bytes)}")`,
        face.weight === undefined ? '' : `font-weight:${face.weight}`,
        face.style === undefined ? '' : `font-style:${face.style}`,
      ].filter((part) => part !== '')
      return `@font-face{${descriptors.join(';')}}`
    })
    .join('\n')
}

/**
 * Copies what a form control holds into its markup, which a copy of the DOM leaves out: the text
 * typed into a field, whether a box is ticked, which option is chosen.
 */
function keepControlState(source: Element, copy: Element): void {
  const sources = source.querySelectorAll('input, textarea, select, canvas')
  const copies = copy.querySelectorAll('input, textarea, select, canvas')
  sources.forEach((element, index) => {
    const twin = copies[index]
    if (twin === undefined) return
    if (element instanceof HTMLInputElement) {
      twin.setAttribute('value', element.value)
      if (element.checked) twin.setAttribute('checked', '')
      else twin.removeAttribute('checked')
    } else if (element instanceof HTMLTextAreaElement) {
      twin.textContent = element.value
    } else if (element instanceof HTMLSelectElement) {
      const options = twin.querySelectorAll('option')
      ;[...element.options].forEach((option, at) => {
        if (option.selected) options[at]?.setAttribute('selected', '')
        else options[at]?.removeAttribute('selected')
      })
    } else if (element instanceof HTMLCanvasElement) {
      const picture = document.createElementNS(XHTML, 'img')
      try {
        picture.setAttribute('src', element.toDataURL())
      } catch {
        return
      }
      for (const name of ['class', 'style', 'width', 'height']) {
        const value = element.getAttribute(name)
        if (value !== null) picture.setAttribute(name, value)
      }
      twin.replaceWith(picture)
    }
  })
}

/** Writes each picture the copy shows into it, as a `data:` address. */
async function keepPictures(copy: Element): Promise<void> {
  const pictures = [...copy.querySelectorAll('img, image, video[poster]')]
  await Promise.all(
    pictures.map(async (picture) => {
      const name =
        picture instanceof HTMLVideoElement
          ? 'poster'
          : picture.localName === 'image'
            ? 'href'
            : 'src'
      const address = picture.getAttribute(name)
      if (address === null || address === '' || address.startsWith('data:')) return
      picture.removeAttribute('srcset')
      const inline = await dataAddress(new URL(address, document.baseURI).href)
      if (inline !== null) picture.setAttribute(name, inline)
    }),
  )
}

/**
 * A picture of the page, as wide as the frame and as tall as the page. `faces` are the fonts the
 * frame loaded from bytes it was sent.
 */
export async function snapshot(faces: readonly SentFace[] = []): Promise<Snapshot> {
  const page = document.documentElement
  const width = page.clientWidth
  const height = Math.max(page.scrollHeight, page.clientHeight)

  const body = document.body.cloneNode(true) as HTMLElement
  keepControlState(document.body, body)
  for (const script of body.querySelectorAll('script')) script.remove()
  await keepPictures(body)

  const html = document.createElementNS(XHTML, 'html')
  for (const attribute of page.attributes) html.setAttribute(attribute.name, attribute.value)
  const head = document.createElementNS(XHTML, 'head')
  const style = document.createElementNS(XHTML, 'style')
  style.textContent = `${sentFacesText(faces)}\n${inViewport(await sheetsText(), width, page.clientHeight)}\n${SETTLED}`
  head.append(style)
  html.append(head, body)

  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`)
  const object = document.createElementNS(SVG, 'foreignObject')
  object.setAttribute('x', '0')
  object.setAttribute('y', '0')
  object.setAttribute('width', '100%')
  object.setAttribute('height', '100%')
  object.append(html)
  svg.append(object)

  return { svg: new XMLSerializer().serializeToString(svg), width, height }
}
