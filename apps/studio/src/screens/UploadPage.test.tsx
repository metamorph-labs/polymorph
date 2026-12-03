import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4GBgYGJAQoAHxcCAr7cWDkAAAAASUVORK5CYII='

function png(name: string): File {
  const bytes = Uint8Array.from(atob(PIXEL), (letter) => letter.charCodeAt(0))
  return new File([bytes], name, { type: 'image/png' })
}

const input = () => document.querySelector('input[type="file"]') as HTMLInputElement

describe('Adding pictures', () => {
  it('reads a picture in the browser and adds it to the library', async () => {
    const { container } = open('/library/add')
    expect(screen.getByRole('heading', { level: 1, name: 'Add pictures' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.upload(input(), png('rock_pool-01.png'))
    await userEvent.click(await screen.findByRole('button', { name: 'Add 1 picture' }))
    expect(await screen.findByText('1 picture added to the library.')).toBeTruthy()
    expect(await screen.findByRole('heading', { level: 1, name: 'Library' })).toBeTruthy()
    expect(await screen.findByText('48 pictures')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'rock pool 01' })).toBeTruthy()
  })

  it('refuses a file that is not a picture, one that is damaged and one that is too large', async () => {
    const { container } = open('/library/add')
    await userEvent.click(screen.getByRole('button', { name: 'Try it with four sample files' }))
    expect((await screen.findAllByText(/^Not a picture./)).length).toBeGreaterThan(0)
    expect(
      (await screen.findAllByText(/could not open this file as a picture/)).length,
    ).toBeGreaterThan(0)
    expect((await screen.findAllByText(/is over the 8 MB limit/)).length).toBeGreaterThan(0)
    expect(await screen.findByRole('button', { name: 'Add 1 picture' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('will not add nothing', async () => {
    open('/library/add')
    await userEvent.click(screen.getByRole('button', { name: 'Add to the library' }))
    expect((await screen.findAllByText('Add at least one picture first.')).length).toBeGreaterThan(
      0,
    )
  })
})
