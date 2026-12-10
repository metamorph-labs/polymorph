import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { Linter } from 'eslint'
import { afterAll, describe, expect, it } from 'vitest'

import { movedFiles, notMoved } from './moved.js'

/**
 * The moved list of an app that moves to polymorph a screen at a time, as the
 * lint fragments and the tools read it from the app's `polymorph.json`.
 */

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-moved-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

let made = 0

/** A project directory whose `polymorph.json` is `manifest`, or none. */
function project(manifest?: unknown): string {
  made += 1
  const dir = resolve(scratch, `project-${made}`)
  mkdirSync(dir, { recursive: true })
  if (manifest !== undefined) {
    writeFileSync(
      resolve(dir, 'polymorph.json'),
      typeof manifest === 'string' ? manifest : JSON.stringify(manifest),
    )
  }
  return dir
}

describe('movedFiles', () => {
  it('is null where there is no polymorph.json or it has no moved list', () => {
    expect(movedFiles(project())).toBeNull()
    expect(movedFiles(project({ version: '1.0.0', dir: 'src/polymorph', files: {} }))).toBeNull()
  })

  it('reads the list from a path or from a fragment’s directory URL', () => {
    const dir = project({ moved: ['src/views/Settings.vue', 'app/invoices/new/**'] })
    const expected = ['src/views/Settings.vue', 'app/invoices/new/**']
    expect(movedFiles(dir)).toEqual(expected)
    expect(movedFiles(new URL('.', pathToFileURL(resolve(dir, 'polymorph.eslint.mjs'))))).toEqual(
      expected,
    )
    expect(movedFiles(pathToFileURL(`${dir}/`).href)).toEqual(expected)
  })

  it('holds no file with an empty list, which is not the same as no list', () => {
    expect(movedFiles(project({ moved: [] }))).toEqual([])
  })

  it('reads a leading ./ as the root and a trailing / as everything below', () => {
    expect(movedFiles(project({ moved: ['./src/views/Settings.vue', 'src/settings/'] }))).toEqual([
      'src/views/Settings.vue',
      'src/settings/**',
    ])
  })

  it('refuses a list it cannot read, rather than holding every file or none', () => {
    expect(() => movedFiles(project('{ not json'))).toThrow(/is not JSON/)
    expect(() => movedFiles(project({ moved: 'src/views' }))).toThrow(/must be a list/)
    expect(() => movedFiles(project({ moved: [3] }))).toThrow(/must be a list/)
    for (const outside of ['../other/app.tsx', '/abs/app.tsx', 'src/../../x.tsx', '']) {
      expect(() => movedFiles(project({ moved: [outside] })), outside).toThrow(/is not one/)
    }
  })
})

describe('notMoved', () => {
  it('is empty without a list, so a block holds every file it names', () => {
    expect(notMoved(project())).toEqual([])
  })

  it('keeps an ESLint block to the moved files, a processor’s virtual files included', () => {
    const dir = project({ moved: ['src/moved.ts', 'src/settings/**'] })
    // The first block matches every file, as a fragment's parser block does.
    const config: Linter.Config[] = [
      { files: ['**/*.ts'] },
      { files: ['**/*.ts'], ignores: notMoved(dir), rules: { 'no-debugger': 'error' } },
    ]
    const ruled = (path: string) =>
      new Linter({ cwd: dir })
        .verify('debugger\n', config, resolve(dir, path))
        .map((message) => message.ruleId)
    expect(ruled('src/moved.ts')).toEqual(['no-debugger'])
    expect(ruled('src/settings/page.ts')).toEqual(['no-debugger'])
    expect(ruled('src/settings/deep/form.ts')).toEqual(['no-debugger'])
    expect(ruled('src/old.ts')).toEqual([])
    expect(ruled('src/moved.tsx.ts')).toEqual([])
    // An Angular component's inline template is linted as a file below its module.
    expect(notMoved(dir)).toContain('!src/moved.ts/**')
  })

  it('holds nothing while the list is empty', () => {
    const dir = project({ moved: [] })
    expect(notMoved(dir)).toEqual(['**'])
  })
})
