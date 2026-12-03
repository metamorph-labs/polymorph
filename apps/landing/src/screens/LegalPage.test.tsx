import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { PRIVACY, TERMS } from '../content/legal'
import { LEGAL } from '../words/pages'

describe('Legal pages', () => {
  it('draws the terms with a table of contents for every section, and no fault', async () => {
    const { container } = open('/terms')
    expect(screen.getByRole('heading', { level: 1, name: TERMS.title })).toBeTruthy()
    const toc = screen.getByRole('navigation', { name: LEGAL.toc })
    for (const section of TERMS.sections) {
      expect(within(toc).getByRole('link', { name: section.title })).toBeTruthy()
      expect(screen.getByRole('heading', { level: 2, name: section.title })).toBeTruthy()
    }
    expect(await faults(container)).toEqual([])
  })

  it('goes from the terms to the privacy policy', async () => {
    open('/terms')
    const nav = screen.getByRole('navigation', { name: LEGAL.nav.label })
    await userEvent.click(within(nav).getByRole('link', { name: LEGAL.nav.privacy }))
    expect(await screen.findByRole('heading', { level: 1, name: PRIVACY.title })).toBeTruthy()
  })

  it('draws the privacy policy with no fault', async () => {
    const { container } = open('/privacy')
    expect(screen.getByRole('heading', { level: 2, name: PRIVACY.sections[2]!.title })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })
})
