import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { coveringPass, passedOn, recordPass, versionOnly } from './gate-record.mjs'

let root = ''

const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd: root,
    encoding: 'utf8',
  }).trim()

const write = (path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}

const manifest = (version: string) =>
  `${JSON.stringify({ name: '@polymorph/engine', version, dependencies: { a: '^1.0.0' } }, null, 2)}\n`

const commit = (message: string) => {
  git('add', '-A')
  git('commit', '-qm', message)
  return git('rev-parse', 'HEAD')
}

/** A release commit as `pnpm version-packages` and `pnpm agents` write one. */
const release = (from: string, to: string) => {
  write('packages/engine/package.json', manifest(to))
  write('packages/engine/CHANGELOG.md', `# engine\n\n## ${to}\n\n- a fix\n\n## ${from}\n`)
  write('plugins/polymorph/plugin.json', `{ "version": "${to}" }\n`)
  unlinkSync(join(root, '.changeset/a-fix.md'))
  return commit(`Release ${to}`)
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'gate-record-'))
  git('init', '-q')
  write('packages/engine/package.json', manifest('1.0.1'))
  write('packages/engine/CHANGELOG.md', '# engine\n\n## 1.0.1\n')
  write('plugins/polymorph/plugin.json', '{ "version": "1.0.1" }\n')
  write('packages/engine/src/index.ts', 'export const a = 1\n')
  write('.changeset/README.md', 'changesets\n')
  write('.changeset/a-fix.md', '---\n"@polymorph/engine": patch\n---\n\na fix\n')
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('a release commit', () => {
  it('differs from the commit before it only in its version, changelogs and changesets', () => {
    const gated = commit('a fix')
    const head = release('1.0.1', '1.0.2')
    expect(versionOnly(gated, head, root)).toEqual({ ok: true })
  })

  it('is covered by the gate that passed on the commit before it', () => {
    const gated = commit('a fix')
    expect(recordPass(root)).toEqual({ recorded: true, commit: gated })
    release('1.0.1', '1.0.2')
    expect(coveringPass(root)).toBe(gated)
  })
})

describe('a change that is not a version', () => {
  it('is named, and no gate covers it', () => {
    const gated = commit('a fix')
    recordPass(root)
    write('packages/engine/src/index.ts', 'export const a = 2\n')
    const head = release('1.0.1', '1.0.2')
    expect(versionOnly(gated, head, root)).toEqual({
      ok: false,
      why: 'packages/engine/src/index.ts changes more than the version 1.0.1 to 1.0.2',
    })
    expect(coveringPass(root)).toBeNull()
  })

  it('counts a manifest line beside the version', () => {
    const gated = commit('a fix')
    write('packages/engine/package.json', manifest('1.0.2').replace('^1.0.0', '^2.0.0'))
    write('packages/engine/CHANGELOG.md', '# engine\n\n## 1.0.2\n')
    expect(versionOnly(gated, commit('Release 1.0.2'), root).ok).toBe(false)
  })

  it('counts an added file, and a removed file that is not a changeset', () => {
    const gated = commit('a fix')
    write('packages/engine/package.json', manifest('1.0.2'))
    write('packages/engine/src/new.ts', 'export {}\n')
    expect(versionOnly(gated, commit('Release 1.0.2'), root)).toEqual({
      ok: false,
      why: 'packages/engine/src/new.ts is added',
    })
    unlinkSync(join(root, '.changeset/README.md'))
    write('packages/engine/package.json', manifest('1.0.3'))
    expect(versionOnly(git('rev-parse', 'HEAD'), commit('Release 1.0.3'), root)).toEqual({
      ok: false,
      why: '.changeset/README.md is removed',
    })
  })

  it('counts any change when the version stays', () => {
    const gated = commit('a fix')
    write('packages/engine/CHANGELOG.md', '# engine\n\nmore\n')
    expect(versionOnly(gated, commit('notes'), root)).toEqual({
      ok: false,
      why: "the release's version is 1.0.1 at both",
    })
  })
})

describe('the record', () => {
  it('is not written for a tree with uncommitted changes', () => {
    const head = commit('a fix')
    write('packages/engine/src/index.ts', 'export const a = 3\n')
    expect(recordPass(root)).toEqual({
      recorded: false,
      why: 'the working tree holds uncommitted changes',
    })
    expect(passedOn(head, root)).toBe(false)
  })

  it('covers its own commit, and nothing without a record', () => {
    commit('a fix')
    expect(coveringPass(root)).toBeNull()
    const head = git('rev-parse', 'HEAD')
    recordPass(root)
    expect(coveringPass(root)).toBe(head)
  })
})
