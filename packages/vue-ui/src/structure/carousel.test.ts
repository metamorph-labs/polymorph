import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'

import { installTestTheme } from '@polymorph/engine/testing'

import { mount } from '../mount'
import Carousel from './Carousel.vue'

/**
 * Carousel keeps one position whichever input moves it
 * (`design/components/carousel.md`), as the React member's test holds it:
 * the buttons, the dots and the reader's own scroll each move it and report
 * it, and a press scrolls the viewport. Zag's machine keeps the position and
 * the scroll in step.
 */

beforeAll(installTestTheme)

const TOUR = [
  { id: 'compose', label: 'Compose', content: 'Compose a request' },
  { id: 'send', label: 'Send', content: 'Send and inspect' },
  { id: 'share', label: 'Share', content: 'Share the run' },
]

const LABELS = { label: 'Product tour', previousLabel: 'Previous step', nextLabel: 'Next step' }

const show = (props: Record<string, unknown> = {}) =>
  mount(() =>
    h('div', { style: { inlineSize: '320px' } }, [
      h(Carousel, { slides: TOUR, ...LABELS, ...props }),
    ]),
  )

const button = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (element) =>
      element.getAttribute('aria-label') === name || element.textContent?.trim() === name,
  ) as HTMLButtonElement

const current = () =>
  [...document.querySelectorAll('[aria-current="true"]')].map((node) =>
    node.getAttribute('aria-label'),
  )

const viewport = () => document.querySelector<HTMLElement>('[role="region"]') as HTMLElement

/** The machine measures the snap points and positions the viewport two frames after mount. */
const settled = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )

describe('the travel buttons’ names', () => {
  it('are "Previous slide" and "Next slide" when the app passes none', async () => {
    await mount(() =>
      h('div', { style: { inlineSize: '320px' } }, [
        h(Carousel, { slides: TOUR, label: 'Product tour' }),
      ]),
    )
    expect(button('Previous slide')).toBeTruthy()
    expect(button('Next slide')).toBeTruthy()
  })
})

describe('one position, three inputs', () => {
  it('moves on the buttons and reports each move', async () => {
    const onIndexChange = vi.fn()
    await show({ onIndexChange })
    expect(current()).toEqual(['Compose'])
    await userEvent.click(button('Next step'))
    await vi.waitFor(() => expect(current()).toEqual(['Send']))
    expect(onIndexChange).toHaveBeenLastCalledWith(1)
    await userEvent.click(button('Previous step'))
    await vi.waitFor(() => expect(current()).toEqual(['Compose']))
    expect(onIndexChange).toHaveBeenLastCalledWith(0)
  })

  it('jumps from the dots and scrolls the viewport there', async () => {
    await show()
    await userEvent.click(button('Share'))
    await vi.waitFor(() => expect(current()).toEqual(['Share']))
    await vi.waitFor(() => expect(viewport().scrollLeft).toBeGreaterThan(0))
  })

  it('reads a scroll back into the same position, whatever made it', async () => {
    const onIndexChange = vi.fn()
    await show({ onIndexChange })
    await settled()
    // One instant scroll, as focusing a control in another slide makes: no wheel or touch
    // comes before it.
    viewport().scrollTo({ left: viewport().clientWidth * 2 })
    await vi.waitFor(() => {
      expect(current()).toEqual(['Share'])
      expect(onIndexChange).toHaveBeenLastCalledWith(2)
    })
  })

  it('starts at its default slide', async () => {
    await show({ defaultIndex: 2 })
    expect(current()).toEqual(['Share'])
    await vi.waitFor(() => expect(viewport().scrollLeft).toBeGreaterThan(0))
  })
})

describe('what the machine leaves to the member', () => {
  it('keeps its default slide through a mount at zero width', async () => {
    const shown = ref(false)
    await mount(() =>
      h('div', { style: { inlineSize: '320px', display: shown.value ? 'block' : 'none' } }, [
        h(Carousel, { slides: TOUR, ...LABELS, defaultIndex: 2 }),
      ]),
    )
    await settled()
    shown.value = true
    await vi.waitFor(() => expect(viewport().scrollLeft).toBeGreaterThan(0))
    await settled()
    expect(current()).toEqual(['Share'])
  })

  it('stays a tab stop when its slides hold focusable content', async () => {
    await mount(() =>
      h('div', { style: { inlineSize: '320px' } }, [
        h(Carousel, {
          slides: TOUR.map((slide) => ({ ...slide, content: h('a', { href: '#' }, slide.label) })),
          ...LABELS,
        }),
      ]),
    )
    await settled()
    expect(viewport().getAttribute('tabindex')).toBe('0')
  })

  it('moves on a controlled change as the motion setting says', async () => {
    const index = ref(0)
    await mount(() =>
      h('div', { style: { inlineSize: '320px' } }, [
        h(Carousel, { slides: TOUR, ...LABELS, index: index.value }),
      ]),
    )
    await settled()
    const scrolls = vi.spyOn(viewport(), 'scrollTo')
    const lastBehavior = () => (scrolls.mock.calls.at(-1)?.[0] as ScrollToOptions).behavior
    index.value = 2
    await vi.waitFor(() => expect(current()).toEqual(['Share']))
    await vi.waitFor(() => expect(scrolls).toHaveBeenCalled())
    expect(lastBehavior()).toBe('smooth')
    // Focus on the viewport is an event the machine hears; the next move still follows the
    // setting, not that event.
    viewport().focus()
    document.documentElement.setAttribute('data-motion', 'none')
    try {
      scrolls.mockClear()
      index.value = 0
      await vi.waitFor(() => expect(current()).toEqual(['Compose']))
      await vi.waitFor(() => expect(scrolls).toHaveBeenCalled())
      expect(lastBehavior()).not.toBe('smooth')
    } finally {
      document.documentElement.removeAttribute('data-motion')
    }
  })
})

describe('the ends', () => {
  it('disables the button past each end without loop', async () => {
    await show({ defaultIndex: 2 })
    expect(button('Next step').disabled).toBe(true)
    expect(button('Previous step').disabled).toBe(false)
  })

  it('wraps around with loop', async () => {
    const onIndexChange = vi.fn()
    await show({ loop: true, onIndexChange })
    await userEvent.click(button('Previous step'))
    await vi.waitFor(() => expect(current()).toEqual(['Share']))
    expect(onIndexChange).toHaveBeenLastCalledWith(2)
  })
})

describe('the dots', () => {
  it('gives every dot the whole hit target around it', async () => {
    // The recipe sets the dots one hit target apart. Closer together, each hit
    // area lies over the next dot, and a press on a dot lands on the dot after it.
    await show({ defaultIndex: 1 })
    await settled()
    const pressed = (x: number, y: number) =>
      document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label') ?? null
    const reach = 11
    for (const name of ['Compose', 'Send', 'Share']) {
      const box = button(name).getBoundingClientRect()
      const x = box.left + box.width / 2
      const y = box.top + box.height / 2
      expect(pressed(x, y), `the centre of ${name}`).toBe(name)
      expect(pressed(x - reach, y), `before ${name}`).toBe(name)
      expect(pressed(x + reach, y), `after ${name}`).toBe(name)
    }
  })
})

describe('no autoplay', () => {
  it('never moves on its own', async () => {
    await show()
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(current()).toEqual(['Compose'])
  })
})
