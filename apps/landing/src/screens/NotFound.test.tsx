import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { HOME, SITE } from '../words/site'

describe('Not found', () => {
  it('says there is nothing here and leads home, with no fault', async () => {
    const { container } = open('/nowhere/at-all')
    expect(screen.getByRole('heading', { level: 1, name: SITE.notFound.title })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('link', { name: SITE.notFound.home }))
    expect(await screen.findByRole('heading', { level: 1, name: HOME.title })).toBeTruthy()
  })
})
