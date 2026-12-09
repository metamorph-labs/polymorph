import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { FormField } from './FormField'
import {
  SignaturePad,
  signaturePng,
  signatureSvg,
  type SignaturePadProps,
  type SignatureStroke,
} from './SignaturePad'

/**
 * SignaturePad in a real browser, drawn with pointer events.
 *
 * The claims: a stroke becomes points in units of the pad's height, wherever
 * and however large the pad is; a tap leaves a dot; only the first pointer
 * draws; a pen's pressure is the line's weight; Undo and Clear remove what they
 * say, are disabled with nothing to remove, and leave focus on the surface; the
 * value survives a resize and the ink scales with the pad; a disabled or
 * read-only pad takes no ink; the mark follows the direction and the ink does
 * not; a picture is black on a transparent ground; an agent reads and clears
 * the pad and cannot sign it.
 */

beforeAll(installTestTheme)

type Spot = readonly [number, number]

const surface = () => document.querySelector<HTMLElement>('[data-signature-pad-part="surface"]')!
const ink = () => surface().querySelector<SVGSVGElement>('[data-signature-pad-part="ink"]')!
const paths = () => [...ink().querySelectorAll('path')]

/** Mounts the pad in a box of a known width, which decides its height through its shape. */
function mount(node: React.ReactElement, width = 500, dir: 'ltr' | 'rtl' = 'ltr') {
  const { container } = render(
    <div dir={dir} style={{ inlineSize: `${width}px` }}>
      {node}
    </div>,
  )
  return container.firstElementChild as HTMLElement
}

/** A position on the ink's box, as shares of its width and height. */
function at([x, y]: Spot) {
  const box = ink().getBoundingClientRect()
  return { clientX: box.left + box.width * x, clientY: box.top + box.height * y }
}

function send(type: string, spot: Spot, init: PointerEventInit = {}) {
  surface().dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      pointerId: 1,
      pointerType: 'mouse',
      button: type === 'pointermove' ? -1 : 0,
      ...at(spot),
      ...init,
    }),
  )
}

/** One stroke through the spots, as a person draws it: press, move in steps, release. */
function draw(spots: readonly Spot[], init: PointerEventInit = {}) {
  const [first, ...rest] = spots
  if (first === undefined) return
  send('pointerdown', first, init)
  for (const spot of rest) send('pointermove', spot, init)
  send('pointerup', spots.at(-1) ?? first, init)
}

const LINE: Spot[] = [
  [0.1, 0.5],
  [0.2, 0.45],
  [0.3, 0.5],
  [0.4, 0.55],
  [0.6, 0.5],
]

const reported = (onChange: ReturnType<typeof vi.fn>): SignatureStroke[] =>
  (onChange.mock.lastCall?.[0] ?? []) as SignatureStroke[]

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<SignaturePadProps>(true)
  })
})

describe('drawing', () => {
  it('reports a stroke in units of the pad’s height, once, when it ends', async () => {
    const onChange = vi.fn()
    const root = mount(<SignaturePad label="Signature" onChange={onChange} />)
    draw(LINE)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))

    const [stroke] = reported(onChange)
    const points = stroke?.points ?? []
    expect(points.length).toBe(LINE.length)
    // The md pad is 5:2, so x runs from 0 to 2.5 and y from 0 to 1.
    expect(points[0]?.x).toBeCloseTo(0.25, 1)
    expect(points[0]?.y).toBeCloseTo(0.5, 1)
    expect(points.at(-1)?.x).toBeCloseTo(1.5, 1)
    await vi.waitFor(() => expect(paths()).toHaveLength(1))
    expect(root.querySelector('[data-member="signature-pad"]')?.hasAttribute('data-signed')).toBe(
      true,
    )
  })

  it('records the same value at any width', async () => {
    const narrow = vi.fn()
    mount(<SignaturePad label="Signature" onChange={narrow} />, 320)
    draw(LINE)
    await vi.waitFor(() => expect(narrow).toHaveBeenCalledTimes(1))
    document.body.innerHTML = ''

    const wide = vi.fn()
    mount(<SignaturePad label="Signature" onChange={wide} />, 560)
    draw(LINE)
    await vi.waitFor(() => expect(wide).toHaveBeenCalledTimes(1))

    const xs = (onChange: ReturnType<typeof vi.fn>) =>
      reported(onChange)[0]?.points.map((point) => Math.round(point.x * 100)) ?? []
    expect(xs(narrow)).toEqual(xs(wide))
  })

  it('leaves a dot for a tap', async () => {
    const onChange = vi.fn()
    mount(<SignaturePad label="Signature" onChange={onChange} />)
    draw([[0.5, 0.5]])
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(reported(onChange)[0]?.points).toHaveLength(1)
    await vi.waitFor(() => expect(paths()).toHaveLength(1))
    const dot = paths()[0]!.getBoundingClientRect()
    expect(dot.width).toBeGreaterThan(1)
    expect(dot.height).toBeGreaterThan(1)
  })

  it('draws with the first pointer only, so a palm or a second finger leaves no mark', async () => {
    const onChange = vi.fn()
    mount(<SignaturePad label="Signature" onChange={onChange} />)
    send('pointerdown', [0.1, 0.5])
    send('pointerdown', [0.9, 0.2], { pointerId: 2 })
    send('pointermove', [0.8, 0.3], { pointerId: 2 })
    send('pointerup', [0.8, 0.3], { pointerId: 2 })
    send('pointermove', [0.3, 0.5])
    send('pointerup', [0.3, 0.5])
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())

    expect(onChange).toHaveBeenCalledTimes(1)
    const points = reported(onChange)[0]?.points ?? []
    expect(points.every((point) => point.x < 1)).toBe(true)
  })

  it('takes a pen’s pressure as the line’s weight', async () => {
    const onChange = vi.fn()
    mount(<SignaturePad label="Signature" onChange={onChange} />)
    draw(LINE, { pointerType: 'pen', pressure: 0.9 })
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(reported(onChange)[0]?.points.map((point) => point.weight)).toEqual(LINE.map(() => 0.9))
  })

  it('stops the ink at the edge of the pad', async () => {
    const onChange = vi.fn()
    mount(<SignaturePad label="Signature" onChange={onChange} />)
    draw([
      [0.8, 0.5],
      [1.3, -0.4],
    ])
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(reported(onChange)[0]?.points.at(-1)).toMatchObject({ x: 2.5, y: 0 })
  })

  it('says the pad is signed, and empty again after a clear', async () => {
    mount(<SignaturePad label="Signature" />)
    const status = screen.getByRole('status')
    expect(status.textContent).toBe('Not signed')
    draw(LINE)
    await vi.waitFor(() => expect(status.textContent).toBe('Signed'))
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    await vi.waitFor(() => expect(status.textContent).toBe('Not signed'))
  })
})

describe('Undo and Clear', () => {
  it('remove the last stroke and every stroke, and are disabled with nothing to remove', async () => {
    const onChange = vi.fn()
    mount(<SignaturePad label="Signature" onChange={onChange} />)
    const undo = screen.getByRole('button', { name: 'Undo' })
    const clear = screen.getByRole('button', { name: 'Clear' })
    expect(undo).toHaveProperty('disabled', true)
    expect(clear).toHaveProperty('disabled', true)

    draw(LINE)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    draw([[0.7, 0.3]])
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(2))
    expect(reported(onChange)).toHaveLength(2)

    await userEvent.click(undo)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(3))
    expect(reported(onChange)).toHaveLength(1)
    expect(reported(onChange)[0]?.points).toHaveLength(LINE.length)
    expect(paths()).toHaveLength(1)

    draw([[0.7, 0.3]])
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(4))
    await userEvent.click(clear)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(5))
    expect(reported(onChange)).toEqual([])
    expect(paths()).toHaveLength(0)
    expect(undo).toHaveProperty('disabled', true)
    expect(clear).toHaveProperty('disabled', true)
  })

  it('leave focus on the surface when they empty the pad, reached by keyboard', async () => {
    mount(
      <SignaturePad
        label="Signature"
        defaultValue={[{ points: [{ x: 1, y: 0.5, weight: 0.5 }] }]}
      />,
    )
    const undo = screen.getByRole('button', { name: 'Undo' })
    undo.focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(document.activeElement).toBe(surface()))
  })
})

describe('resizing', () => {
  it('keeps the value and scales the ink with the pad', async () => {
    const onChange = vi.fn()
    function Resizable() {
      const [width, setWidth] = useState(500)
      return (
        <div style={{ inlineSize: `${width}px` }}>
          <SignaturePad label="Signature" onChange={onChange} />
          <button type="button" onClick={() => setWidth(250)}>
            narrow
          </button>
        </div>
      )
    }
    render(<Resizable />)
    draw(LINE)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(paths()).toHaveLength(1))
    const before = paths()[0]!.getBoundingClientRect()
    const padBefore = ink().getBoundingClientRect()

    await userEvent.click(screen.getByRole('button', { name: 'narrow' }))
    await vi.waitFor(() => expect(ink().getBoundingClientRect().width).toBeLessThan(260))
    // The ink keeps its place and shape: it scales by exactly what the pad scaled by.
    const scale = ink().getBoundingClientRect().width / padBefore.width
    const after = paths()[0]!.getBoundingClientRect()
    expect(after.width / before.width).toBeCloseTo(scale, 2)
    expect(after.height / before.height).toBeCloseTo(scale, 2)
    expect(after.left - ink().getBoundingClientRect().left).toBeCloseTo(
      (before.left - padBefore.left) * scale,
      0,
    )
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('shows a value drawn on a wider pad whole and smaller, not cut off', async () => {
    const wide: SignatureStroke[] = [
      {
        points: [
          { x: 0.5, y: 0.5, weight: 0.5 },
          { x: 3.5, y: 0.5, weight: 0.5 },
        ],
      },
    ]
    mount(<SignaturePad label="Signature" size="lg" defaultValue={wide} />)
    await vi.waitFor(() => expect(paths()).toHaveLength(1))
    const box = ink().getBoundingClientRect()
    const line = paths()[0]!.getBoundingClientRect()
    // The last point is on the right edge, so only the half of its round end past it is cut.
    expect(line.right - box.right).toBeLessThan(line.height / 2)
    expect(line.width).toBeGreaterThan(box.width * 0.75)
  })
})

describe('a pad that takes no ink', () => {
  it('draws nothing while disabled, and is no tab stop', async () => {
    const onChange = vi.fn()
    mount(<SignaturePad label="Signature" disabled onChange={onChange} />)
    draw(LINE)
    draw([[0.5, 0.5]])
    expect(surface().hasAttribute('tabindex')).toBe(false)
    expect(surface().getAttribute('aria-disabled')).toBe('true')
    await expect.poll(() => paths().length).toBe(0)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows its signature and draws nothing while read-only, with no Undo or Clear', async () => {
    const onChange = vi.fn()
    const signature: SignatureStroke[] = [
      {
        points: [
          { x: 0.4, y: 0.5, weight: 0.5 },
          { x: 1.2, y: 0.6, weight: 0.5 },
        ],
      },
    ]
    mount(<SignaturePad label="Signature" readOnly defaultValue={signature} onChange={onChange} />)
    draw(LINE)
    await expect.poll(() => paths().length).toBe(1)
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('button')).toBeNull()
    expect(surface().getAttribute('tabindex')).toBe('0')
  })
})

describe('the form', () => {
  const SIGNED: SignatureStroke[] = [
    {
      points: [
        { x: 0.4, y: 0.5, weight: 0.5 },
        { x: 1.2, y: 0.6, weight: 0.5 },
      ],
    },
  ]
  const form = () => document.querySelector('form') as HTMLFormElement
  const posted = () => new FormData(form()).getAll('signature')

  it('posts the strokes as JSON text in the form value takes them, and an empty pad an empty string', async () => {
    const onChange = vi.fn()
    mount(
      <form>
        <SignaturePad label="Signature" name="signature" onChange={onChange} />
      </form>,
    )
    expect(posted()).toEqual([''])
    draw(LINE)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(posted()).toEqual([JSON.stringify(reported(onChange))]))
    const [text] = posted()
    expect(JSON.parse(String(text))).toEqual(reported(onChange))
  })

  it('posts nothing while disabled', () => {
    mount(
      <form>
        <SignaturePad label="Signature" name="signature" disabled defaultValue={SIGNED} />
      </form>,
    )
    expect(posted()).toEqual([])
  })

  it('puts back the signature it was drawn with when the form resets, as one change', async () => {
    const onChange = vi.fn()
    mount(
      <form>
        <SignaturePad
          label="Signature"
          name="signature"
          defaultValue={SIGNED}
          onChange={onChange}
        />
      </form>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    await vi.waitFor(() => expect(posted()).toEqual(['']))
    form().reset()
    await vi.waitFor(() => expect(posted()).toEqual([JSON.stringify(SIGNED)]))
    expect(onChange.mock.calls).toEqual([[[]], [SIGNED]])
    // A reset that finds the first signature there changes nothing.
    form().reset()
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('takes no ink inside a disabled fieldset, and its Undo and Clear are disabled', async () => {
    const onChange = vi.fn()
    mount(
      <fieldset disabled>
        <SignaturePad label="Signature" defaultValue={SIGNED} onChange={onChange} />
      </fieldset>,
    )
    await vi.waitFor(() => expect(surface().getAttribute('aria-disabled')).toBe('true'))
    expect(surface().hasAttribute('tabindex')).toBe(false)
    draw(LINE)
    await expect.poll(() => paths().length).toBe(1)
    expect(onChange).not.toHaveBeenCalled()
    for (const name of ['Undo', 'Clear']) {
      expect(screen.getByRole('button', { name }).hasAttribute('data-disabled')).toBe(true)
    }
  })
})

describe('direction', () => {
  it('puts the mark at the line’s start, and never mirrors the ink', async () => {
    const onChange = vi.fn()
    mount(<SignaturePad label="Signature" onChange={onChange} />, 500, 'rtl')
    const mark = surface().querySelector('[data-signature-pad-part="baseline"] > :first-child')!
    const box = surface().getBoundingClientRect()
    expect(mark.getBoundingClientRect().left).toBeGreaterThan(box.left + box.width / 2)

    draw([
      [0.1, 0.5],
      [0.2, 0.5],
    ])
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    // Drawn near the left edge, recorded near the left edge.
    expect(reported(onChange)[0]?.points[0]?.x).toBeCloseTo(0.25, 1)
  })
})

describe('naming', () => {
  it('names the surface with its label and describes it by its state', () => {
    mount(<SignaturePad label="Signature" />)
    const pad = screen.getByRole('img', { name: 'Signature' })
    expect(pad).toBe(surface())
    expect(pad.getAttribute('aria-describedby')).toBe(screen.getByRole('status').id)
  })

  it('takes its name from a FormField’s label and its error as a description', () => {
    mount(
      <FormField label="Sign for the delivery" error="Sign to accept the delivery.">
        <SignaturePad label="Signature" />
      </FormField>,
    )
    const pad = screen.getByRole('img', { name: 'Sign for the delivery' })
    expect(pad.getAttribute('aria-invalid')).toBe('true')
    const described = (pad.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(['Not signed', 'Sign to accept the delivery.'])
  })
})

describe('pictures', () => {
  const strokes: SignatureStroke[] = [
    {
      points: [
        { x: 0.4, y: 0.4, weight: 0.5 },
        { x: 0.8, y: 0.6, weight: 0.8 },
        { x: 1.2, y: 0.4, weight: 0.5 },
      ],
    },
  ]

  it('exports a PNG of black ink on a transparent ground, cropped to the ink', async () => {
    const blob = await signaturePng(strokes, { size: 200 })
    expect(blob?.type).toBe('image/png')
    const bitmap = await createImageBitmap(blob!)
    expect(Math.max(bitmap.width, bitmap.height)).toBe(200)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')!
    context.drawImage(bitmap, 0, 0)
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
    let inked = 0
    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] === 255) {
        inked += 1
        expect([data[index], data[index + 1], data[index + 2]]).toEqual([0, 0, 0])
      }
    }
    expect(inked).toBeGreaterThan(0)
    // The corner is outside the ink, and the ground is transparent there.
    expect(data[3]).toBe(0)
  })

  it('exports an SVG of the same ink, and nothing for an empty pad', async () => {
    expect(signatureSvg(strokes)).toMatch(/^<svg[^>]*><path fill="#000" d="M[^"]+"\/><\/svg>$/)
    expect(signatureSvg([])).toBeNull()
    await expect(signaturePng([])).resolves.toBeNull()
  })
})

describe('an agent', () => {
  it('reads whether the pad is signed, clears it, and cannot sign it', async () => {
    const onChange = vi.fn()
    const bridge = createAgentBridge()
    try {
      mount(
        <SignaturePad
          label="Signature"
          defaultValue={[{ points: [{ x: 1, y: 0.5, weight: 0.5 }] }]}
          onChange={onChange}
        />,
      )
      const [pad] = bridge.snapshot().members
      expect(pad).toMatchObject({
        member: 'SignaturePad',
        name: 'Signature',
        state: { signed: true, disabled: false, readonly: false, invalid: false },
        actions: [{ name: 'clear' }],
      })
      // The pad's own Buttons are withheld: an agent sees one pad.
      expect(bridge.snapshot().members).toHaveLength(1)

      const signing = await bridge.act([{ id: pad?.id ?? '', action: 'sign' }])
      expect(signing.results[0]).toMatchObject({ ok: false, error: { code: 'not-allowed' } })

      const { results } = await bridge.act([{ id: pad?.id ?? '', action: 'clear' }])
      expect(results[0]).toMatchObject({ ok: true, changed: { signed: { from: true, to: false } } })
      expect(onChange).toHaveBeenCalledExactlyOnceWith([])
    } finally {
      bridge.dispose()
    }
  })
})
