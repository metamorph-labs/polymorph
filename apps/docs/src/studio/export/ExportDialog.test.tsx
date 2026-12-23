import { accessibilityFaults } from '@polymorph/engine/testing'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { smallProject } from '../storage/project.fixture'
import { STUDIO_PAIRING } from '../StudioPage'
import { ExportDialog } from './ExportDialog'

/**
 * The export in a real browser: the files listed with what each is, the archive and a single file
 * downloaded under their names, the files written into a folder's `export/` with what was there
 * before kept, and the dialog's accessibility.
 */

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1200, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

/** A folder held in memory, with the part of the File System Access API the export writes through. */
class MemoryFolder {
  readonly kind = 'directory'
  readonly folders = new Map<string, MemoryFolder>()
  readonly files = new Map<string, Uint8Array>()
  constructor(readonly name: string) {}

  async getDirectoryHandle(name: string, options?: { create?: boolean }) {
    let folder = this.folders.get(name)
    if (folder === undefined) {
      if (options?.create !== true) throw new DOMException(name, 'NotFoundError')
      folder = new MemoryFolder(name)
      this.folders.set(name, folder)
    }
    return folder
  }

  async getFileHandle(name: string) {
    return {
      createWritable: async () => {
        const parts: Uint8Array[] = []
        return {
          write: async (bytes: Uint8Array) => void parts.push(bytes),
          close: async () => {
            this.files.set(name, new Uint8Array(parts.flatMap((part) => [...part])))
          },
        }
      },
    }
  }
}

interface Downloaded {
  name: string
  file: Blob
}

function mount(folder: MemoryFolder | null, downloads: Downloaded[]) {
  host = document.createElement('div')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  root = createRoot(host)
  flushSync(() =>
    root!.render(
      <ExportDialog
        open
        onOpenChange={() => undefined}
        project={smallProject()}
        pairing={{ system: 'plain', palette: 'neutral' }}
        registry={REGISTRY}
        download={(name, file) => downloads.push({ name, file })}
        folder={folder as unknown as FileSystemDirectoryHandle | null}
      />,
    ),
  )
}

describe('ExportDialog', () => {
  it('lists the files and downloads them as one archive or one at a time', async () => {
    const downloads: Downloaded[] = []
    mount(null, downloads)
    const dialog = page.getByRole('dialog', { name: 'Export design system' })
    await expect.element(dialog).toBeVisible()
    await expect.element(dialog.getByText('tokens.json', { exact: true })).toBeVisible()
    await expect.element(dialog.getByText(/^Design tokens for design tools · /)).toBeVisible()
    await expect.element(dialog.getByText('plain-neutral.css', { exact: true })).toBeVisible()
    expect(dialog.getByRole('button', { name: /^Write into/ }).elements()).toHaveLength(0)

    await userEvent.click(dialog.getByRole('button', { name: 'Download all' }))
    expect(downloads.map((each) => each.name)).toEqual(['relay-design.zip'])
    const archive = new Uint8Array(await downloads[0]!.file.arrayBuffer())
    expect([...archive.subarray(0, 4)]).toEqual([0x50, 0x4b, 3, 4])
    expect(downloads[0]!.file.type).toBe('application/zip')

    await userEvent.click(dialog.getByRole('button', { name: 'Actions for tokens.json' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Download' }))
    expect(downloads.at(-1)!.name).toBe('tokens.json')
    const tokens = JSON.parse(await downloads.at(-1)!.file.text()) as Record<string, unknown>
    expect(tokens.radius).toBeDefined()
  })

  it('writes the files into the folder’s export/ and keeps what else is there', async () => {
    const folder = new MemoryFolder('My product')
    const exportFolder = await folder.getDirectoryHandle('export', { create: true })
    exportFolder.files.set('notes.txt', new Uint8Array([1]))
    mount(folder, [])
    const dialog = page.getByRole('dialog', { name: 'Export design system' })
    await userEvent.click(dialog.getByRole('button', { name: 'Save to export/' }))
    await expect.element(dialog.getByText('Saved to export/ in My product.')).toBeVisible()
    expect([...exportFolder.files.keys()].sort()).toEqual([
      'README.md',
      'notes.txt',
      'plain-neutral.css',
      'tokens.json',
    ])
    expect([...exportFolder.folders.get('systems')!.files.keys()]).toEqual(['plain.json'])
    expect([...exportFolder.folders.get('palettes')!.files.keys()]).toEqual(['neutral.json'])
  })

  it('has no accessibility faults', async () => {
    mount(new MemoryFolder('My product'), [])
    const dialog = page.getByRole('dialog', { name: 'Export design system' })
    await expect.element(dialog).toBeVisible()
    expect(await accessibilityFaults(dialog.element() as HTMLElement)).toEqual([])
  })
})
