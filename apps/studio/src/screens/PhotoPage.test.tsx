import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('A picture', () => {
  it('shows what it is, its palette and where it lives', async () => {
    const { container } = open('/photos/three-ridges')
    expect(screen.getByRole('heading', { level: 1, name: 'Three ridges in haze' })).toBeTruthy()
    expect(screen.getByText('1500 × 1000')).toBeTruthy()
    expect(screen.getByText('3:2')).toBeTruthy()
    expect(screen.getAllByRole('link', { name: 'High ground' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /^Copy #/ })).toHaveLength(5)
    expect(await faults(container)).toEqual([])
  })

  it('is renamed in its title', async () => {
    open('/photos/three-ridges')
    await userEvent.click(screen.getByRole('button', { name: 'Rename: Picture name' }))
    const field = await screen.findByRole('textbox', { name: 'Picture name' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Ridges, morning{Enter}')
    expect(await screen.findByText('Renamed.')).toBeTruthy()
    expect(await screen.findByRole('heading', { level: 1, name: 'Ridges, morning' })).toBeTruthy()
  })

  it('is starred from its page and by its key', async () => {
    open('/photos/three-ridges')
    const before = screen.queryByRole('button', { name: 'Unstar' }) !== null
    await userEvent.click(screen.getByRole('button', { name: before ? 'Unstar' : 'Star' }))
    expect(await screen.findByRole('button', { name: before ? 'Star' : 'Unstar' })).toBeTruthy()
    await userEvent.keyboard('s')
    expect(await screen.findByRole('button', { name: before ? 'Unstar' : 'Star' })).toBeTruthy()
  })

  it('steps to the next picture on J and back on K', async () => {
    open('/photos/three-ridges')
    await userEvent.keyboard('j')
    await screen.findByRole('button', { name: 'Previous picture' })
    const next = screen.getByRole('heading', { level: 1 }).textContent
    expect(next).not.toBe('Three ridges in haze')
    await userEvent.keyboard('k')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Three ridges in haze' }),
    ).toBeTruthy()
  })

  it('compares the version before with the current one, and restores an older one', async () => {
    const { container } = open('/photos/lighthouse-gull-point')
    await userEvent.click(screen.getByRole('tab', { name: /^Versions/ }))
    expect(await screen.findByText(/^Version 1, before/)).toBeTruthy()
    expect(screen.getByText(/^Version 2, now/)).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('radio', { name: 'Before' }))
    expect(screen.queryByText(/^Version 2, now/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Restore version 1' }))
    expect(await screen.findByText('Version 1 is the picture again.')).toBeTruthy()
    const table = screen.getByRole('table', { name: 'Every version of this picture' })
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })

  it('opens large from its key', async () => {
    open('/photos/three-ridges')
    await userEvent.keyboard('f')
    expect(await screen.findByRole('dialog', { name: 'Pictures, large' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
  })

  it('says so when its file is missing, and offers what can be done', async () => {
    const { container } = open('/photos/harbour-crane')
    expect(await screen.findByText('The file is missing')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete the entry' })).toBeTruthy()
    expect(screen.getByText('There is no file to measure colours from.')).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('says so when the address names no picture', () => {
    open('/photos/nope')
    expect(screen.getByRole('heading', { level: 1, name: 'No picture here' })).toBeTruthy()
  })
})

describe('The editor', () => {
  it('crops, turns and saves a new version', async () => {
    const { container } = open('/photos/three-ridges/edit')
    expect(
      await screen.findByRole('button', { name: 'Turn a quarter turn' }, { timeout: 5000 }),
    ).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('combobox', { name: 'Crop' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Square, 1:1' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Turn a quarter turn' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mirror' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save as a new version' }))
    expect(await screen.findByText('Saved as version 2.', {}, { timeout: 5000 })).toBeTruthy()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Three ridges in haze' }),
    ).toBeTruthy()
    expect(screen.getByText('1:1')).toBeTruthy()
  })

  it('saves a copy beside the picture', async () => {
    open('/photos/three-ridges/edit?as=copy')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Save as a copy' }, { timeout: 5000 }),
    )
    expect(
      await screen.findByText('Saved as “Three ridges in haze, copy”.', {}, { timeout: 5000 }),
    ).toBeTruthy()
  })

  it('has nothing to open for a picture whose file is missing', async () => {
    open('/photos/harbour-crane/edit')
    expect(await screen.findByText('There is no file to edit')).toBeTruthy()
  })
})
