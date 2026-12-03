import { describe, expect, it } from 'vitest'

import { accountsMatching } from '../logic/query'
import { testData } from '../test/data'
import { opsOf, ruleFor, ruleText, shapeOf, valuesOf } from './rules'

describe('a segment rule', () => {
  it('reads in words', () => {
    expect(ruleText({ field: 'plan', op: 'isNot', value: 'free' })).toBe('Plan is not Free')
    expect(ruleText({ field: 'seats', op: 'atLeast', value: '20' })).toBe('Seats is at least 20')
    expect(ruleText({ field: 'feature', op: 'is', value: 'automations' })).toBe(
      'Automations has been used',
    )
    expect(ruleText({ field: 'activated', op: 'is', value: 'no' })).toBe('Activated is No')
  })

  it('takes the comparisons its field can answer', () => {
    expect(opsOf('country')).toEqual(['is', 'isNot'])
    expect(opsOf('mrr')).toEqual(['atLeast', 'atMost', 'is'])
    expect(opsOf('churned')).toEqual(['is'])
    expect(shapeOf('feature')).toBe('feature')
  })

  it('offers a list field its values and a number field none', () => {
    expect(valuesOf('plan')?.map((entry) => entry.value)).toEqual([
      'free',
      'starter',
      'team',
      'business',
    ])
    expect(valuesOf('tenure')).toBeNull()
  })

  it('starts from a rule that already holds for someone, or waits for a number', () => {
    const data = testData()
    expect(accountsMatching(data, 'all', [ruleFor('plan')]).size).toBeGreaterThan(0)
    expect(ruleFor('seats').value).toBe('')
  })
})
