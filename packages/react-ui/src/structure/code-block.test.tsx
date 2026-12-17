import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { codeBlockLaw } from '@polymorph/conformance/code-block'
import { fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'

import { reactAdapter } from '../conformance/react'
import { Grid } from '../layout/Grid'
import { CodeBlock } from './CodeBlock'

/**
 * What a CodeBlock's copy says in the React shell
 * (`design/components/code-block.md`, A11y), by default and in a host's words
 * from `copiedLabel`, as `@polymorph/conformance/code-block` states it for
 * every web shell.
 */
codeBlockLaw({ shell: 'React', adapter: reactAdapter })

/**
 * The bounded block (`code-block.md`, Bounds and the header): `wrap`,
 * `maxLines`, `fill` and `title`, measured in a real browser, because each is
 * a claim about where lines and scrollbars fall.
 */

/** Twelve short lines, more than any cap or box the tests give them. */
const LINES = Array.from({ length: 12 }, (_, index) => `step ${index + 1}: pnpm proof`).join('\n')

/** One paragraph, much wider than the host. */
const PROMPT =
  'You are helping me set up a new project with the polymorph CLI. Explain each command before ' +
  'you run it, and stop to ask before you change a file outside the app directory. ' +
  'Averyveryverylongwordthatisnotbrokenbyanyspaceatallandmustbreakwhereitmustinsidetheblock.'

const hosts: HTMLElement[] = []
function host(width: number): HTMLElement {
  const element = fixedWidthHost(width)
  hosts.push(element)
  return element
}

beforeAll(installTestTheme)

afterEach(() => {
  for (const element of hosts.splice(0)) element.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** The block: the element that carries the member's name. */
const blockIn = (root: ParentNode) =>
  root.querySelector<HTMLElement>('[data-member="code-block"]') as HTMLElement

/** One line of the block's code, in pixels: its type size times the step's line height. */
function lineOf(block: HTMLElement): number {
  const style = getComputedStyle(block)
  const ratio = Number.parseFloat(style.getPropertyValue('--pm-text-sm-line-height'))
  return Number.parseFloat(style.fontSize) * ratio
}

/** The block's padding and border, top and bottom, in pixels. */
function chromeOf(block: HTMLElement): number {
  const style = getComputedStyle(block)
  return (
    Number.parseFloat(style.paddingTop) +
    Number.parseFloat(style.paddingBottom) +
    Number.parseFloat(style.borderTopWidth) +
    Number.parseFloat(style.borderBottomWidth)
  )
}

describe('CodeBlock wraps with `wrap`', () => {
  it('wraps a long line inside the block, breaking a word longer than the line', () => {
    const { container } = render(<CodeBlock wrap>{PROMPT}</CodeBlock>, { container: host(320) })
    const block = blockIn(container)
    expect(getComputedStyle(block).whiteSpace).toBe('pre-wrap')
    expect(block.scrollWidth).toBeLessThanOrEqual(block.clientWidth)
    expect(block.hasAttribute('data-overflowing')).toBe(false)
    // Several lines, so it wrapped.
    expect(block.clientHeight).toBeGreaterThan(lineOf(block) * 3)
  })

  it('keeps its lines without it, and scrolls sideways', () => {
    const { container } = render(<CodeBlock>{PROMPT}</CodeBlock>, { container: host(320) })
    const block = blockIn(container)
    expect(getComputedStyle(block).whiteSpace).toBe('pre')
    expect(block.scrollWidth).toBeGreaterThan(block.clientWidth)
  })
})

describe('CodeBlock caps its lines with `maxLines`', () => {
  it('is as tall as its lines and its padding, scrolls down past them, and is a named stop', () => {
    const { container } = render(<CodeBlock maxLines={4}>{LINES}</CodeBlock>, {
      container: host(600),
    })
    const block = blockIn(container)
    expect(block.getBoundingClientRect().height).toBeCloseTo(lineOf(block) * 4 + chromeOf(block), 0)
    expect(block.scrollHeight).toBeGreaterThan(block.clientHeight)
    expect(block.dataset['maxLines']).toBe('4')
    expect(block.getAttribute('tabindex')).toBe('0')
    expect(block.getAttribute('role')).toBe('region')
    expect(block.getAttribute('aria-label')).toBe('Code block')
  })

  it('is no tab stop when its code fits under the cap', () => {
    const { container } = render(<CodeBlock maxLines={4}>{'pnpm install\npnpm dev'}</CodeBlock>, {
      container: host(600),
    })
    const block = blockIn(container)
    expect(block.hasAttribute('tabindex')).toBe(false)
    expect(block.hasAttribute('role')).toBe(false)
  })

  it('caps nothing below one line', () => {
    const { container } = render(<CodeBlock maxLines={0}>{LINES}</CodeBlock>, {
      container: host(600),
    })
    const block = blockIn(container)
    expect(block.hasAttribute('data-max-lines')).toBe(false)
    expect(block.scrollHeight).toBeLessThanOrEqual(block.clientHeight + 1)
  })
})

describe('CodeBlock fills the row it is given with `fill`', () => {
  it('takes its height from a taller neighbour, not from its code, and scrolls past it', () => {
    const { container } = render(
      <Grid columns={2} gap={4}>
        <div data-testid="neighbour" style={{ blockSize: '10rem' }} />
        <CodeBlock fill>{LINES}</CodeBlock>
      </Grid>,
      { container: host(900) },
    )
    const neighbour = screen.getByTestId('neighbour').getBoundingClientRect()
    const block = blockIn(container)
    const box = block.getBoundingClientRect()
    expect(box.top).toBeCloseTo(neighbour.top, 0)
    expect(box.height).toBeCloseTo(neighbour.height, 0)
    expect(block.scrollHeight).toBeGreaterThan(block.clientHeight)
    expect(block.getAttribute('tabindex')).toBe('0')
  })

  it('fills the row with its header and its code when it is copyable', () => {
    const { container } = render(
      <Grid columns={2} gap={4}>
        <div data-testid="neighbour" style={{ blockSize: '10rem' }} />
        <CodeBlock fill copyable>
          {LINES}
        </CodeBlock>
      </Grid>,
      { container: host(900) },
    )
    const neighbour = screen.getByTestId('neighbour').getBoundingClientRect()
    const block = blockIn(container)
    const frame = (block.parentElement as HTMLElement).getBoundingClientRect()
    const control = screen.getByRole('button', { name: 'Copy' }).getBoundingClientRect()
    expect(frame.top).toBeCloseTo(neighbour.top, 0)
    expect(frame.height).toBeCloseTo(neighbour.height, 0)
    // The header holds the control above the code, which takes the rest of the row.
    expect(control.bottom).toBeLessThanOrEqual(block.getBoundingClientRect().top)
    expect(block.getBoundingClientRect().bottom).toBeCloseTo(frame.bottom - 1, 0)
    expect(block.scrollHeight).toBeGreaterThan(block.clientHeight)
  })

  it('is as wide as the cell in a Grid', () => {
    const { container } = render(
      <Grid columns={2} gap={4}>
        <div data-testid="neighbour" style={{ blockSize: '10rem' }} />
        <CodeBlock fill>pnpm install</CodeBlock>
      </Grid>,
      { container: host(900) },
    )
    const neighbour = screen.getByTestId('neighbour').getBoundingClientRect()
    expect(blockIn(container).getBoundingClientRect().width).toBeCloseTo(neighbour.width, 0)
  })

  it('is as wide as its code in a parent sized by its content, as a block that does not fill is', () => {
    const COMMAND = 'pnpm add @polymorph/react-ui'
    const { container } = render(
      <>
        <div data-testid="row" style={{ display: 'flex', alignItems: 'flex-start' }}>
          <CodeBlock fill>{COMMAND}</CodeBlock>
        </div>
        <div data-testid="fit" style={{ inlineSize: 'fit-content' }}>
          <CodeBlock fill>{COMMAND}</CodeBlock>
        </div>
        <div style={{ inlineSize: 'fit-content' }}>
          <CodeBlock>{COMMAND}</CodeBlock>
        </div>
      </>,
      { container: host(900) },
    )
    const [inRow, inFit, plain] = [
      ...container.querySelectorAll<HTMLElement>('[data-member="code-block"]'),
    ].map((block) => block.getBoundingClientRect().width) as [number, number, number]
    // Wider than its padding and border: the code sets its width.
    expect(plain).toBeGreaterThan(100)
    expect(inRow).toBeCloseTo(plain, 0)
    expect(inFit).toBeCloseTo(plain, 0)
  })

  it('stretches to a neighbour taller than its code as a plain block does', () => {
    const { container } = render(
      <Grid columns={2} gap={4}>
        <div data-testid="neighbour" style={{ blockSize: '20rem' }} />
        <CodeBlock fill>pnpm install</CodeBlock>
      </Grid>,
      { container: host(900) },
    )
    const neighbour = screen.getByTestId('neighbour').getBoundingClientRect()
    expect(blockIn(container).getBoundingClientRect().height).toBeCloseTo(neighbour.height, 0)
    expect(blockIn(container).hasAttribute('tabindex')).toBe(false)
  })

  it('shows two lines in a parent that gives it no height', () => {
    const { container } = render(<CodeBlock fill>{LINES}</CodeBlock>, { container: host(600) })
    const block = blockIn(container)
    expect(block.getBoundingClientRect().height).toBeCloseTo(lineOf(block) * 2 + chromeOf(block), 0)
    expect(block.scrollHeight).toBeGreaterThan(block.clientHeight)
  })
})

describe('CodeBlock draws a header with `title`', () => {
  it('draws the title above the code, outside the scroll, and names the region by it', () => {
    const { container } = render(
      <CodeBlock title="Setup prompt" maxLines={3}>
        {LINES}
      </CodeBlock>,
      { container: host(600) },
    )
    const block = blockIn(container)
    const title = screen.getByText('Setup prompt')
    expect(block.contains(title)).toBe(false)
    expect(title.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      block.getBoundingClientRect().top,
    )
    expect(block.getAttribute('aria-label')).toBe('Setup prompt')

    // The header stays where it is while the code scrolls.
    const top = title.getBoundingClientRect().top
    block.scrollTop = block.scrollHeight
    expect(title.getBoundingClientRect().top).toBe(top)
  })

  it('takes `label` over the title as the region’s name', () => {
    const { container } = render(
      <CodeBlock title="Setup prompt" label="Prompt to paste" maxLines={3}>
        {LINES}
      </CodeBlock>,
      { container: host(600) },
    )
    expect(blockIn(container).getAttribute('aria-label')).toBe('Prompt to paste')
  })

  it('draws the copy control at the header’s end as a CopyButton that shows its words', async () => {
    const written: string[] = []
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation((text: string) => {
      written.push(text)
      return Promise.resolve()
    })
    const { container } = render(
      <CodeBlock title="Setup prompt" copyable copyLabel="Copy prompt" copiedLabel="Copied">
        {LINES}
      </CodeBlock>,
      { container: host(600) },
    )
    const control = screen.getByRole('button', { name: 'Copy prompt' })
    expect(control.dataset['member']).toBe('copy-button')
    expect(control.hasAttribute('data-icon-only')).toBe(false)
    expect(control.textContent).toContain('Copy prompt')
    expect(blockIn(container).contains(control)).toBe(false)
    // No corner control and no corner reserve: the header holds the control.
    expect(blockIn(container).hasAttribute('data-copyable')).toBe(false)
    expect(container.querySelectorAll('button')).toHaveLength(1)

    fireEvent.click(control)
    await act(async () => {})
    expect(written).toEqual([LINES])
    expect(control.dataset['state']).toBe('copied')
    // One polite announcement: CopyButton's status region, and no corner region beside it.
    expect(container.querySelectorAll('[role="status"], [aria-live]')).toHaveLength(1)
    expect(container.querySelector('[role="status"]')?.textContent).toBe('Copied')
  })

  it('keeps the corner control without a title on a block that is not bounded', () => {
    const { container } = render(<CodeBlock copyable>pnpm add @polymorph/react-ui</CodeBlock>)
    const control = screen.getByRole('button', { name: 'Copy' })
    expect(control.dataset['member']).toBe('button')
    expect(control.hasAttribute('data-icon-only')).toBe(true)
    expect(blockIn(container).hasAttribute('data-copyable')).toBe(true)
  })
})

/**
 * A bounded block scrolls down, and its vertical scrollbar is drawn outside its
 * padding, at the inline end, where the corner control would sit. So a copyable
 * block with `maxLines` or `fill` draws its copy control in a header above the
 * scroll container, with no title when it is given none.
 */
describe('CodeBlock draws a header for the copy control of a bounded block', () => {
  const BOUNDED = {
    maxLines: () => (
      <CodeBlock copyable maxLines={3}>
        {LINES}
      </CodeBlock>
    ),
    fill: () => (
      <Grid columns={2} gap={4}>
        <div style={{ blockSize: '10rem' }} />
        <CodeBlock copyable fill>
          {LINES}
        </CodeBlock>
      </Grid>
    ),
  }

  for (const [form, draw] of Object.entries(BOUNDED)) {
    it(`draws the control beside no scroll container with ${form}`, () => {
      const { container } = render(draw(), { container: host(900) })
      const block = blockIn(container)
      const control = screen.getByRole('button', { name: 'Copy' })
      expect(block.scrollHeight).toBeGreaterThan(block.clientHeight)
      // A CopyButton that shows its words, outside the block, and no corner control or reserve.
      expect(control.dataset['member']).toBe('copy-button')
      expect(control.textContent).toContain('Copy')
      expect(block.contains(control)).toBe(false)
      expect(block.hasAttribute('data-copyable')).toBe(false)
      expect(container.querySelectorAll('button')).toHaveLength(1)
      // No title is drawn: the header holds the CopyButton and its status region alone.
      const header = block.parentElement?.firstElementChild as HTMLElement
      expect(header.contains(control)).toBe(true)
      expect([...header.children].filter((child) => child !== control)).toEqual([
        header.querySelector('[role="status"]'),
      ])
      const [button, scroll] = [control.getBoundingClientRect(), block.getBoundingClientRect()]
      const overlaps =
        button.left < scroll.right &&
        scroll.left < button.right &&
        button.top < scroll.bottom &&
        scroll.top < button.bottom
      expect(overlaps).toBe(false)
      expect(button.bottom).toBeLessThanOrEqual(scroll.top)
      expect(scroll.right - button.right).toBeLessThan(
        Number.parseFloat(getComputedStyle(block).paddingRight),
      )
    })
  }

  it('names the region by its default without a title', () => {
    const { container } = render(
      <CodeBlock copyable maxLines={3}>
        {LINES}
      </CodeBlock>,
      { container: host(600) },
    )
    expect(blockIn(container).getAttribute('aria-label')).toBe('Code block')
  })
})
