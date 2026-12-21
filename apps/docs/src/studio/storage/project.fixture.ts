import {
  PROJECT_FORMAT,
  SCREEN_FORMAT,
  type Palette,
  type Project,
  type System,
} from '@polymorph/project'

import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'

/**
 * A small lawful project for the storage tests, built in the page from the repository's `plain`
 * system and `neutral` palette: one screen, an image, a frame, a note and a thread.
 */

/** A PNG's signature and header, which is what the checker reads of an image. */
export const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
])

/** The project, built anew on each call so a test may change it. */
export function smallProject(): Project {
  return {
    manifest: {
      format: PROJECT_FORMAT,
      polymorph: '1.0.30',
      name: 'Relay',
      main: { system: 'plain', palette: 'neutral' },
      screens: ['scr_welcome0'],
      blocks: [],
    },
    systems: { plain: structuredClone(plain) as System },
    palettes: { neutral: structuredClone(neutral) as Palette },
    screens: {
      scr_welcome0: {
        spec: SCREEN_FORMAT,
        id: 'scr_welcome0',
        name: 'WelcomeView',
        purpose: 'Greets a person and starts them off.',
        inputs: [{ name: 'onStart', type: '() => void' }],
        root: {
          id: 'n_stack000',
          component: 'Stack',
          children: [
            {
              id: 'n_logo0000',
              component: 'Image',
              props: { alt: 'Relay', src: { $asset: 'ast_logo0000' } },
            },
            { id: 'n_hello000', component: 'Text', children: ['Welcome'] },
            {
              id: 'n_start000',
              component: 'Button',
              props: { label: 'Start', onClick: { $: 'onStart' } },
            },
          ],
        },
      },
    },
    blocks: {},
    assets: {
      ast_logo0000: { id: 'ast_logo0000', kind: 'image', name: 'Logo', file: 'logo.png' },
    },
    files: { ast_logo0000: PNG.slice() },
    canvas: {
      frames: [{ id: 'frm_welcome0', screen: 'scr_welcome0', x: 0, y: 0, width: 390, height: 844 }],
      groups: [],
      arrows: [],
      notes: [
        { id: 'nte_first000', x: 0, y: 900, width: 320, text: 'First run only.', kind: 'note' },
      ],
    },
    comments: [
      {
        id: 'thr_start000',
        on: { screen: 'scr_welcome0', element: 'n_start000' },
        resolved: false,
        comments: [
          { id: 'cmt_start000', author: 'Ada', at: '2026-12-20T10:00:00.000Z', text: 'Bigger?' },
        ],
      },
    ],
  }
}

/**
 * Writes a file into a project's folder as an agent, git or another app does, beside Studio: the
 * folders on its path are made where they are missing, and the file is written whole.
 */
export async function writeBeside(
  folder: FileSystemDirectoryHandle,
  path: string,
  text: string,
): Promise<void> {
  const parts = path.split('/')
  let directory = folder
  for (const part of parts.slice(0, -1)) {
    directory = await directory.getDirectoryHandle(part, { create: true })
  }
  const file = await directory.getFileHandle(parts.at(-1)!, { create: true })
  const writable = await file.createWritable()
  await writable.write(text)
  await writable.close()
}

/** A file's text in a folder, or `null` where the folder holds no such file. */
export async function readBeside(
  folder: FileSystemDirectoryHandle,
  path: string,
): Promise<string | null> {
  const parts = path.split('/')
  try {
    let directory = folder
    for (const part of parts.slice(0, -1)) directory = await directory.getDirectoryHandle(part)
    return await (await (await directory.getFileHandle(parts.at(-1)!)).getFile()).text()
  } catch {
    return null
  }
}
