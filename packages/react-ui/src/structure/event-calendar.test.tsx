import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { installTestTheme } from '@polymorph/engine/testing'
import { EventCalendar, type EventCalendarProps } from './EventCalendar'

/**
 * DECIDE: what is worth a real browser.
 *
 * This project's component tests run in chromium, so the claims worth writing
 * here are the ones only a browser can settle: computed geometry against a
 * token, a focus order, a state that a substrate — not a prop — produces. Claims
 * the states fixture already makes do not need restating; `laws.test.tsx`
 * renders every entry and audits it.
 */

beforeAll(installTestTheme)

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<EventCalendarProps>(true)
  })
})

describe('EventCalendar', () => {
  it('renders what it was handed', () => {
    render(<EventCalendar label="A event-calendar" />)
    expect(screen.getByText('A event-calendar')).toBeTruthy()
  })
})
