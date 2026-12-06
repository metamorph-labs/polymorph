import { cleanup, render, screen, within } from '@testing-library/react'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { installTestTheme } from '@polymorph/engine/testing'
import { FormField } from '../controls/FormField'
import { OTPInput } from '../controls/OTPInput'
import { SegmentedControl } from '../controls/SegmentedControl'
import { Stack } from '../layout/Stack'
import { Stepper } from '../structure/Stepper'
import { Table } from '../structure/Table'
import { AppShell } from './AppShell'
import { AuthPage } from './AuthPage'

beforeAll(installTestTheme)
afterEach(async () => {
  cleanup()
  await page.viewport(1280, 800)
})

it('keeps every navigation label and the full content width after a collapsed desktop is resized', async () => {
  render(
    <AppShell
      defaultCollapsed
      contentLayout="page"
      sidebar={<AppShell.NavItem label="Personal details" href="/profile" />}
    >
      <p>Current profile</p>
    </AppShell>,
  )
  await page.viewport(320, 740)
  const main = screen.getByRole('main')
  await vi.waitFor(() => expect(main.getBoundingClientRect().width).toBe(320))
  await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
  const link = screen.getByRole('link', { name: 'Personal details' })
  await vi.waitFor(() => expect(link.getBoundingClientRect().left).toBeGreaterThanOrEqual(0))
  expect(within(link).getByText('Personal details').getBoundingClientRect().width).toBeGreaterThan(
    1,
  )
  expect(main.scrollWidth).toBe(main.clientWidth)
})

it('fits the auth card, setup image and all six verification cells at 320px', async () => {
  await page.viewport(320, 740)
  render(
    <AuthPage title="Verify your account" brand="Template account">
      <Stack gap={4}>
        <img
          width={320}
          height={320}
          alt="Authenticator setup"
          src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'/%3E"
        />
        <FormField label="Verification code">
          <OTPInput defaultValue="123456" />
        </FormField>
      </Stack>
    </AuthPage>,
  )
  const main = screen.getByRole('main')
  expect(main.scrollWidth).toBe(main.clientWidth)
  // The image is as wide as the window, so no card with an inset holds it whole. It shrinks to
  // the card's column and keeps its proportions.
  const image = screen.getByRole('img')
  const column = (image.parentElement as HTMLElement).getBoundingClientRect().width
  expect(column).toBeLessThan(320)
  expect(image.getBoundingClientRect().width).toBeCloseTo(column, 0)
  expect(image.getBoundingClientRect().height).toBeCloseTo(column, 0)
  const input = screen.getByLabelText('Verification code')
  const group = input.parentElement!
  expect(group.scrollWidth).toBe(group.clientWidth)
  expect(group.lastElementChild!.getBoundingClientRect().right).toBeLessThanOrEqual(320)
  expect((input as HTMLInputElement).value).toBe('123456')
})

it('contains wide records inside the table while long page text wraps', async () => {
  await page.viewport(320, 740)
  render(
    <AppShell sidebar={<span>Navigation</span>} contentLayout="page">
      <Stack gap={4}>
        <p>{'long-subject-identifier'.repeat(20)}</p>
        <Table label="Records">
          <Table.Head>
            <Table.Row>
              <Table.Header>Subject</Table.Header>
              <Table.Header>Details</Table.Header>
              <Table.Header>Actions</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            <Table.Row>
              <Table.Cell>{'subject'.repeat(30)}</Table.Cell>
              <Table.Cell>{'detail'.repeat(100)}</Table.Cell>
              <Table.Cell>Review current record</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>
      </Stack>
    </AppShell>,
  )
  const main = screen.getByRole('main')
  await vi.waitFor(() => expect(main.scrollWidth).toBe(main.clientWidth))
  const table = screen.getByRole('table')
  const wrapper = table.parentElement!
  await vi.waitFor(() => expect(wrapper.getAttribute('tabindex')).toBe('0'))
  expect(wrapper.getBoundingClientRect().right).toBeLessThanOrEqual(320)
  wrapper.scrollLeft = wrapper.scrollWidth
  expect(wrapper.scrollLeft).toBeGreaterThan(0)
})

/** How many lines an element's text is drawn on. */
function lines(element: Element): number {
  const range = document.createRange()
  range.selectNodeContents(element)
  return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size
}

it('keeps each member’s text minimum inside the shell, so words break between them at 320px', async () => {
  await page.viewport(320, 740)
  render(
    <AppShell sidebar={<AppShell.NavItem label="Inbox" href="#inbox" />} contentLayout="page">
      <Stack gap={4}>
        <Stepper
          activeIndex={1}
          steps={[{ label: 'Choose dates' }, { label: 'Pick a room' }, { label: 'Your details' }]}
        />
        <SegmentedControl
          label="Show"
          value="upcoming"
          options={[
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'archived', label: 'Archived' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
        <Table label="Records">
          <Table.Head>
            <Table.Row>
              <Table.Header>Requester</Table.Header>
              <Table.Header>Subject</Table.Header>
              <Table.Header>Assignee</Table.Header>
              <Table.Header>Opened</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            <Table.Row>
              <Table.Cell>Rowan Ellis</Table.Cell>
              <Table.Cell>Refund for a duplicate charge</Table.Cell>
              <Table.Cell>Ada Lovelace</Table.Cell>
              <Table.Cell>Yesterday</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>
      </Stack>
    </AppShell>,
  )
  const main = screen.getByRole('main')
  await vi.waitFor(() => expect(main.scrollWidth).toBe(main.clientWidth))
  // A word is never broken letter by letter: a label of N words is on N lines at most.
  const labels = [
    'Choose dates',
    'Pick a room',
    'Your details',
    'Upcoming',
    'Archived',
    'Cancelled',
    'Requester',
    'Assignee',
  ]
  for (const text of labels) {
    const element = screen.getAllByText(text)[0] as HTMLElement
    expect(lines(element), text).toBeLessThanOrEqual(text.split(' ').length)
  }
})
