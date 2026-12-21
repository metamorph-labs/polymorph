import { Buffer } from 'node:buffer'

import { describe, expect, it } from 'vitest'

import { fromBase64, fromBase64Url, toBase64, toBase64Url } from './base64'
import { bundle, BUNDLE_FORMAT, pathFault, unbundle } from './bundle'
import { checkProject } from './check'
import { fromFiles, toFiles } from './files'
import type { Fault } from './model'
import { registry, seeded, starter } from './project.fixture'
import { LIMITS } from './safe'

/**
 * The single project file, and the base64 it carries bytes in: a project bundled reads back as
 * the same files, and a file written to break the reader is refused, path by path.
 */

const faultsOf = (result: { faults: Fault[] } | object): Fault[] =>
  'faults' in result ? (result.faults as Fault[]) : []

describe('base64', () => {
  it('writes what Node’s own encoder writes, and reads it back, for every length', () => {
    const random = seeded(23)
    for (let length = 0; length < 70; length += 1) {
      const bytes = random(new Uint8Array(length))
      const standard = Buffer.from(bytes).toString('base64')
      const url = Buffer.from(bytes).toString('base64url')
      expect(toBase64(bytes)).toBe(standard)
      expect(toBase64Url(bytes)).toBe(url)
      expect(fromBase64(standard)).toEqual(bytes)
      expect(fromBase64Url(url)).toEqual(bytes)
    }
  })

  it('refuses text no encoder writes', () => {
    for (const text of ['A', 'AB=C', 'ABC', '****', 'AB==AB==', 'AB=', 'AB\u00e9=', 'AR==']) {
      expect(fromBase64(text), text).toBeNull()
    }
    for (const text of ['A', 'AB+/', 'AB==', 'AR', 'AAB'])
      expect(fromBase64Url(text), text).toBeNull()
  })
})

describe('the project file', () => {
  it('holds a project’s files, text as text and bytes as base64, and reads back as them', () => {
    const files = toFiles(starter())
    const text = bundle(files)
    const document = JSON.parse(text) as { format: string; files: Record<string, unknown> }
    expect(document.format).toBe(BUNDLE_FORMAT)
    expect(document.files['assets/images/logo.png']).toEqual({
      base64: toBase64(files.get('assets/images/logo.png') as Uint8Array),
    })
    expect(typeof document.files['project.json']).toBe('string')
    const read = unbundle(text)
    expect('files' in read && read.files).toEqual(files)
    const project = checkProject(starter(), registry)
    expect('files' in read && fromFiles(read.files, registry)).toEqual(project)
  })

  it('refuses a path that leaves the folder, or one no folder can hold', () => {
    for (const path of [
      '',
      '/etc/passwd',
      '../outside.json',
      'screens/../../x',
      'a//b',
      './a',
      'C:/x',
      'a\\b',
      'a/\u0000',
      'x'.repeat(513),
    ]) {
      expect(pathFault(path), JSON.stringify(path)).not.toBeNull()
      const faults = faultsOf(
        unbundle(JSON.stringify({ format: BUNDLE_FORMAT, files: { [path]: '{}' } })),
      )
      expect(faults).toHaveLength(1)
    }
    expect(pathFault('assets/fonts/geist.woff2')).toBeNull()
  })

  it('refuses a file that is not a project file, or one of a newer format', () => {
    const messages = (text: string) => faultsOf(unbundle(text)).map((fault) => fault.message)
    expect(messages('not json')[0]).toMatch(/^the project file is not JSON/)
    expect(messages('[]')).toEqual(['a project file is an object'])
    expect(messages('{"format":"zip"}')[0]).toMatch(/not a Polymorph project file/)
    expect(messages('{"format":"polymorph-project-file/2","files":{}}')[0]).toMatch(
      /open it with a newer Polymorph/,
    )
    expect(messages(`{"format":"${BUNDLE_FORMAT}","files":[]}`)).toEqual([
      'expected an object of files by path',
    ])
    expect(messages(`{"format":"${BUNDLE_FORMAT}","files":{},"run":"x"}`)).toEqual([
      'a project file holds `format` and `files`, and nothing else',
    ])
    expect(messages(`{"format":"${BUNDLE_FORMAT}","files":{"a.png":{"base64":"%%%%"}}}`)).toEqual([
      'the file’s `base64` is not base64',
    ])
    expect(
      messages(`{"format":"${BUNDLE_FORMAT}","files":{"a.png":{"base64":"AA==","url":"x"}}}`),
    ).toEqual(['a file is its text, or `{ "base64": "…" }` for bytes'])
    expect(messages(`{"format":"${BUNDLE_FORMAT}","files":{"a":7}}`)).toHaveLength(1)
  })

  it('refuses a project file whose text could not hold a project under the limit, before it parses it', () => {
    const text = ' '.repeat(Math.ceil(((LIMITS.project + 1) * 4) / 3))
    expect(faultsOf(unbundle(text))[0]?.message).toBe(
      'a project may be at most 50 MB, and this one is 50 MB (52428801 bytes)',
    )
  })

  // These two build files of 45 MB and more, which takes seconds on a loaded machine.
  it('opens a project whose base64 text is over the limit and whose files are under it', () => {
    // 45 MB of bytes is 60 MB of base64: the file a save of such a project writes.
    const bytes = new Uint8Array(45 * 1024 * 1024)
    const opened = unbundle(bundle(new Map([['assets/images/a.png', bytes]])))
    expect('files' in opened && opened.files.get('assets/images/a.png')?.length).toBe(bytes.length)
  }, 60_000)

  it('refuses a project whose files, decoded, are over the limit', () => {
    const bytes = new Uint8Array(LIMITS.project + 1)
    expect(
      faultsOf(unbundle(bundle(new Map([['assets/images/a.png', bytes]]))))[0]?.message,
    ).toMatch(/^a project may be at most 50 MB, and this one is /)
  }, 60_000)

  it('reads a path named like an object’s own property as a file and nothing more', () => {
    const read = unbundle(
      `{"format":"${BUNDLE_FORMAT}","files":{"__proto__":"x","constructor":"y"}}`,
    )
    expect('files' in read && [...read.files.keys()]).toEqual(['__proto__', 'constructor'])
    expect(({} as Record<string, unknown>)['x']).toBeUndefined()
  })
})
