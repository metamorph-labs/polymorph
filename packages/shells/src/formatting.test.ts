import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import prettier from 'prettier'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { formatKept, formatKey } from './formatting'

/**
 * The results the generator keeps of Prettier, tested in a root of their own. A kept result is
 * read only for the text and options it was made from; anything else is formatted again.
 */

let root: string
const kept = () => join(root, 'node_modules/.cache/polymorph-prettier')
const options = { parser: 'typescript', semi: false, singleQuote: true } as const

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'polymorph-prettier-'))
  mkdirSync(join(root, 'node_modules'))
  writeFileSync(join(root, 'pnpm-lock.yaml'), 'lockfileVersion: 9\n')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

/** Replaces the text of the one kept result, keeping its key. */
function plant(text: string): void {
  const [name] = readdirSync(kept())
  const file = join(kept(), name as string)
  const record = JSON.parse(readFileSync(file, 'utf8')) as { key: string }
  writeFileSync(file, JSON.stringify({ key: record.key, text }))
}

describe('a kept Prettier result', () => {
  it('is what Prettier gives, and is read back for the same text and options', async () => {
    const text = 'const a = "one";'
    expect(await formatKept(root, 'a.ts', text, options)).toBe(await prettier.format(text, options))
    expect(readdirSync(kept())).toHaveLength(1)
    plant('kept\n')
    expect(await formatKept(root, 'a.ts', text, options)).toBe('kept\n')
  })

  it('is not read for another text or other options', async () => {
    const text = 'const a = "one";'
    await formatKept(root, 'a.ts', text, options)
    plant('kept\n')

    expect(await formatKept(root, 'a.ts', 'const b = "two";', options)).toBe("const b = 'two'\n")
    plant('kept\n')
    expect(await formatKept(root, 'a.ts', text, { ...options, singleQuote: false })).toBe(
      'const a = "one"\n',
    )
    // One result per slot: the slot holds the last text formatted for it.
    expect(readdirSync(kept())).toHaveLength(1)
  })

  it('keys by every option, in any order, and by the lockfile', () => {
    const key = formatKey(root, 'x', { semi: false, parser: 'typescript' })
    expect(formatKey(root, 'x', { parser: 'typescript', semi: false })).toBe(key)
    expect(formatKey(root, 'x', { parser: 'typescript', semi: true })).not.toBe(key)
    expect(formatKey(root, 'y', { parser: 'typescript', semi: false })).not.toBe(key)
    const other = mkdtempSync(join(tmpdir(), 'polymorph-prettier-'))
    try {
      writeFileSync(join(other, 'pnpm-lock.yaml'), 'lockfileVersion: 10\n')
      expect(formatKey(other, 'x', { parser: 'typescript', semi: false })).not.toBe(key)
    } finally {
      rmSync(other, { recursive: true, force: true })
    }
  })

  it('is not kept in a root with no node_modules', async () => {
    rmSync(join(root, 'node_modules'), { recursive: true })
    expect(await formatKept(root, 'a.ts', 'const a = 1;', options)).toBe('const a = 1\n')
    expect(existsSync(join(root, 'node_modules'))).toBe(false)
  })

  it('is formatted again when what is kept cannot be read', async () => {
    await formatKept(root, 'a.ts', 'const a = 1;', options)
    const [name] = readdirSync(kept())
    writeFileSync(join(kept(), name as string), 'not json')
    expect(await formatKept(root, 'a.ts', 'const a = 1;', options)).toBe('const a = 1\n')
  })
})
