import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import {
  conversationPageLaw,
  type ConversationPageLawProps,
} from '@polymorph/conformance/conversation-page'
import { assertGoverned } from '@polymorph/react'
import { installTestTheme } from '@polymorph/engine/testing'
import { ConversationPage, type ConversationPageProps } from './ConversationPage'

/**
 * ConversationPage, in a real browser.
 *
 * The archetype's one decision is geometry, which needs a real browser. The
 * tests check that the thread takes the space above the composer, and that
 * the aside sits beside the thread when the page is wide and in a drawer when
 * it is narrow, with nothing dropped. They also check that the page declares
 * its scope on its own root like every other page. What the thread and the
 * composer keep while the aside comes and goes is the law's
 * (`@polymorph/conformance/conversation-page`), which this file calls for
 * React.
 */

beforeAll(installTestTheme)

conversationPageLaw({
  shell: 'React',
  mount({ props }) {
    let change: (next: Partial<ConversationPageLawProps>) => void = () => {}
    function Held() {
      const [held, setHeld] = useState(props)
      change = (next) => setHeld((was) => ({ ...was, ...next }))
      const page = {
        title: 'Chat',
        thread: (
          <div
            role="log"
            aria-label="Turns"
            tabIndex={0}
            style={{ blockSize: '100%', overflowY: 'auto' }}
          >
            <div style={{ blockSize: '2000px' }} />
          </div>
        ),
        composer: <textarea aria-label="Message" />,
      }
      return (
        <div style={{ inlineSize: `${held.width}px`, blockSize: '480px' }}>
          {held.aside ? (
            <ConversationPage {...page} aside={<p>artifact</p>} asideLabel="Artifact" />
          ) : (
            <ConversationPage {...page} />
          )}
        </div>
      )
    }
    render(<Held />)
    return Promise.resolve({ set: (next) => change(next) })
  },
})

function box(width: number): HTMLElement {
  const host = document.createElement('div')
  host.style.cssText = `width: ${width}px; height: 480px;`
  document.body.append(host)
  return host
}

const page = () => document.querySelector('[data-member="conversation-page"]') as HTMLElement

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<ConversationPageProps>(true)
  })
})

describe('the geometry', () => {
  it('declares the page scope on its root and composes the one h1', () => {
    const host = box(900)
    render(<ConversationPage title="Chat" thread={<p>thread</p>} composer={<p>composer</p>} />, {
      container: host,
    })
    expect(getComputedStyle(page()).getPropertyValue('--pm-page-padding-x').trim()).not.toBe('')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    host.remove()
  })

  it('puts the composer under the thread, at the bottom of the region', () => {
    const host = box(900)
    render(<ConversationPage title="Chat" thread={<p>thread</p>} composer={<p>composer</p>} />, {
      container: host,
    })
    const thread = screen.getByText('thread').getBoundingClientRect()
    const composer = screen.getByText('composer').getBoundingClientRect()
    expect(composer.top).toBeGreaterThan(thread.bottom)
    expect(composer.bottom).toBeGreaterThan(host.getBoundingClientRect().bottom - 60)
    host.remove()
  })
})

describe('the aside', () => {
  it('sits beside the thread when the page is wide', async () => {
    const host = box(1000)
    render(
      <ConversationPage
        title="Chat"
        thread={<p>thread</p>}
        composer={<p>composer</p>}
        aside={<p>artifact</p>}
        asideLabel="Artifact"
      />,
      { container: host },
    )
    await vi.waitFor(() => expect(page().dataset['aside']).toBe('split'))
    expect(screen.getByRole('separator', { name: 'Artifact' })).toBeTruthy()
    const thread = screen.getByText('thread').getBoundingClientRect()
    const artifact = screen.getByText('artifact').getBoundingClientRect()
    expect(artifact.left).toBeGreaterThan(thread.right)
    expect(screen.queryByRole('button', { name: 'Artifact' })).toBeNull()
    host.remove()
  })

  it('moves into a drawer when the page is narrow, and nothing is lost', async () => {
    const host = box(600)
    render(
      <ConversationPage
        title="Chat"
        thread={<p>thread</p>}
        composer={<p>composer</p>}
        aside={<p>artifact</p>}
        asideLabel="Artifact"
      />,
      { container: host },
    )
    await vi.waitFor(() => expect(page().dataset['aside']).toBe('drawer'))
    expect(screen.queryByRole('separator')).toBeNull()
    expect(screen.queryByText('artifact')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Artifact' }))
    await vi.waitFor(() => expect(screen.getByRole('dialog', { name: 'Artifact' })).toBeTruthy())
    expect(screen.getByText('artifact')).toBeTruthy()
    host.remove()
  })
})

/**
 * The ratio. The page passes SplitPane's `defaultRatio` and `onCommit` through, so a product
 * starts the thread at its own share and keeps where a person left the split. The split is drawn
 * once for the page's life, so where a person leaves it stays while the aside comes and goes.
 */
describe('the ratio', () => {
  function Page({
    aside,
    ...rest
  }: {
    aside: boolean
    defaultRatio?: number
    onCommit?: (ratio: number) => void
  }) {
    return aside ? (
      <ConversationPage
        title="Chat"
        thread={<p>thread</p>}
        composer={<p>composer</p>}
        aside={<p>artifact</p>}
        asideLabel="Artifact"
        {...rest}
      />
    ) : (
      <ConversationPage title="Chat" thread={<p>thread</p>} composer={<p>composer</p>} {...rest} />
    )
  }

  it('draws the split at 0.58 of the thread unless it is given a share', async () => {
    const host = box(1000)
    render(<Page aside />, { container: host })
    const separator = await screen.findByRole('separator', { name: 'Artifact' })
    expect(separator.getAttribute('aria-valuenow')).toBe('58')
    host.remove()
  })

  it('starts the thread at the share it is given, reports where a key leaves it, and keeps it while the aside comes and goes', async () => {
    const host = box(1000)
    const onCommit = vi.fn()
    const view = render(<Page aside defaultRatio={0.5} onCommit={onCommit} />, { container: host })
    const separator = await screen.findByRole('separator', { name: 'Artifact' })
    expect(separator.getAttribute('aria-valuenow')).toBe('50')
    separator.focus()
    await userEvent.keyboard('{ArrowRight}')
    await vi.waitFor(() => expect(separator.getAttribute('aria-valuenow')).toBe('52'))
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit.mock.calls[0]?.[0]).toBeCloseTo(0.52, 5)
    view.rerender(<Page aside={false} defaultRatio={0.5} onCommit={onCommit} />)
    await vi.waitFor(() => expect(screen.queryByRole('separator')).toBeNull())
    view.rerender(<Page aside defaultRatio={0.5} onCommit={onCommit} />)
    const again = await screen.findByRole('separator', { name: 'Artifact' })
    expect(again.getAttribute('aria-valuenow')).toBe('52')
    host.remove()
  })
})
