import { render, screen } from '@testing-library/react'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { createAgentBridge } from '@polymorph/engine/agent'
import { agentRegistrations, installTestTheme } from '@polymorph/engine/testing'
import { Button } from '../controls/Button'
import { tokenLength } from '../controls/token-probe'
import { ConfirmDialog } from './ConfirmDialog'

/**
 * The React ConfirmDialog (`design/components/confirm-dialog.md`): where focus starts, the footer
 * on a phone, which is Dialog's, and an agent. An agent reads the dialog and cancels it, and it
 * cannot confirm. The confirm Button, the phrase field and the Dialog the member draws are
 * withheld, so no snapshot, query or step reaches them; the trigger stays the application's.
 */

beforeAll(installTestTheme)

const withheldIds = (member: string) =>
  agentRegistrations()
    .filter((registration) => registration.member === member)
    .map((registration) => registration.id)

async function opened(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const onConfirm = vi.fn()
  const onOpenChange = vi.fn()
  const view = render(
    <ConfirmDialog
      trigger={<Button variant="ghost" tone="neutral" label="Remove the project" />}
      title="Delete the acme-billing project?"
      description="Its tickets, members and settings are deleted with it."
      confirmLabel="Delete project"
      confirmWith="acme-billing"
      onConfirm={onConfirm}
      onOpenChange={onOpenChange}
      {...props}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Remove the project' }))
  await vi.waitFor(() => expect(screen.getByRole('alertdialog')).toBeTruthy())
  return { onConfirm, onOpenChange, unmount: view.unmount }
}

/**
 * Where focus starts follows the tone (`confirm-dialog.md`, Initial focus), however the dialog
 * opens: here the application opens it with `open`, as a form's submit opens a confirm of what it
 * sends, with no trigger.
 */
describe('initial focus, opened by the application', () => {
  function Opened({ tone, description }: { tone: 'danger' | 'accent'; description?: string }) {
    return (
      <ConfirmDialog
        open
        tone={tone}
        title="Send the order?"
        description={description}
        confirmLabel="Send the order"
        cancelLabel="Keep editing"
        onConfirm={() => {}}
      />
    )
  }

  it('starts on the confirm at the accent tone, so Enter does what the dialog asks', async () => {
    render(<Opened tone="accent" description="It goes to the kitchen at once." />)
    const confirm = await screen.findByRole('button', { name: 'Send the order' })
    await vi.waitFor(() => expect(document.activeElement).toBe(confirm))
  })

  it('starts on cancel at the danger tone, so Enter destroys nothing', async () => {
    render(<Opened tone="danger" description="It goes to the kitchen at once." />)
    const cancel = await screen.findByRole('button', { name: 'Keep editing' })
    await vi.waitFor(() => expect(document.activeElement).toBe(cancel))
  })

  it('draws the title alone and is described by nothing when no description is given', async () => {
    render(<Opened tone="accent" />)
    const dialog = await screen.findByRole('dialog', { name: 'Send the order?' })
    const described = dialog.getAttribute('aria-describedby')
    expect(described === null ? null : document.getElementById(described)).toBeNull()
    // A description is a paragraph under the title; nothing else in the panel is one.
    expect(dialog.querySelector('p')).toBeNull()
  })
})

/**
 * The two Buttons are the footer's own children, so on a phone they take Dialog's footer
 * (`dialog.md`, "The footer on a phone"): stacked, each the panel's width, cancel above the
 * confirm, and in the full-screen form at the bottom edge of the screen. Measured at 390 by 844.
 */
describe('on a phone', () => {
  afterEach(async () => {
    await page.viewport(1280, 800)
  })

  for (const presentation of ['auto', 'sheet'] as const) {
    it(`stacks cancel above the confirm, each the panel’s width, in the ${presentation === 'auto' ? 'full-screen form' : 'sheet'}`, async () => {
      await page.viewport(390, 844)
      render(
        <ConfirmDialog
          open
          presentation={presentation}
          title="Discard this ticket?"
          description="Its replies are deleted with it."
          confirmLabel="Discard"
          onConfirm={() => {}}
        />,
      )
      const dialog = await screen.findByRole('alertdialog', { name: 'Discard this ticket?' })
      const footer = dialog.querySelector('[data-dialog-part="footer"]') as HTMLElement
      const inset = Number.parseFloat(tokenLength('--pm-inset-surface-narrow'))
      // Waits for the entrance to end, which moves and scales the boxes.
      await vi.waitFor(() => {
        const box = footer.getBoundingClientRect()
        const cancel = screen.getByRole('button', { name: 'Cancel' }).getBoundingClientRect()
        const confirm = screen.getByRole('button', { name: 'Discard' }).getBoundingClientRect()
        expect(box.width).toBeCloseTo(window.innerWidth - inset * 2, 0)
        expect(cancel.width).toBeCloseTo(box.width, 0)
        expect(confirm.width).toBeCloseTo(box.width, 0)
        expect(confirm.top).toBeGreaterThanOrEqual(cancel.bottom)
        expect(box.bottom).toBeCloseTo(window.innerHeight - inset, 0)
      })
    })
  }
})

describe('an agent', () => {
  it('lists the ConfirmDialog in place of what it holds, and the trigger outside it', async () => {
    await opened()
    const bridge = createAgentBridge()
    try {
      const members = bridge.snapshot().members
      expect(members.map((member) => [member.member, member.name])).toEqual([
        ['Button', 'Remove the project'],
        ['ConfirmDialog', 'Delete the acme-billing project?'],
      ])
      expect(members[1]).toMatchObject({
        state: { open: true, pending: false },
        actions: [{ name: 'cancel' }],
      })
      expect(bridge.query({ name: 'Delete project' })).toEqual([])
      for (const member of ['Dialog', 'Input', 'FormField']) {
        expect(bridge.query({ member }), member).toEqual([])
      }
    } finally {
      bridge.dispose()
    }
  })

  it('registers no Dialog of its own, open or closed', async () => {
    const { unmount } = await opened()
    expect(withheldIds('Dialog')).toEqual([])
    unmount()
    render(
      <ConfirmDialog
        title="Delete the acme-billing project?"
        description="Its tickets, members and settings are deleted with it."
        confirmLabel="Delete project"
        onConfirm={() => {}}
        open={false}
      />,
    )
    const bridge = createAgentBridge()
    try {
      expect(withheldIds('Dialog')).toEqual([])
      // Closed, the ConfirmDialog is registered and has no panel, so the bridge lists nothing.
      expect(withheldIds('ConfirmDialog')).toHaveLength(1)
      expect(bridge.snapshot().members).toEqual([])
    } finally {
      bridge.dispose()
    }
  })

  it('cannot press the confirm or type the phrase, by a target or by an id', async () => {
    const { onConfirm } = await opened()
    const bridge = createAgentBridge({ confirm: () => true })
    try {
      const field = screen.getByRole('textbox')
      const steps = [
        { target: { member: 'Button', name: 'Delete project' }, action: 'press' },
        { target: { member: 'Input' }, action: 'fill', value: 'acme-billing' },
        { target: { member: 'Dialog' }, action: 'close' },
        ...withheldIds('Input').map((id) => ({ id, action: 'fill', value: 'acme-billing' })),
        ...withheldIds('Button')
          .filter((id) => !bridge.snapshot().members.some((member) => member.id === id))
          .map((id) => ({ id, action: 'press' })),
      ]
      expect(steps.length).toBeGreaterThan(4)
      for (const step of steps) {
        const { results } = await bridge.act([step])
        expect(results[0], JSON.stringify(step)).toMatchObject({
          ok: false,
          error: { code: 'unknown-member' },
        })
      }
      expect(onConfirm).not.toHaveBeenCalled()
      expect(field).toHaveProperty('value', '')
      expect(screen.getByRole('alertdialog')).toBeTruthy()
    } finally {
      bridge.dispose()
    }
  })

  it('cancels as the person’s Cancel does, and is refused while the confirmed action runs', async () => {
    const { onOpenChange, unmount } = await opened({ confirmWith: undefined })
    const bridge = createAgentBridge()
    try {
      const dialog = bridge.snapshot().members.find((member) => member.member === 'ConfirmDialog')
      const { results } = await bridge.act([{ id: dialog?.id, action: 'cancel' }])
      expect(results[0]).toMatchObject({ ok: true, changed: { open: { from: true, to: false } } })
      expect(onOpenChange).toHaveBeenLastCalledWith(false)
      await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    } finally {
      bridge.dispose()
    }

    // A person confirms an action that has not settled: the dialog is pending.
    unmount()
    await opened({ confirmWith: undefined, onConfirm: () => new Promise<void>(() => {}) })
    await userEvent.click(screen.getByRole('button', { name: 'Delete project' }))
    const pending = createAgentBridge()
    try {
      const member = pending.snapshot().members.find((each) => each.member === 'ConfirmDialog')
      await vi.waitFor(() =>
        expect(pending.snapshot().members.find((each) => each.id === member?.id)?.state).toEqual({
          open: true,
          pending: true,
        }),
      )
      const { results } = await pending.act([{ id: member?.id, action: 'cancel' }])
      expect(results[0]).toMatchObject({
        ok: false,
        error: { code: 'failed', message: expect.stringContaining('cannot be cancelled') },
      })
      expect(screen.getByRole('alertdialog')).toBeTruthy()
    } finally {
      pending.dispose()
    }
  })
})
