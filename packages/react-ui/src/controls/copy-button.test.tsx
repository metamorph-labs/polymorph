import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { installTestTheme } from '@polymorph/engine/testing'
import { CopyButton, type CopyButtonProps } from './CopyButton'

/**
 * CopyButton, in a real browser.
 *
 * The tests cover the sequence (copy, confirm for 2000ms, revert) and the rules around it. The
 * accessible name never changes, the confirmation goes through one status region, and a refused
 * write changes no glyph and announces nothing. The clipboard is stubbed, because the subject is
 * the member's behaviour on both outcomes, not the engine's permission policy. A real headless
 * clipboard behaves differently per engine (the two tag-input paste tests already record that
 * limitation).
 */

beforeAll(installTestTheme)

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const button = () => screen.getByRole('button', { name: 'Copy install command' })
const status = () => document.querySelector('[role="status"]') as HTMLElement

function mount(overrides: Partial<CopyButtonProps> = {}) {
  return render(
    <CopyButton
      value="pnpm add @polymorph/react-ui"
      label="Copy install command"
      copiedLabel="Copied"
      {...overrides}
    />,
  )
}

/** The stubbed clipboard: resolves means the write succeeded, rejects means it was refused. */
function stubClipboard(outcome: 'resolves' | 'rejects') {
  return vi
    .spyOn(navigator.clipboard, 'writeText')
    .mockImplementation(() =>
      outcome === 'resolves' ? Promise.resolve() : Promise.reject(new Error('denied')),
    )
}

/** Click, then flush the clipboard promise's microtask into React. */
async function copy() {
  fireEvent.click(button())
  await act(async () => {})
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<CopyButtonProps>(true)
  })
})

describe('the gesture', () => {
  it('writes `value` to the clipboard exactly, including whitespace', async () => {
    const write = stubClipboard('resolves')
    mount({ value: '  pnpm add @polymorph/react-ui\n' })
    await copy()
    expect(write).toHaveBeenCalledWith('  pnpm add @polymorph/react-ui\n')
  })

  it('confirms for 2000ms, then reverts', async () => {
    stubClipboard('resolves')
    vi.useFakeTimers()
    mount()
    await copy()

    expect(button().dataset['state']).toBe('copied')
    expect(status().textContent).toBe('Copied')

    await act(async () => {
      vi.advanceTimersByTime(1999)
    })
    expect(button().dataset['state']).toBe('copied')

    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(button().hasAttribute('data-state')).toBe(false)
    expect(status().textContent).toBe('')
  })

  it('copies again and restarts the timer on a click during the confirmation', async () => {
    const write = stubClipboard('resolves')
    vi.useFakeTimers()
    mount()
    await copy()

    await act(async () => {
      vi.advanceTimersByTime(1500)
    })
    await copy()
    expect(write).toHaveBeenCalledTimes(2)

    // Past the first deadline, still shown because the second click reset the timer.
    await act(async () => {
      vi.advanceTimersByTime(1500)
    })
    expect(button().dataset['state']).toBe('copied')

    await act(async () => {
      vi.advanceTimersByTime(500)
    })
    expect(button().hasAttribute('data-state')).toBe(false)
  })
})

describe('the glyph is decorative and the status region announces', () => {
  it('swaps copy for confirm while copied, with both glyphs decorative', async () => {
    stubClipboard('resolves')
    vi.useFakeTimers()
    const { container } = mount()

    const glyphs = container.querySelector('[aria-hidden="true"]') as HTMLElement
    expect(glyphs.querySelectorAll('svg')).toHaveLength(2)

    await copy()
    // Both stay mounted and the state drives the swap, so the confirmation can fade out. The
    // stylesheet controls visibility from `data-state`.
    expect(button().dataset['state']).toBe('copied')
    expect(glyphs.querySelectorAll('svg')).toHaveLength(2)
  })

  it('keeps the accessible name constant while confirming', async () => {
    stubClipboard('resolves')
    vi.useFakeTimers()
    mount()
    await copy()
    expect(button().getAttribute('aria-label')).toBe('Copy install command')
  })

  it('renders the status region empty from the start, so it exists before it announces', () => {
    mount()
    expect(status()).toBeTruthy()
    expect(status().textContent).toBe('')
  })
})

describe('a refused write', () => {
  it('changes no glyph, announces nothing, and logs a development warning', async () => {
    stubClipboard('rejects')
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
    mount()
    await copy()

    expect(button().hasAttribute('data-state')).toBe(false)
    expect(status().textContent).toBe('')
    expect(warned).toHaveBeenCalledTimes(1)
    expect(String(warned.mock.calls[0]?.[0])).toContain('CopyButton')
  })

  it('ends the same way on a page with no clipboard, which is not a secure context', async () => {
    const own = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      mount()
      await copy()
      expect(button().hasAttribute('data-state')).toBe(false)
      expect(status().textContent).toBe('')
      expect(warned).toHaveBeenCalledTimes(1)
      expect(String(warned.mock.calls[0]?.[0])).toContain('CopyButton')
    } finally {
      if (own === undefined) Reflect.deleteProperty(navigator, 'clipboard')
      else Object.defineProperty(navigator, 'clipboard', own)
    }
  })
})

describe('showLabel draws the words beside the glyph', () => {
  const labelled = () => screen.getByRole('button', { name: 'Copy' })

  /** The span that draws `words` inside the button. */
  function drawn(words: string): HTMLElement {
    const found = [...labelled().querySelectorAll('span')].find(
      (span) => span.textContent === words && span.children.length === 0,
    )
    if (found === undefined) throw new Error(`the button draws no "${words}"`)
    return found
  }

  it('is the labelled Button cell, named by the words it shows', () => {
    mount({ label: 'Copy', showLabel: true })
    const element = labelled()
    expect(element.hasAttribute('data-icon-only')).toBe(false)
    expect(element.getAttribute('aria-label')).toBe('Copy')
    expect(getComputedStyle(drawn('Copy')).visibility).toBe('visible')
    expect(getComputedStyle(drawn('Copied')).visibility).toBe('hidden')
    // Wider than the square an icon-only CopyButton draws, because the words are in it.
    expect(element.getBoundingClientRect().width).toBeGreaterThan(
      element.getBoundingClientRect().height,
    )
  })

  it('shows copiedLabel in the label’s place while copied, at one width, then reverts', async () => {
    stubClipboard('resolves')
    vi.useFakeTimers()
    // The confirmation is longer than the label, so a width that followed the words would grow.
    mount({ label: 'Copy', copiedLabel: 'Copied to the clipboard', showLabel: true })
    const element = labelled()
    const width = element.getBoundingClientRect().width

    fireEvent.click(element)
    await act(async () => {})
    expect(element.dataset['state']).toBe('copied')
    expect(getComputedStyle(drawn('Copy')).visibility).toBe('hidden')
    expect(getComputedStyle(drawn('Copied to the clipboard')).visibility).toBe('visible')
    expect(element.getBoundingClientRect().width).toBe(width)
    // The name stays the label, and the confirmation is announced by the status region.
    expect(element.getAttribute('aria-label')).toBe('Copy')
    expect(status().textContent).toBe('Copied to the clipboard')

    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(element.hasAttribute('data-state')).toBe(false)
    expect(getComputedStyle(drawn('Copy')).visibility).toBe('visible')
    expect(element.getBoundingClientRect().width).toBe(width)
  })
})

describe('Button attributes, by reference', () => {
  it('sets ghost/neutral/icon-only at size md', () => {
    mount()
    const element = button()
    expect(element.dataset['variant']).toBe('ghost')
    expect(element.dataset['tone']).toBe('neutral')
    expect(element.hasAttribute('data-icon-only')).toBe(true)
    expect(element.dataset['size']).toBe('md')
  })

  it('is natively disabled when disabled, so a click does not copy', async () => {
    const write = stubClipboard('resolves')
    mount({ disabled: true })
    const element = button() as HTMLButtonElement
    expect(element.disabled).toBe(true)
    fireEvent.click(element)
    await act(async () => {})
    expect(write).not.toHaveBeenCalled()
    expect(element.hasAttribute('data-state')).toBe(false)
  })
})
