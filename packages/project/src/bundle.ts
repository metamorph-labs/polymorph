import { fromBase64, toBase64 } from './base64'
import type { Fault, ProjectFiles } from './model'
import { sizeFault } from './safe'

/**
 * The single project file: a project's folder as one JSON document, for a browser that cannot
 * open a folder (Safari, Firefox) and for sending a project as one file.
 *
 *   { "format": "polymorph-project-file/1", "files": { "<path>": "<text>" | { "base64": "…" } } }
 *
 * It holds the same paths as the folder (`model.ts`). A text file is a string and an asset is its
 * bytes in base64. Reading it back is checked: a path that leaves the folder, a value of another
 * form or a file over the size limit is a fault, and nothing in it is trusted further than that.
 */

export const BUNDLE_FORMAT = 'polymorph-project-file/1'

/** The file name extension of a project file. */
export const BUNDLE_EXTENSION = '.polymorph'

/** One document: the folder's files, by path, in the order given. */
export function bundle(files: ProjectFiles): string {
  const out: Record<string, string | { base64: string }> = {}
  for (const [path, content] of files) {
    Object.defineProperty(out, path, {
      value: typeof content === 'string' ? content : { base64: toBase64(content) },
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }
  return `${JSON.stringify({ format: BUNDLE_FORMAT, files: out }, null, 2)}\n`
}

/** The longest path a project file may name. */
const MAX_PATH = 512

/** Why a path may not be a file of a project folder, or `null` when it may. */
export function pathFault(path: string): string | null {
  if (path.length === 0 || path.length > MAX_PATH) {
    return `a path is 1 to ${MAX_PATH} characters long`
  }
  if (path.startsWith('/') || path.includes('\\') || /^[A-Za-z]:/.test(path)) {
    return 'a path is relative to the project’s folder, with `/` between its parts'
  }
  const parts = path.split('/')
  if (parts.some((part) => part === '' || part === '.' || part === '..')) {
    return 'a path names a file inside the project’s folder, with no empty, `.` or `..` part'
  }
  if ([...path].some((char) => (char.codePointAt(0) ?? 0) < 0x20 || char === '\u007f')) {
    return 'a path holds no control character'
  }
  return null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The folder's files from a project file, or the faults that keep it from being read. */
export function unbundle(
  text: string,
): { files: Map<string, string | Uint8Array> } | { faults: Fault[] } {
  const fault = (path: string, message: string) => ({ faults: [{ file: '', path, message }] })
  // Bytes travel as base64, four characters for three bytes, so the file's text may be a third
  // larger than the project it holds. The text is held to that before it is parsed, and the
  // project's own size, its files as they will be on disk, is held to the limit after.
  const size = sizeFault('project', Math.floor((text.length * 3) / 4))
  if (size !== null) return fault('$', size)
  let document: unknown
  try {
    document = JSON.parse(text)
  } catch (error) {
    return fault('$', `the project file is not JSON: ${(error as Error).message}`)
  }
  if (!isRecord(document)) return fault('$', 'a project file is an object')
  const format = document['format']
  if (format !== BUNDLE_FORMAT) {
    const newer = typeof format === 'string' && /^polymorph-project-file\/\d+$/.test(format)
    return fault(
      '$.format',
      newer
        ? `the project file is \`${format}\`, and this version reads \`${BUNDLE_FORMAT}\` — open it with a newer Polymorph`
        : `this is not a Polymorph project file — its \`format\` is not \`${BUNDLE_FORMAT}\``,
    )
  }
  const extra = Object.keys(document).filter((key) => key !== 'format' && key !== 'files')
  if (extra.length > 0)
    return fault(`$.${extra[0]}`, 'a project file holds `format` and `files`, and nothing else')
  const entries = document['files']
  if (!isRecord(entries)) return fault('$.files', 'expected an object of files by path')

  const faults: Fault[] = []
  const files = new Map<string, string | Uint8Array>()
  for (const [path, value] of Object.entries(entries)) {
    const where = `$.files[${JSON.stringify(path)}]`
    const bad = pathFault(path)
    if (bad !== null) {
      faults.push({ file: '', path: where, message: bad })
      continue
    }
    if (typeof value === 'string') {
      files.set(path, value)
      continue
    }
    if (isRecord(value) && typeof value['base64'] === 'string' && Object.keys(value).length === 1) {
      const bytes = fromBase64(value['base64'])
      if (bytes === null)
        faults.push({ file: path, path: where, message: 'the file’s `base64` is not base64' })
      else files.set(path, bytes)
      continue
    }
    faults.push({
      file: path,
      path: where,
      message: 'a file is its text, or `{ "base64": "…" }` for bytes',
    })
  }
  if (faults.length > 0) return { faults }
  const encoder = new TextEncoder()
  let total = 0
  for (const content of files.values()) {
    total += typeof content === 'string' ? encoder.encode(content).length : content.length
  }
  const whole = sizeFault('project', total)
  if (whole !== null) return fault('$', whole)
  return { files }
}
