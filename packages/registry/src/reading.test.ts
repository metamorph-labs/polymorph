import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, describe, expect, it } from 'vitest'

import { derived, exists, oneRead, readText } from './reading'

/**
 * The build's reads (`reading.ts`): inside `oneRead` a file is read, probed and derived from once,
 * and outside it every call goes to the disk.
 */
describe('the reads of one build', () => {
  const directory = mkdtempSync(join(tmpdir(), 'polymorph-reading-'))
  const file = join(directory, 'spec.md')
  afterAll(() => rmSync(directory, { recursive: true, force: true }))

  it('reads the disk on every call outside a build', () => {
    writeFileSync(file, 'first')
    expect(readText(file)).toBe('first')
    writeFileSync(file, 'second')
    expect(readText(file)).toBe('second')
    expect(exists(file)).toBe(true)
    expect(exists(join(directory, 'absent.md'))).toBe(false)

    let runs = 0
    const count = () => (runs += 1)
    derived('count', file, 'second', count)
    derived('count', file, 'second', count)
    expect(runs).toBe(2)
  })

  it('reads a file and probes a path once inside a build', () => {
    writeFileSync(file, 'first')
    const late = join(directory, 'late.md')
    oneRead(() => {
      expect(readText(file)).toBe('first')
      expect(exists(late)).toBe(false)
      writeFileSync(file, 'second')
      writeFileSync(late, '')
      expect(readText(file)).toBe('first')
      expect(exists(late)).toBe(false)
    })
    // The memo ends with the build, so the next read sees the disk.
    expect(readText(file)).toBe('second')
    expect(exists(late)).toBe(true)
  })

  it('derives once per file and text inside a build, and again when the text differs', () => {
    let runs = 0
    const count = () => (runs += 1)
    oneRead(() => {
      expect(derived('count', file, 'a', count)).toBe(1)
      expect(derived('count', file, 'a', count)).toBe(1)
      expect(derived('count', file, 'b', count)).toBe(2)
      // Another kind of derivation of the same file is kept apart.
      expect(derived('other', file, 'b', count)).toBe(3)
    })
    expect(runs).toBe(3)
  })

  it('shares the outer memo in a nested build, and forgets a read that failed', () => {
    const missing = join(directory, 'missing.md')
    oneRead(() => {
      expect(() => readText(missing)).toThrow()
      writeFileSync(missing, 'now')
      expect(oneRead(() => readText(missing))).toBe('now')
      writeFileSync(missing, 'later')
      expect(readText(missing)).toBe('now')
    })
  })
})
