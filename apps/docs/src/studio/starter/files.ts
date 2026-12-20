/**
 * The starter project's files, by their paths in the project folder (`project.json`,
 * `screens/inbox.json`). They are the project as a person would keep it on disk, and Studio reads
 * them with the project core's `fromFiles`.
 *
 * This module is loaded only when a person asks for the starter project (`starter.ts`), so the
 * text of its files is in a chunk of its own.
 */
const FOLDER = './project/'

const TEXTS = import.meta.glob<string>('./project/**/*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
})

export const STARTER_FILES: ReadonlyMap<string, string> = new Map(
  Object.entries(TEXTS).map(([path, text]) => [path.slice(FOLDER.length), text]),
)
