import { describe, expect, it } from 'vitest'

import {
  FRAME_LIMITS,
  FRAME_PROTOCOL,
  readFrameMessage,
  readParentMessage,
  type DrawMessage,
} from './protocol'

/**
 * The messages between Studio and a screen frame: each side takes a message only as the protocol
 * writes it, and says why it refuses one.
 */

const LOOK = {
  pairing: { system: 'plain', palette: 'neutral' },
  themeCSS: '[data-system="plain"][data-palette="neutral"] { --pm-x: 0 }',
  fonts: [{ family: 'Geist Variable' }],
  mode: 'light',
} as const

const DRAW: DrawMessage = {
  protocol: FRAME_PROTOCOL,
  kind: 'draw',
  id: 1,
  ...LOOK,
  fonts: [...LOOK.fonts],
  screen: { spec: 'polymorph-screen/1', name: 'Inbox', root: { component: 'Text' } },
  blocks: { blk_help0000: { root: { component: 'Text', children: ['Help'] } } },
  assets: { ast_logo0000: { type: 'image/png', bytes: new Uint8Array([0x89, 0x50]) } },
  dir: 'rtl',
  state: 'st_empty000',
}

const refusal = (read: ReturnType<typeof readParentMessage>) =>
  'refusal' in read ? read.refusal : null

describe('what a frame takes from Studio', () => {
  it('takes a draw whole, with its bytes', () => {
    const read = readParentMessage(structuredClone(DRAW))
    expect(read).toEqual({ message: DRAW })
  })

  it('takes a patch, a snapshot and a read', () => {
    expect(readParentMessage({ protocol: FRAME_PROTOCOL, kind: 'patch', id: 2, ...LOOK })).toEqual({
      message: { protocol: FRAME_PROTOCOL, kind: 'patch', id: 2, ...LOOK },
    })
    expect(readParentMessage({ protocol: FRAME_PROTOCOL, kind: 'snapshot', id: 3 })).toEqual({
      message: { protocol: FRAME_PROTOCOL, kind: 'snapshot', id: 3 },
    })
    expect(
      readParentMessage({
        protocol: FRAME_PROTOCOL,
        kind: 'read',
        id: 4,
        properties: ['--pm-radius-control', 'border-radius'],
        element: 'n_button00',
      }),
    ).toEqual({
      message: {
        protocol: FRAME_PROTOCOL,
        kind: 'read',
        id: 4,
        properties: ['--pm-radius-control', 'border-radius'],
        element: 'n_button00',
      },
    })
  })

  it('refuses another version of the protocol, and says both', () => {
    expect(refusal(readParentMessage({ ...DRAW, protocol: 2 }))).toBe(
      `the message speaks protocol 2, and this side speaks ${String(FRAME_PROTOCOL)}`,
    )
  })

  it('takes an edit of an element’s text, and refuses one with no text or no element', () => {
    const edit = {
      protocol: FRAME_PROTOCOL,
      kind: 'edit',
      id: 7,
      element: 'n_button00',
      text: 'Sign in',
      multiline: false,
    } as const
    expect(readParentMessage(edit)).toEqual({ message: edit })
    expect(refusal(readParentMessage({ ...edit, element: '' }))).toBe('`element` is a lasting id')
    expect(refusal(readParentMessage({ ...edit, text: 'x'.repeat(FRAME_LIMITS.text + 1) }))).toBe(
      '`text` is the text to edit, of at most 10,000 characters',
    )
    expect(refusal(readParentMessage({ ...edit, multiline: 'no' }))).toBe(
      '`multiline` says whether a new line is allowed',
    )
  })

  it('refuses what is no message, a kind it does not take and a message with no id', () => {
    expect(refusal(readParentMessage('draw'))).toBe('a message is an object')
    expect(refusal(readParentMessage([DRAW]))).toBe('a message is an object')
    expect(refusal(readParentMessage({ ...DRAW, kind: 'eval' }))).toBe(
      'a frame takes draw, patch, snapshot, read and edit, and not eval',
    )
    expect(refusal(readParentMessage({ ...DRAW, id: -1 }))).toBe(
      'a message carries an id: a whole number, zero or more',
    )
  })

  it('refuses a field of the wrong shape, and names it', () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ mode: 'dim' }, '`mode` is light or dark'],
      [{ dir: 'ttb' }, '`dir` is ltr or rtl'],
      [{ screen: 'Inbox' }, '`screen` is a screen spec'],
      [
        { pairing: { system: 'Plain', palette: 'neutral' } },
        '`pairing.system` is a name in kebab case',
      ],
      [{ themeCSS: 7 }, '`themeCSS` is a theme sheet of at most 2 MB'],
      [{ fonts: [{ family: '' }] }, '`fonts[0].family` names a family'],
      [{ fonts: [{ family: 'X', bytes: [1, 2] }] }, '`fonts[0].bytes` is bytes'],
      [
        { fonts: [{ family: 'X', weight: 'bold' }] },
        '`fonts[0].weight` is a weight or a range of weights',
      ],
      [{ blocks: { blk_x: { root: 'Text' } } }, '`blocks.blk_x` is a block with a root'],
      [
        { assets: { ast_x: { type: 'text/html', bytes: new Uint8Array() } } },
        '`assets.ast_x.type` is an image or font type',
      ],
      [{ state: '' }, '`state` is the id of a state'],
      [{ data: [] }, '`data` is an object of values by input name'],
    ]
    for (const [change, words] of cases) {
      expect(refusal(readParentMessage({ ...DRAW, ...change }))).toBe(words)
    }
  })

  it('refuses a property name a computed style does not take', () => {
    expect(
      refusal(
        readParentMessage({ protocol: FRAME_PROTOCOL, kind: 'read', id: 5, properties: ['a;b'] }),
      ),
    ).toBe('`properties` is a list of at most 64 property names')
  })

  it('refuses a file larger than its kind may be', () => {
    const icon = { type: 'image/svg+xml', bytes: new Uint8Array(FRAME_LIMITS.icon + 1) }
    expect(refusal(readParentMessage({ ...DRAW, assets: { ast_icon0000: icon } }))).toBe(
      '`assets.ast_icon0000` is larger than a image/svg+xml may be',
    )
    const font = { family: 'Brand', bytes: new Uint8Array(FRAME_LIMITS.font + 1) }
    expect(refusal(readParentMessage({ ...DRAW, fonts: [font] }))).toBe(
      '`fonts[0]` is larger than a font may be',
    )
  })

  it('keeps the id of a message it refuses, so Studio knows which', () => {
    expect(readParentMessage({ ...DRAW, id: 9, mode: 'dim' })).toEqual({
      refusal: '`mode` is light or dark',
      id: 9,
    })
  })

  it('reads a field only as the object’s own', () => {
    const inherited = Object.create({ dir: 'ltr' }) as Record<string, unknown>
    Object.assign(inherited, { ...DRAW })
    delete inherited['dir']
    expect(refusal(readParentMessage(inherited))).toBe('`dir` is ltr or rtl')
  })
})

describe('what Studio takes from a frame', () => {
  it('takes each message a frame says', () => {
    const messages = [
      { protocol: FRAME_PROTOCOL, kind: 'ready' },
      {
        protocol: FRAME_PROTOCOL,
        kind: 'drawn',
        id: 1,
        width: 390,
        height: 1200,
        layout: { n_root0000: { x: 0, y: 0, width: 390, height: 1200 } },
      },
      { protocol: FRAME_PROTOCOL, kind: 'patched', id: 2, width: 390, height: 1200, layout: {} },
      { protocol: FRAME_PROTOCOL, kind: 'layout', id: 2, width: 390, height: 1300, layout: {} },
      { protocol: FRAME_PROTOCOL, kind: 'edited', id: 5, text: 'Sign up' },
      { protocol: FRAME_PROTOCOL, kind: 'edited', id: 6, text: null },
      {
        protocol: FRAME_PROTOCOL,
        kind: 'faults',
        id: 1,
        faults: [{ path: '$.root', message: 'unknown', component: 'Fancy' }],
      },
      { protocol: FRAME_PROTOCOL, kind: 'snapshot', id: 3, svg: '<svg/>', width: 390, height: 1 },
      { protocol: FRAME_PROTOCOL, kind: 'values', id: 4, values: { '--pm-x': '0' } },
      { protocol: FRAME_PROTOCOL, kind: 'refused', id: null, reason: 'no' },
    ]
    for (const message of messages) expect(readFrameMessage(message)).toEqual({ message })
  })

  it('refuses a rectangle that is not one, a picture that is no SVG and a value that is no text', () => {
    const drawn = { protocol: FRAME_PROTOCOL, kind: 'drawn', id: 1, width: 1, height: 1 }
    expect(
      readFrameMessage({ ...drawn, layout: { a: { x: 0, y: 0, width: -1, height: 1 } } }),
    ).toEqual({
      refusal: '`layout.a` has a finite place and a size',
      id: 1,
    })
    expect(
      readFrameMessage({
        protocol: FRAME_PROTOCOL,
        kind: 'snapshot',
        id: 2,
        svg: '<img>',
        width: 1,
        height: 1,
      }),
    ).toEqual({ refusal: '`svg` is an SVG document', id: 2 })
    expect(
      readFrameMessage({ protocol: FRAME_PROTOCOL, kind: 'values', id: 3, values: { a: 1 } }),
    ).toEqual({ refusal: '`values` is an object of texts by property', id: 3 })
    expect(readFrameMessage({ protocol: FRAME_PROTOCOL, kind: 'edited', id: 4, text: 3 })).toEqual({
      refusal: '`text` is the edited text, of at most 10,000 characters, or null',
      id: 4,
    })
  })

  it('refuses a kind a frame does not say', () => {
    expect(readFrameMessage({ protocol: FRAME_PROTOCOL, kind: 'draw', id: 1 })).toEqual({
      refusal:
        'a frame says ready, drawn, patched, layout, faults, snapshot, values, edited and refused, and not draw',
      id: 1,
    })
  })
})

describe('the views a frame is sent and the text it says does not fit', () => {
  const VIEWS = {
    vision: 'tritanopia',
    textSize: 200,
    reducedMotion: true,
    forcedColors: false,
    language: 'thai',
  } as const

  it('takes views with a draw and with a patch, and leaves a frame that is sent none as it was', () => {
    expect(readParentMessage({ ...structuredClone(DRAW), views: VIEWS })).toEqual({
      message: { ...DRAW, views: VIEWS },
    })
    const patch = { protocol: FRAME_PROTOCOL, kind: 'patch', id: 2, ...LOOK, views: VIEWS }
    expect(readParentMessage(patch)).toEqual({ message: patch })
    const read = readParentMessage(structuredClone(DRAW))
    expect('message' in read && 'views' in read.message).toBe(false)
  })

  it('passes over a view it does not know, so a newer Studio can still draw in it', () => {
    expect(
      readParentMessage({ ...structuredClone(DRAW), views: { vision: 'protanopia', zoom: 3 } }),
    ).toEqual({ message: { ...DRAW, views: { vision: 'protanopia' } } })
  })

  it('refuses a view of the wrong shape, and names it', () => {
    const refused = (views: unknown) =>
      refusal(readParentMessage({ ...structuredClone(DRAW), views }))
    expect(refused('thai')).toBe('`views` is an object of views')
    expect(refused({ vision: 'red' })).toBe(
      '`views.vision` is one of protanopia, deuteranopia, tritanopia, achromatopsia',
    )
    expect(refused({ textSize: 150.5 })).toBe(
      '`views.textSize` is a whole percentage from 100 to 400',
    )
    expect(refused({ textSize: 1000 })).toBe(
      '`views.textSize` is a whole percentage from 100 to 400',
    )
    expect(refused({ reducedMotion: 'yes' })).toBe('`views.reducedMotion` is true or false')
    expect(refused({ language: 'klingon' })).toBe('`views.language` is one of longer, thai')
  })

  it('takes the text a frame says does not fit, and refuses a list of the wrong shape', () => {
    const fit = [
      {
        kind: 'cut',
        element: 'n_title000',
        text: 'Account',
        rect: { x: 1, y: 2, width: 3, height: 4 },
      },
      { kind: 'sideways', text: '', rect: { x: 0, y: 0, width: 500, height: 844 } },
    ]
    const drawn = {
      protocol: FRAME_PROTOCOL,
      kind: 'drawn',
      id: 1,
      width: 390,
      height: 844,
      layout: {},
    }
    expect(readFrameMessage({ ...drawn, fit })).toEqual({ message: { ...drawn, fit } })
    expect(readFrameMessage(drawn)).toEqual({ message: drawn })
    expect(readFrameMessage({ ...drawn, fit: [{ ...fit[0], kind: 'odd' }] })).toEqual({
      refusal: '`fit[0].kind` is one of cut, spills, broken, sideways, shortened',
      id: 1,
    })
    expect(readFrameMessage({ ...drawn, fit: [{ ...fit[0], text: 'x'.repeat(81) }] })).toEqual({
      refusal: '`fit[0].text` is a text of at most 80 characters',
      id: 1,
    })
    expect(readFrameMessage({ ...drawn, fit: Array.from({ length: 51 }, () => fit[1]) })).toEqual({
      refusal: '`fit` is a list of at most 50 texts',
      id: 1,
    })
  })
})
