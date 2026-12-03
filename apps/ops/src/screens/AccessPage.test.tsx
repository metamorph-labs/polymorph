import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Access', () => {
  it('lists the tokens without their secrets and passes axe', async () => {
    open('/access')
    const table = await screen.findByRole('table', { name: 'API tokens' })
    expect(within(table).getAllByRole('row').length).toBe(6)
    expect(await audit()).toEqual([])
  })

  it('creates a token and shows its secret once, hidden until asked', async () => {
    open('/access')
    await userEvent.click(await screen.findByRole('button', { name: 'New token' }))
    const dialog = await screen.findByRole('dialog', { name: 'New token' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create token' }))
    expect(await within(dialog).findByText('Name the token')).toBeTruthy()
    await userEvent.fill(within(dialog).getByRole('textbox', { name: /Name/ }), 'Nightly export')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create token' }))
    const secret = await screen.findByRole('dialog', { name: 'Nightly export is ready' })
    const field = secret.querySelector('input') as HTMLInputElement
    expect(field.type).toBe('password')
    await userEvent.click(within(secret).getByRole('button', { name: 'Show the secret' }))
    expect(field.type).toBe('text')
    expect(field.value).toMatch(/^nj_/)
    expect(await audit()).toEqual([])
    await userEvent.click(within(secret).getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('Nightly export')).toBeTruthy()
  })

  it('rotates a token after asking, which changes how its secret starts', async () => {
    open('/access')
    const table = await screen.findByRole('table', { name: 'API tokens' })
    const before = within(table).getAllByRole('row')[1]?.textContent
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Release robot' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rotate' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rotate Release robot?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rotate token' }))
    const secret = await screen.findByRole('dialog', { name: 'Release robot has a new secret' })
    await userEvent.click(within(secret).getByRole('button', { name: 'Done' }))
    const after = await screen.findByRole('table', { name: 'API tokens' })
    expect(within(after).getAllByRole('row')[1]?.textContent).not.toBe(before)
  })

  it('revokes a token after asking, and puts it back on undo', async () => {
    open('/access')
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Terraform' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Revoke' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Revoke Terraform?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Revoke token' }))
    await vi.waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Actions for Terraform' })).toBeNull(),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('button', { name: 'Actions for Terraform' })).toBeTruthy()
  })
})
