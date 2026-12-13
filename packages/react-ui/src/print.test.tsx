import { CalendarDate, CalendarDateTime } from '@internationalized/date'
import { cleanup, render } from '@testing-library/react'
import { cdp } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { NO_MEDIA_EMULATION } from '@polymorph/conformance/engines'

import { AppShell } from './archetypes/AppShell'
import { DetailPage } from './archetypes/DetailPage'
import { Card } from './structure/Card'
import { EventCalendar } from './structure/EventCalendar'
import { Text } from './structure/Text'

/**
 * A page printed from inside AppShell, and the members that hold a page and
 * scroll on screen: on paper nothing is cut at the height of the screen. The
 * frame and its content region grow to what they hold, the navigation and the
 * frame's bars are left out, and a box that scrolls on screen is as long as
 * its content.
 *
 * The test prints by emulating the print medium through Chromium's DevTools
 * session, which Playwright opens only in Chromium (`NO_MEDIA_EMULATION` in
 * `packages/conformance/src/engines.ts`). A box clips when its content is
 * taller than its own box: `scrollHeight` past `clientHeight`.
 */

beforeAll(installTestTheme)

/** Chromium's DevTools session, which the Playwright provider hands a test. */
const devtools = () =>
  cdp() as unknown as { send(method: string, params: Record<string, unknown>): Promise<unknown> }

async function printing<T>(read: () => T): Promise<T> {
  await devtools().send('Emulation.setEmulatedMedia', { media: 'print' })
  try {
    return read()
  } finally {
    await devtools().send('Emulation.setEmulatedMedia', { media: '' })
  }
}

afterEach(cleanup)

const PARAGRAPHS = Array.from({ length: 120 }, (_, index) => `Line ${index + 1} of the invoice.`)

/** Every box in `root` whose content is taller than it and that scrolls or clips it. */
function clipped(root: Element): string[] {
  return [root, ...root.querySelectorAll('*')]
    .filter((element) => {
      const style = getComputedStyle(element)
      if (style.display === 'none' || !/auto|scroll/.test(style.overflowY)) return false
      return element.scrollHeight > element.clientHeight + 1
    })
    .map((element) => `${element.tagName.toLowerCase()}.${element.className}`)
}

describe.skipIf(NO_MEDIA_EMULATION)('printing', () => {
  it('prints the whole page inside AppShell, without its navigation and bars', async () => {
    const { container } = render(
      <AppShell
        contentLayout="page"
        brand={<Text>Ledger</Text>}
        sidebar={<AppShell.NavItem label="Invoices" href="/invoices" current />}
        topbar={{ trailing: <Text>Signed in</Text> }}
      >
        {PARAGRAPHS.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </AppShell>,
    )
    const main = container.querySelector('main') as HTMLElement
    const nav = container.querySelector('nav') as HTMLElement
    const header = container.querySelector('header') as HTMLElement

    // On screen the region is the viewport's height and scrolls.
    expect(main.scrollHeight).toBeGreaterThan(main.clientHeight + 1)

    const paper = await printing(() => ({
      clipped: clipped(container),
      main: main.getBoundingClientRect().height,
      content: main.scrollHeight,
      document: document.documentElement.scrollHeight,
      nav: getComputedStyle(nav).display,
      header: getComputedStyle(header).display,
    }))
    expect(paper.clipped).toEqual([])
    expect(paper.main).toBeGreaterThanOrEqual(paper.content - 1)
    expect(paper.document).toBeGreaterThanOrEqual(paper.content)
    expect(paper.nav).toBe('none')
    expect(paper.header).toBe('none')
  })

  it('prints an aside that stays in view on screen whole', async () => {
    const { container } = render(
      <DetailPage
        title="Rotate the signing keys"
        stickyAside
        aside={
          <Card>
            {PARAGRAPHS.map((line) => (
              <Text key={line}>{line}</Text>
            ))}
          </Card>
        }
      >
        <Text>The runbook.</Text>
      </DetailPage>,
    )
    expect(await printing(() => clipped(container))).toEqual([])
  })

  it('prints every hour of a week', async () => {
    const day = (hour: number) => new CalendarDateTime(2026, 7, 15, hour)
    const { container } = render(
      <EventCalendar
        label="Team schedule"
        defaultView="week"
        defaultDate={new CalendarDate(2026, 7, 15)}
        events={[
          { id: 'early', title: 'Early call', start: day(6), end: day(7) },
          { id: 'late', title: 'Late call', start: day(21), end: day(22) },
        ]}
      />,
    )
    expect(clipped(container)).not.toEqual([])
    expect(await printing(() => clipped(container))).toEqual([])
  })
})
