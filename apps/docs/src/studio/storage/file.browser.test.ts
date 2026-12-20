import { diffFiles, LIMITS, toFiles, UnreadableProject } from '@polymorph/project'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { chooseProjectFile, downloadFile, fileStore } from './file'
import { smallProject } from './project.fixture'

/**
 * A project kept in one project file, in a real browser: a save downloads the file, and the
 * downloaded file opens again as the same files.
 */

afterEach(() => {
  vi.restoreAllMocks()
})

/** A download caught before it reaches the browser, as the file the person would get. */
function catcher() {
  const caught: File[] = []
  const download = (name: string, blob: Blob) => {
    caught.push(new File([blob], name, { type: blob.type }))
  }
  return { caught, download }
}

const nothing = { added: [], changed: [], removed: [] }

describe('a project kept in one file', () => {
  it('downloads the project as one file that opens as the same files', async () => {
    const { caught, download } = catcher()
    const files = toFiles(smallProject())
    const store = fileStore(null, { download })
    expect((await store.read()).size).toBe(0)
    await store.write(files)
    expect(caught.map((file) => [file.name, file.type])).toEqual([
      ['Relay.polymorph', 'application/json'],
    ])
    expect(store.name).toBe('Relay.polymorph')
    const reopened = await fileStore(caught[0] as File, { download }).read()
    expect(diffFiles(files, reopened)).toEqual(nothing)
    expect(reopened.get('assets/images/logo.png')).toEqual(files.get('assets/images/logo.png'))
  })

  it('saves each change into the whole file, under the project’s name', async () => {
    const { caught, download } = catcher()
    const files = toFiles(smallProject())
    await fileStore(null, { download }).write(files)
    const opened = fileStore(caught[0] as File, { download })
    expect(opened.name).toBe('Relay.polymorph')
    const project = smallProject()
    project.manifest.name = 'Relay: two/three'
    await opened.write(new Map([['project.json', toFiles(project).get('project.json') ?? null]]))
    expect(opened.name).toBe('Relay- two-three.polymorph')
    const saved = await fileStore(caught[1] as File).read()
    expect(diffFiles(toFiles(project), saved)).toEqual(nothing)
  })

  it('refuses a file that is not a project file, saying why', async () => {
    const notes = new File(['Shopping: milk'], 'notes.polymorph')
    await expect(fileStore(notes).read()).rejects.toBeInstanceOf(UnreadableProject)
    const newer = new File([JSON.stringify({ format: 'polymorph-project-file/9', files: {} })], 'x')
    await expect(fileStore(newer).read()).rejects.toThrow('open it with a newer Polymorph')
  })

  it('refuses a file larger than a project may be before reading it', async () => {
    const text = vi.fn(async () => '')
    const large = { name: 'large.polymorph', size: LIMITS.project + 1, text } as unknown as File
    await expect(fileStore(large).read()).rejects.toThrow('a project may be at most 50 MB')
    expect(text).not.toHaveBeenCalled()
  })
})

describe('choosing a project file', () => {
  /** A file input whose chooser does not open; the test plays the person's choice. */
  function input() {
    const element = document.createElement('input')
    vi.spyOn(element, 'click').mockImplementation(() => {})
    return element
  }

  it('gives the file the person chose, from a project-file chooser', async () => {
    const element = input()
    const chosen = chooseProjectFile(element)
    expect(element.type).toBe('file')
    expect(element.accept).toBe('.polymorph,application/json')
    expect(element.multiple).toBe(false)
    const file = new File(['{}'], 'Relay.polymorph')
    const transfer = new DataTransfer()
    transfer.items.add(file)
    element.files = transfer.files
    element.dispatchEvent(new Event('change'))
    expect(await chosen).toBe(element.files[0])
  })

  it('gives nothing when the person closes the chooser', async () => {
    const element = input()
    const chosen = chooseProjectFile(element)
    element.dispatchEvent(new Event('cancel'))
    expect(await chosen).toBeNull()
  })
})

describe('downloading a file', () => {
  it('clicks a link to the file, named for the download', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    downloadFile('Relay.polymorph', new Blob(['{}'], { type: 'application/json' }))
    const link = click.mock.contexts[0] as HTMLAnchorElement | undefined
    expect(link?.download).toBe('Relay.polymorph')
    expect(link?.href.startsWith('blob:')).toBe(true)
    expect(link?.isConnected).toBe(false)
  })
})
