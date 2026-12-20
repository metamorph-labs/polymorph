import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'

import {
  ASSETS_FILE,
  blockFile,
  COMMENTS_FILE,
  fromFiles,
  idsOf,
  isProjectPath,
  kebab,
  MANIFEST_FILE,
  nodesOf,
  PROJECT_FOLDERS,
  PROJECT_FORMAT,
  PROJECT_VERSION,
  screenFile,
  sizeFault,
  upgrade,
  type Fault,
  type Project,
  type TreeNode,
} from '@polymorph/project'
import type { Registry } from '@polymorph/registry'

/**
 * `check_project`: a design project's folder, read as Studio reads it and checked by the project
 * core (`@polymorph/project`).
 *
 * A design project is a folder of plain JSON that Studio opens, and an agent edits like code. The
 * core's `fromFiles` reads the folder's files and checks them with `checkProject`: every fault it
 * names is the one Studio would refuse the folder for. So this module only reads files and says
 * where each fault is. It decides nothing about a project the core does not.
 *
 * Three things the core does silently are said here, because an agent that edits the files needs
 * to know them: an element, a state, a screen, a block or an asset with no id gets one when the
 * folder is read (`ids`), with the id it had in `previous` where the core can match it; a screen
 * or block whose file is not the one its name gives is written to that file when Studio saves,
 * and one `project.json` does not list joins the end of its list (`notes`); and a comment thread
 * whose element is gone is kept, unpinned (`warnings`).
 *
 * Nothing here writes. `new_project` (`write.ts`) writes a project's first files, and reads the
 * folder through the same function before it writes.
 */

/** A folder `check_project` or `new_project` was named that cannot be read as one. */
export class ProjectFolderError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProjectFolderError'
  }
}

/** A folder a call named: where it is, and the path the answer names it by. */
export interface Folder {
  full: string
  /**
   * The folder relative to the project, with `/` between its parts (`design`, or `.` for the
   * project itself), or its absolute path when it is outside the project.
   */
  shown: string
}

/** A path as the answer shows it: relative to the project when inside it, with `/`. */
function shownPath(project: string | undefined, full: string): string {
  if (project === undefined) return full
  const path = relative(project, full)
  if (path === '') return '.'
  if (path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path)) return full
  return path.split(sep).join('/')
}

/**
 * The folder a path names: an absolute path as it is, a relative one in the project. A server
 * with no project reads only a folder named by its absolute path, because it has no directory
 * to read a relative one against.
 */
export function folderAt(context: { project?: string }, path: string, argument: string): Folder {
  if (!isAbsolute(path) && context.project === undefined) {
    throw new ProjectFolderError(
      `polymorph: this server was started with no project, so ${argument} names a folder by ` +
        `its absolute path, and "${path}" is relative`,
    )
  }
  const full = isAbsolute(path) ? resolve(path) : resolve(context.project as string, path)
  return { full, shown: shownPath(context.project, full) }
}

/** A path inside a folder, as the answer shows it. */
export const inFolder = (folder: Folder, file: string): string =>
  file === '' ? folder.shown : folder.shown === '.' ? file : `${folder.shown}/${file}`

/**
 * The files of a project's folder that its layout names (`isProjectPath`), by their paths in the
 * folder, as bytes. Only the layout's folders are listed, and only the regular files directly in
 * them, so a project kept in a repository's `design/` folder reads none of the repository's
 * other files and follows no link out of the folder. A folder whose files are over the project's
 * size limit is not read, and the answer is that fault.
 */
export function readFolder(
  folder: Folder,
): { files: Map<string, Uint8Array> } | { faults: Fault[] } {
  if (!existsSync(folder.full)) {
    throw new ProjectFolderError(`polymorph: there is no folder ${folder.shown}`)
  }
  if (!statSync(folder.full).isDirectory()) {
    throw new ProjectFolderError(
      `polymorph: ${folder.shown} is a file, and a design project is a folder`,
    )
  }
  const found: { path: string; full: string; size: number }[] = []
  for (const at of PROJECT_FOLDERS) {
    const directory = resolve(folder.full, at)
    // The folder itself may be a link a person named; a folder inside it is read only as itself.
    if (!existsSync(directory)) continue
    if (!(at === '' ? statSync(directory) : lstatSync(directory)).isDirectory()) continue
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isFile()) continue
      const path = at === '' ? entry.name : `${at}/${entry.name}`
      if (!isProjectPath(path)) continue
      const full = resolve(directory, entry.name)
      found.push({ path, full, size: statSync(full).size })
    }
  }
  const total = found.reduce((sum, file) => sum + file.size, 0)
  const size = sizeFault('project', total)
  if (size !== null) return { faults: [{ file: '', path: '$', message: size }] }

  const files = new Map<string, Uint8Array>()
  for (const file of found.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
    const bytes = readFileSync(file.full)
    files.set(file.path, new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength))
  }
  return { files }
}

/* -------------------------------------------------------------------------- */
/* check_project                                                              */
/* -------------------------------------------------------------------------- */

export interface CheckProjectArgs {
  /** The project's folder: relative to the project the server was started for, or absolute. */
  path: string
  /**
   * The folder of the version before this one. A screen or block that lost its ids takes the
   * ids its counterpart had there, as Studio gives them when the folder changes under it.
   */
  previous?: string
}

/**
 * The parts of one file that have no id in it: a screen or block itself, a state, an element, a
 * block's placement, an asset. Each is given one when the folder is read.
 */
export interface GivenIds {
  /** The file, as the answer shows paths. */
  file: string
  /** How many take the id their counterpart has in `previous`. */
  kept: number
  /**
   * How many take a new id. A new id is drawn at random each time the folder is read, so the
   * answer does not name it, and it stays the same only once Studio saves the folder.
   */
  new: number
  /**
   * The JSON path of each part that takes a new id, the first `PATHS_SHOWN` of them, when the
   * file holds ids of its own. A file that holds none is new, and every part of it is new.
   */
  paths: string[]
}

/** How many paths of new parts a file's entry in `ids` lists. */
export const PATHS_SHOWN = 20

export interface CheckProjectAnswer {
  /** No fault: Studio opens the folder as it is. */
  ok: boolean
  /** The folder checked, as the answer shows paths. */
  folder: string
  /** The folder of the version before, when one was given. */
  previous: string | null
  /** What the project holds, when it reads. */
  holds: {
    screens: number
    blocks: number
    systems: number
    palettes: number
    assets: number
    frames: number
    threads: number
  } | null
  /** Each fault: its file (as the answer shows paths), the JSON path and the element's id. */
  faults: Fault[]
  /** What reads, and is still worth a look: a comment thread whose element is gone. */
  warnings: Fault[]
  /** Each file whose parts have no id, and how many keep one from `previous`. */
  ids: GivenIds[]
  notes: string[]
}

const decoder = new TextDecoder('utf-8', { fatal: true })

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A file's JSON, or `undefined` when it is not UTF-8 JSON. */
function parsed(content: string | Uint8Array | undefined): unknown {
  if (content === undefined) return undefined
  try {
    return JSON.parse(typeof content === 'string' ? content : decoder.decode(content)) as unknown
  } catch {
    return undefined
  }
}

/** Every id a document holds, at any depth: each `id` field's text. */
function idsIn(document: unknown): Set<string> {
  const ids = new Set<string>()
  const walk = (at: unknown): void => {
    if (Array.isArray(at)) at.forEach(walk)
    else if (isRecord(at)) {
      if (typeof at['id'] === 'string') ids.add(at['id'])
      Object.values(at).forEach(walk)
    }
  }
  walk(document)
  return ids
}

/**
 * The screens and blocks whose file is not the one their name gives, by the file their name gives
 * (which the core names a fault by) and the file that holds them. A name two files give is left
 * out, and so is a name whose own file is in the folder too: the core names each fault there by
 * the file it is in.
 */
function misplaced(
  files: ReadonlyMap<string, string | Uint8Array>,
): Map<string, { path: string; kind: 'screen' | 'block'; name: string }> {
  const named = new Map<string, { path: string; kind: 'screen' | 'block'; name: string }[]>()
  for (const [path, content] of files) {
    const kind = path.startsWith('screens/')
      ? 'screen'
      : path.startsWith('blocks/')
        ? 'block'
        : null
    if (kind === null) continue
    const document = parsed(content)
    const name = isRecord(document) ? document['name'] : undefined
    if (typeof name !== 'string' || kebab(name) === '') continue
    const own = kind === 'screen' ? screenFile({ name }) : blockFile({ name })
    named.set(own, [...(named.get(own) ?? []), { path, kind, name }])
  }
  const out = new Map<string, { path: string; kind: 'screen' | 'block'; name: string }>()
  for (const [own, holders] of named) {
    const [holder] = holders
    if (holders.length === 1 && holder !== undefined && holder.path !== own && !files.has(own)) {
      out.set(own, holder)
    }
  }
  return out
}

/** The project of the version before: read and checked, or a refusal that says why it is none. */
function previousProject(
  context: { registry: Registry; project?: string },
  path: string,
): { project: Project; folder: Folder } {
  const folder = folderAt(context, path, '`previous`')
  const read = readFolder(folder)
  const checked = 'faults' in read ? read : fromFiles(read.files, context.registry)
  if ('faults' in checked) {
    const [first] = checked.faults
    throw new ProjectFolderError(
      `polymorph: \`previous\` names ${folder.shown}, which does not read as a design project ` +
        `(${checked.faults.length === 1 ? 'one fault' : `${checked.faults.length} faults`}; the ` +
        `first: ${first === undefined ? '' : `${inFolder(folder, first.file)} ${first.path}: ${first.message}`})`,
    )
  }
  return { project: checked.project, folder }
}

/** The ids of a tree's elements and placements, each with its JSON path. */
const treeIds = (root: TreeNode): { path: string; id: string }[] =>
  nodesOf(root).map(({ node, path }) => ({ path, id: node.id }))

/**
 * The parts of the project's screens, blocks and assets whose id no file of the folder holds,
 * by file: each was given one when the folder was read. `previous` holds the ids of the version
 * before, so an id it holds is one the part kept.
 */
function givenIds(
  project: Project,
  files: ReadonlyMap<string, string | Uint8Array>,
  fileOf: (canonical: string) => string,
  previous: ReadonlySet<string>,
): GivenIds[] {
  const out: GivenIds[] = []
  const check = (file: string, parts: { path: string; id: string }[]): void => {
    const held = idsIn(parsed(files.get(file)))
    const missing = parts.filter((part) => !held.has(part.id))
    if (missing.length === 0) return
    const fresh = missing.filter((part) => !previous.has(part.id))
    out.push({
      file,
      kept: missing.length - fresh.length,
      new: fresh.length,
      paths: held.size === 0 ? [] : fresh.slice(0, PATHS_SHOWN).map((part) => part.path),
    })
  }
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen === undefined) continue
    check(fileOf(screenFile(screen)), [
      { path: '$', id: screen.id },
      ...(screen.states ?? []).map((state, index) => ({
        path: `$.states[${index}]`,
        id: state.id,
      })),
      ...treeIds(screen.root),
    ])
  }
  for (const id of project.manifest.blocks) {
    const block = project.blocks[id]
    if (block === undefined) continue
    check(fileOf(blockFile(block)), [{ path: '$', id: block.id }, ...treeIds(block.root)])
  }
  const listed = parsed(files.get(ASSETS_FILE))
  const entries = isRecord(listed) && Array.isArray(listed['assets']) ? listed['assets'] : []
  check(
    ASSETS_FILE,
    Object.values(project.assets).map((asset) => {
      const index = entries.findIndex(
        (entry) => isRecord(entry) && entry['kind'] === asset.kind && entry['file'] === asset.file,
      )
      return { path: index < 0 ? '$.assets' : `$.assets[${index}]`, id: asset.id }
    }),
  )
  return out
}

/**
 * Checks a design project's folder as Studio reads it. The answer lists each fault with its file
 * and JSON path, the parts with no id, the comment threads whose element is gone, and notes on
 * what Studio changes when it saves: an older format, a file that is not the one its part's name
 * gives. It writes nothing.
 */
export function checkProjectFolder(
  context: { registry: Registry; project?: string },
  args: CheckProjectArgs,
): CheckProjectAnswer {
  const folder = folderAt(context, args.path, '`path`')
  const before = args.previous === undefined ? undefined : previousProject(context, args.previous)
  const answer: CheckProjectAnswer = {
    ok: false,
    folder: folder.shown,
    previous: before?.folder.shown ?? null,
    holds: null,
    faults: [],
    warnings: [],
    ids: [],
    notes: [],
  }
  const shownFaults = (faults: readonly Fault[]): Fault[] =>
    faults.map((fault) => ({ ...fault, file: inFolder(folder, fault.file) }))
  const read = readFolder(folder)
  if ('faults' in read) return { ...answer, faults: shownFaults(read.faults) }
  const upgraded = upgrade(read.files)
  if ('faults' in upgraded) return { ...answer, faults: shownFaults(upgraded.faults) }
  // The files as the folder holds them, which the answer names and reads ids from, and as the
  // current format reads them, which the core checks. They differ only for an older format.
  const raw = read.files
  const files = upgraded.files
  if (upgraded.from < PROJECT_VERSION) {
    answer.notes.push(
      `${inFolder(folder, MANIFEST_FILE)} is in the format \`polymorph-project/${upgraded.from}\`: ` +
        `it is read as \`${PROJECT_FORMAT}\`, and Studio writes it in that format when it saves`,
    )
  }
  if (!files.has(MANIFEST_FILE)) {
    answer.notes.push(
      `${folder.shown} holds no ${MANIFEST_FILE}: \`new_project\` (\`polymorph project new\`) ` +
        'writes an empty project to start from',
    )
  }

  const moved = misplaced(raw)
  const fileOf = (canonical: string): string => moved.get(canonical)?.path ?? canonical
  for (const [own, holder] of moved) {
    answer.notes.push(
      `${inFolder(folder, holder.path)} holds the ${holder.kind} \`${holder.name}\`, whose ` +
        `file is ${inFolder(folder, own)}: Studio writes it there when it saves`,
    )
  }

  const checked = fromFiles(files, context.registry, before ? { previous: before.project } : {})
  if ('faults' in checked) {
    // An id the core gave a part while reading names nothing in the files, so it is left out.
    const held = new Set(
      [...raw]
        .filter(([path]) => path.endsWith('.json'))
        .flatMap(([, content]) => [...idsIn(parsed(content))]),
    )
    answer.faults = checked.faults.map(({ id, ...fault }) => ({
      ...fault,
      file: inFolder(folder, fileOf(fault.file)),
      ...(id !== undefined && held.has(id) ? { id } : {}),
    }))
    return answer
  }

  const { project, lost } = checked
  answer.ok = true
  answer.holds = {
    screens: project.manifest.screens.length,
    blocks: project.manifest.blocks.length,
    systems: Object.keys(project.systems).length,
    palettes: Object.keys(project.palettes).length,
    assets: Object.keys(project.assets).length,
    frames: project.canvas.frames.length,
    threads: project.comments.length,
  }
  answer.ids = givenIds(
    project,
    raw,
    fileOf,
    before === undefined ? new Set() : idsOf(before.project),
  ).map((missing) => ({ ...missing, file: inFolder(folder, missing.file) }))
  const listed = parsed(files.get(MANIFEST_FILE))
  for (const field of ['screens', 'blocks'] as const) {
    const list = isRecord(listed) && Array.isArray(listed[field]) ? listed[field] : []
    for (const id of project.manifest[field]) {
      if (list.includes(id)) continue
      const part = field === 'screens' ? project.screens[id] : project.blocks[id]
      if (part === undefined) continue
      const own = field === 'screens' ? screenFile(part) : blockFile(part)
      answer.notes.push(
        `${inFolder(folder, MANIFEST_FILE)} does not list ${inFolder(folder, fileOf(own))} in ` +
          `\`${field}\`: it is read at the end of the list, and Studio lists it there when it saves`,
      )
    }
  }
  for (const thread of lost) {
    const screen = project.screens[thread.screen]
    const pinned = [
      thread.element === undefined ? null : `the element \`${thread.element}\``,
      thread.state === undefined ? null : `the state \`${thread.state}\``,
    ].filter((part) => part !== null)
    answer.warnings.push({
      file: inFolder(folder, COMMENTS_FILE),
      path: `$.threads[${project.comments.findIndex((entry) => entry.id === thread.thread)}]`,
      message:
        `the thread is pinned to ${pinned.join(' and ')} of \`${screen?.name ?? thread.screen}\`, ` +
        'which the screen no longer holds: Studio keeps the thread for a person to pin again',
      id: thread.thread,
    })
  }
  return answer
}
