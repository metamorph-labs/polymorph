import { describe, expect, it } from 'vitest'

import { CONTENT_ADDRESS_CASES } from '../../engine/src/address-cases'
import { contentAddress } from '../../engine/src/address'
import { addressFault, addressListFault } from './urls'

/**
 * The screen's copy of the engine's rule for an address from content (`urls.ts`). This package
 * depends on no other at run time, so it keeps its own copy, which also says why an address is
 * refused. Both answer every case of the engine's table (`address-cases.ts`) as the table does,
 * so a screen a model writes, a reply's Markdown and a cited source refuse the same addresses.
 */
describe('the screen’s address rule is the engine’s', () => {
  it('answers every case of the shared table as the table does', () => {
    expect(CONTENT_ADDRESS_CASES.length).toBeGreaterThan(30)
    for (const { address, allowed } of CONTENT_ADDRESS_CASES) {
      expect(addressFault(address) === null, JSON.stringify(address)).toBe(allowed)
      expect(contentAddress(address) !== null, JSON.stringify(address)).toBe(allowed)
    }
  })

  it('reads each candidate of a set of files by the same rule, and each descriptor as a width or a density', () => {
    for (const { address, allowed } of CONTENT_ADDRESS_CASES) {
      // A candidate's address ends at a space, so an address with a space inside is not one.
      const candidate = address.replace(/^ +| +$/g, '')
      if (candidate.includes(' ') || candidate === '') continue
      expect(addressListFault(`${candidate} 2x`) === null, JSON.stringify(address)).toBe(allowed)
    }
    expect(addressListFault('/a.jpg 1x, /b.jpg 1.5x, /c.jpg 640w')).toBeNull()
    expect(addressListFault('/a.jpg 1x, b.jpg 2x')).toContain('bare name')
    expect(addressListFault('/a.jpg javascript:alert(1)')).toContain('where a width or a density')
  })
})
