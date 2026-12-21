import { NO_TEST_FOLDER } from '@polymorph/conformance/engines'
import { afterEach, describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { cleanUp, filesIn, folderWithProject, testSession } from '../state/session.fixture'
import { exportFiles } from './files'
import { writeExport } from './folder'

/**
 * An export written into the folder a project is kept in, through the session, in a real browser:
 * the session hands out the folder only while the project is kept there and this tab writes it,
 * the export lands in `export/`, and Studio, which watches the folder, sees no change to the
 * project.
 */

afterEach(cleanUp)

/** A moment longer than the stand-in session's watch interval, several times over. */
const watched = () => new Promise((resolve) => setTimeout(resolve, 300))

describe('an export written beside the project', () => {
  it.skipIf(NO_TEST_FOLDER)('lands in export/ and is no change to the project', async () => {
    const handle = await folderWithProject()
    const { session, notes } = testSession({ pickFolder: () => Promise.resolve(handle) })
    expect(await session.openFolder()).toBe(true)
    const before = [...(await filesIn(handle)).keys()].sort()
    const folder = session.folder()
    expect(folder).toBe(handle)

    const project = session.store.getSnapshot().project!
    const made = exportFiles(project, project.manifest.main, REGISTRY)
    if (!made.ok) throw new Error(made.reason)
    await writeExport(folder!, made.files)
    await watched()

    const exported = await handle.getDirectoryHandle('export')
    const tokens = await (await exported.getFileHandle('tokens.json')).getFile()
    expect(JSON.parse(await tokens.text())).toHaveProperty('radius')
    expect([...(await filesIn(handle)).keys()].sort()).toEqual(before)
    expect(session.store.getSnapshot().outside).toBeNull()
    expect(notes).toEqual([])
  })

  it.skipIf(NO_TEST_FOLDER)(
    'hands out no folder for a project kept in none, and downloads a file under its name',
    async () => {
      const { session, downloads } = testSession()
      await session.newProject({ kind: 'look', name: 'Relay', system: 'plain', palette: 'neutral' })
      expect(session.folder()).toBeNull()
      session.downloadFile('tokens.json', new Blob(['{}']))
      expect(downloads.map((each) => each.name)).toEqual(['tokens.json'])
    },
  )
})
