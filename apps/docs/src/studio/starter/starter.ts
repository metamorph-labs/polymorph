import { fromFiles, type Project } from '@polymorph/project'
import { VOCABULARY } from '@polymorph/screen/vocabulary'

/**
 * Studio's starter project: the sample pages (`apps/samples/src/pages/`) and Relay's inbox, ticket
 * and settings as screens of one project, each with the states its page has, wearing the default
 * pairing.
 *
 * A person opens it to look around before they make their own. Its files are in `project/`, in
 * the folder layout a saved project has, and a law holds that the project core accepts them and
 * that every screen validates and emits (`starter.test.ts`).
 */

/** The starter project's files, loaded on first use. */
export async function starterFiles(): Promise<ReadonlyMap<string, string>> {
  const { STARTER_FILES } = await import('./files')
  return STARTER_FILES
}

/** The starter project, read from its files as an opened folder is. */
export async function loadStarter(): Promise<Project> {
  const read = fromFiles(new Map(await starterFiles()), VOCABULARY)
  // The law holds the files to the core, so a fault here is a fault in the build.
  if ('faults' in read) {
    throw new Error(
      `the starter project does not read: ${read.faults
        .map((fault) => `${fault.file} ${fault.path}: ${fault.message}`)
        .join('; ')}`,
    )
  }
  return read.project
}
