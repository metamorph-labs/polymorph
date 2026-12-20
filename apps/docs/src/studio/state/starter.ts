import type { FileContent } from '@polymorph/project'

/**
 * The starter project, for New's "Start from the starter project": the files under
 * `studio/starter/project/`, laid out as a project's folder is. They are found by a glob, so the
 * offer appears once the folder holds a project, and Studio offers only the house looks until
 * then. JSON and SVG files are read as text, and fonts and images as bytes.
 */

const TEXT = import.meta.glob<string>('../starter/project/**/*.{json,svg}', {
  query: '?raw',
  import: 'default',
})

const BYTES = import.meta.glob<string>('../starter/project/assets/{fonts,images}/*', {
  query: '?url',
  import: 'default',
})

const PREFIX = '../starter/project/'

/** Whether the starter project's files are there to start from. */
export const hasStarter = (): boolean => Object.keys(TEXT).length > 0

/** The starter project's files, by their paths in the project's folder. */
export async function loadStarter(): Promise<Map<string, FileContent>> {
  const files = new Map<string, FileContent>()
  for (const [path, load] of Object.entries(TEXT)) {
    files.set(path.slice(PREFIX.length), await load())
  }
  for (const [path, load] of Object.entries(BYTES)) {
    const response = await fetch(await load())
    files.set(path.slice(PREFIX.length), new Uint8Array(await response.arrayBuffer()))
  }
  return files
}
