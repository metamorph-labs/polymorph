import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { EmptyState } from './EmptyState'

/**
 * EmptyState's title is a heading at the level the page's outline gives it
 * (`design/components/empty-state.md`): `<h2>` by default, `<h3>` or `<h4>` inside a titled
 * section, and the same recipe at every level.
 */

beforeAll(installTestTheme)

describe('the title', () => {
  it('is a level-2 heading by default', () => {
    render(<EmptyState title="No tickets yet" />)
    expect(screen.getByRole('heading', { name: 'No tickets yet', level: 2 })).toBeTruthy()
  })

  it('takes the level the outline gives it, and draws the same at every level', () => {
    render(
      <>
        <EmptyState title="At level two" />
        <EmptyState title="At level three" headingLevel={3} />
        <EmptyState title="At level four" headingLevel={4} />
      </>,
    )
    const two = screen.getByRole('heading', { name: 'At level two', level: 2 })
    const three = screen.getByRole('heading', { name: 'At level three', level: 3 })
    const four = screen.getByRole('heading', { name: 'At level four', level: 4 })
    const size = (element: HTMLElement) => getComputedStyle(element).fontSize
    expect(size(three)).toBe(size(two))
    expect(size(four)).toBe(size(two))
  })
})
