import { describe, expect, it } from 'vitest'

import { SERVICES } from '../data/catalog'
import type { Service } from '../data/types'
import { releasesOf, seedState } from '../state/state'
import { codeBetween, configAt, configText, releasesBetween } from './config'

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)
const rates = SERVICES.find((service) => service.id === 'rates') as Service
const own = releasesOf(seedState(NOW)).filter((release) => release.serviceId === 'rates')

describe('configAt', () => {
  it('names the version and its image', () => {
    const config = configAt(rates, 'production', own, '2.41.0')
    expect(config.version).toBe('2.41.0')
    expect(config.image).toBe('registry.parcelwise.example/rates:2.41.0')
  })

  it('differs between two versions by what the releases between them changed', () => {
    const before = configText(configAt(rates, 'production', own, '2.40.3'))
    const after = configText(configAt(rates, 'production', own, '2.41.0'))
    expect(before).not.toBe(after)
  })
})

describe('releasesBetween', () => {
  it('is the same whichever version is named first, and empty for one version', () => {
    const forward = releasesBetween(own, '2.40.3', '2.41.0')
    expect(forward.map((release) => release.version)).toEqual(['2.41.0'])
    expect(releasesBetween(own, '2.41.0', '2.40.3')).toEqual(forward)
    expect(releasesBetween(own, '2.41.0', '2.41.0')).toEqual([])
    expect(releasesBetween(own, '0.0.0', '2.41.0')).toEqual([])
  })
})

describe('codeBetween', () => {
  it('swaps its sides when going back', () => {
    const forward = codeBetween(own, '2.40.3', '2.41.0')
    const back = codeBetween(own, '2.41.0', '2.40.3')
    expect(forward.after).toContain('pricingCache')
    expect(back).toEqual({ before: forward.after, after: forward.before })
  })
})
