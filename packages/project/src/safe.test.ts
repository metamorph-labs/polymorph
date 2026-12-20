import { describe, expect, it } from 'vitest'

import { ICON, PNG, seeded } from './project.fixture'
import {
  LIMITS,
  readableSize,
  sanitiseSvg,
  sizeFault,
  sniff,
  SVG_MAX_DEPTH,
  SVG_MAX_ELEMENTS,
  type SvgResult,
} from './safe'

/**
 * What comes in from outside, written to break the page that shows it: SVG that runs, fetches
 * or links, and files too large or not what they say they are. Modelled on the run-time core's
 * hostile documents (`packages/screen/src/hostile.test.ts`).
 */

const SVG = (inside: string, attributes = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"${attributes}>${inside}</svg>`

const clean = (source: string): Extract<SvgResult, { ok: true }> => {
  const result = sanitiseSvg(source)
  if (!result.ok) throw new Error(result.fault)
  return result
}

/** Every way a script, a handler or an outside address can be written into an SVG. */
const HOSTILE: Record<string, string> = {
  script: SVG('<script>alert(1)</script><path d="M0 0"/>'),
  'script in a namespace': SVG(
    '<svg:script xmlns:svg="http://www.w3.org/2000/svg">alert(1)</svg:script>',
  ),
  handler: SVG('<path d="M0 0" onclick="alert(1)"/>', ' onload="alert(1)"'),
  'handler in capitals': SVG('<path d="M0 0" OnMouseOver="alert(1)"/>'),
  'foreign object': SVG(
    '<foreignObject><iframe src="https://example.com"></iframe></foreignObject>',
  ),
  'outside use': SVG('<use href="https://example.com/sprite.svg#a"/>'),
  'script address': SVG('<use xlink:href="javascript:alert(1)"/>'),
  'escaped script address': SVG('<use href="&#106;avascript:alert(1)"/>'),
  'spaced script address': SVG('<use href=" java\tscript:alert(1)"/>'),
  link: SVG('<a href="javascript:alert(1)"><path d="M0 0"/></a>'),
  'outside paint': SVG('<path d="M0 0" fill="url(https://example.com/x.svg#g)"/>'),
  'data paint': SVG('<path d="M0 0" fill="url(data:image/svg+xml;base64,AAAA)"/>'),
  'style that loads': SVG('<path d="M0 0" style="fill: url(https://example.com/a)"/>'),
  'style that runs': SVG('<path d="M0 0" style="width: expression(alert(1))"/>'),
  'escaped style': SVG('<path d="M0 0" style="background: u\\72l(https://example.com/a)"/>'),
  'style element': SVG('<style>@import url(https://example.com/a.css);</style>'),
  image: SVG('<image href="https://example.com/track.png"/>'),
  animation: SVG('<a><animate attributeName="href" to="javascript:alert(1)"/></a>'),
  'set element': SVG('<set attributeName="onmouseover" to="alert(1)"/>'),
  'feImage filter': SVG('<filter><feImage href="https://example.com/a.png"/></filter>'),
  'entities in a document type': `<!DOCTYPE svg [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;">]>${SVG('<title>x</title>')}`,
  'processing instruction': `<?xml-stylesheet href="https://example.com/a.css"?>${SVG('<path d="M0 0"/>')}`,
  cdata: SVG('<![CDATA[<script>alert(1)</script>]]><path d="M0 0"/>'),
  'other namespace': SVG('<path d="M0 0"/>', ' xmlns:xlink="https://example.com/not-xlink"'),
}

describe('an SVG with everything that runs, fetches or links taken out', () => {
  for (const [name, source] of Object.entries(HOSTILE)) {
    it(`takes out ${name}`, () => {
      const result = clean(source)
      expect(result.removed.length).toBeGreaterThan(0)
      const lower = result.text.toLowerCase()
      for (const word of [
        '<script',
        'onload',
        'onclick',
        'onmouse',
        'javascript',
        'https:',
        'data:',
        'expression',
        '<foreignobject',
        '<style',
        '<a ',
        '<a>',
        '<animate',
        '<set',
        '<image',
        '<feimage',
        '<!',
        '<?',
        '\\',
      ]) {
        expect(lower, word).not.toContain(word)
      }
      // What is written is in the form the sanitiser writes, so a second pass takes nothing out.
      expect(clean(result.text)).toEqual({ ok: true, text: result.text, removed: [] })
    })
  }

  it('keeps a drawing whole: references inside the file, gradients, clips and text', () => {
    const source = SVG(
      '<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#000"/></linearGradient>' +
        '<clipPath id="c"><rect width="24" height="24" rx="4"/></clipPath><symbol id="s"><path d="M1 1"/></symbol></defs>' +
        '<g clip-path="url(#c)" fill="url(&quot;#g&quot;)" style="opacity: 0.5"><use href="#s" xlink:href="#s"/>' +
        '<title>Arrow &amp; line</title><text x="1" y="2">a &lt; b</text></g>',
      ' xmlns:xlink="http://www.w3.org/1999/xlink" role="img" aria-label="Arrow"',
    )
    const result = clean(source)
    expect(result.removed).toEqual([])
    expect(result.text).toBe(source.replace('&quot;#g&quot;', '&quot;#g&quot;'))
    expect(clean(ICON)).toEqual({ ok: true, text: ICON, removed: [] })
  })

  it('writes one form, whatever quoting and spacing the source used', () => {
    const result = clean(
      `<?xml version="1.0"?>\n<svg xmlns='http://www.w3.org/2000/svg'  viewBox = '0 0 1 1' ><path d='M0 0' /></svg>`,
    )
    expect(result.text).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0"/></svg>',
    )
    expect(result.removed).toEqual([])
  })

  it('says what it took out, each thing once', () => {
    expect(clean(SVG('<script/><script/><path d="M0 0" onclick="a()"/>')).removed).toEqual([
      'the element `script`',
      'the attribute `onclick` on `path`',
    ])
  })
})

describe('an SVG that is refused', () => {
  const refused: Record<string, string> = {
    'no root': '',
    'text only': 'hello',
    'another root': '<html><body/></html>',
    'two roots': `${SVG('')}${SVG('')}`,
    'text outside': `${SVG('')} trailing`,
    'unclosed element': '<svg><g></svg>',
    'unclosed document': '<svg><g>',
    'stray close': '<svg></g></svg>',
    'unquoted attribute': '<svg width=24></svg>',
    'attribute without value': '<svg hidden></svg>',
    'repeated attribute': '<svg width="1" width="2"></svg>',
    'less-than in a value': '<svg aria-label="a<b"></svg>',
    'unknown entity': '<svg><title>&nbsp;</title></svg>',
    'bare ampersand': '<svg><title>a & b</title></svg>',
    'control character reference': '<svg><title>&#1;</title></svg>',
    'unclosed comment': '<svg><!-- </svg>',
    'unclosed tag': '<svg',
    'nameless tag': '<svg>< path/></svg>',
  }
  for (const [name, source] of Object.entries(refused)) {
    it(`refuses ${name}`, () => {
      expect(sanitiseSvg(source).ok).toBe(false)
    })
  }

  it('refuses nesting past the limit and more elements than the limit', () => {
    const deep = `${'<g>'.repeat(SVG_MAX_DEPTH)}${'</g>'.repeat(SVG_MAX_DEPTH)}`
    expect(sanitiseSvg(SVG(deep))).toEqual({
      ok: false,
      fault: `the SVG nests deeper than ${SVG_MAX_DEPTH} elements`,
    })
    expect(sanitiseSvg(SVG('<path d="M0 0"/>'.repeat(SVG_MAX_ELEMENTS)))).toEqual({
      ok: false,
      fault: `the SVG holds more than ${SVG_MAX_ELEMENTS} elements`,
    })
  })

  it('never throws, for any text', () => {
    const random = seeded(17)
    const pieces = [
      '<',
      '>',
      '/',
      '"',
      "'",
      '=',
      '&',
      ';',
      '#',
      'svg',
      'g',
      'path',
      ' ',
      'on',
      'x',
      '<!--',
      '-->',
      '<![CDATA[',
      ']]>',
      '<?',
      '?>',
      '<!DOCTYPE',
      '[',
      ']',
    ]
    for (let run = 0; run < 2000; run += 1) {
      const bytes = random(new Uint8Array(40))
      const source = [...bytes].map((byte) => pieces[byte % pieces.length]).join('')
      expect(() => sanitiseSvg(source)).not.toThrow()
      const result = sanitiseSvg(source)
      if (result.ok)
        expect(sanitiseSvg(result.text)).toEqual({ ok: true, text: result.text, removed: [] })
    }
  })
})

describe('what a file is, and how large it may be', () => {
  it('reads a file’s type from its first bytes', () => {
    const bytes = (text: string) => new Uint8Array([...text].map((char) => char.charCodeAt(0)))
    expect(sniff(PNG)).toBe('png')
    expect(sniff(bytes('wOF2....'))).toBe('woff2')
    expect(sniff(bytes('wOFF....'))).toBe('woff')
    expect(sniff(bytes('OTTO'))).toBe('otf')
    expect(sniff(new Uint8Array([0, 1, 0, 0]))).toBe('ttf')
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg')
    expect(sniff(bytes('GIF89a'))).toBe('gif')
    expect(sniff(bytes('RIFF\x00\x00\x00\x00WEBP'))).toBe('webp')
    expect(sniff(bytes('\x00\x00\x00\x1cftypavif'))).toBe('avif')
    expect(sniff(new TextEncoder().encode(`\uFEFF  <?xml version="1.0"?>${ICON}`))).toBe('svg')
    expect(sniff(bytes('<html>'))).toBeNull()
    expect(sniff(new Uint8Array())).toBeNull()
  })

  it('names the limit a size is over', () => {
    expect(sizeFault('font', LIMITS.font)).toBeNull()
    expect(sizeFault('font', LIMITS.font + 1)).toBe(
      'a font may be at most 2 MB, and this one is 2 MB (2097153 bytes)',
    )
    expect(sizeFault('image', 6 * 1024 * 1024)).toBe(
      'an image may be at most 5 MB, and this one is 6 MB',
    )
    expect(sizeFault('link', 40 * 1024)).toBe(
      'a link’s payload may be at most 32 KB, and this one is 40 KB',
    )
    expect(readableSize(512)).toBe('512 bytes')
  })
})
