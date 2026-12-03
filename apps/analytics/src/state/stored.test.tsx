import { beforeEach, describe, expect, it } from 'vitest'

import { NOW } from '../test/data'
import { seedState } from './seed'
import { readStored, STATE_VERSION, writeStored } from './state'

const seeded = () => ({ ...seedState(NOW), accountId: 'noor' })

describe('what the browser keeps', () => {
  beforeEach(() => window.localStorage.clear())

  it('reads back what it wrote', () => {
    const state = seeded()
    writeStored(state)
    expect(readStored()).toEqual(state)
  })

  it('reads nothing from another version or from text that is not a state', () => {
    window.localStorage.setItem('tidemark:state', '{"version":1,"reports":[]}')
    expect(readStored()).toBeNull()
    window.localStorage.setItem('tidemark:state', 'not json')
    expect(readStored()).toBeNull()
    expect(STATE_VERSION).toBeGreaterThan(1)
  })
})
