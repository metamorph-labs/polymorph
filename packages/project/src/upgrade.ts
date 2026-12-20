import { idMaker, type RandomBytes } from './ids'
import { PROJECT_FORMAT, PROJECT_VERSION, type Fault, type ProjectFiles } from './model'
import { CANVAS_FILE, MANIFEST_FILE, screenFile } from './names'

/**
 * Bringing a project written in an older format up to this one, and refusing a newer one.
 *
 * The format is a public contract: a minor release may add to it, and only a major release
 * removes from it, with a step here that rewrites a project of the format before. `upgrade` runs
 * the steps from the project's format to this one, in order, over the files of its folder, so a
 * project is read only in the format of this version. A project in a newer format is refused,
 * naming the Polymorph version that wrote it, which reads it.
 */

type Files = Map<string, string | Uint8Array>

/** One step: the files of a project in format `from`, rewritten in format `from + 1`. */
export interface UpgradeStep {
  from: number
  /** What the step changes, in a sentence, for a person reading why their files changed. */
  changes: string
  run: (files: Files, random?: RandomBytes) => Files | { faults: Fault[] }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (content: string | Uint8Array | undefined): string | null => {
  if (content === undefined) return null
  if (typeof content === 'string') return content
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(content)
  } catch {
    return null
  }
}

const parsed = (content: string | Uint8Array | undefined): unknown => {
  const source = text(content)
  if (source === null) return undefined
  try {
    return JSON.parse(source) as unknown
  } catch {
    return undefined
  }
}

const written = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`

/**
 * Format 0, the format before lasting ids: the manifest listed its screens as an object from each
 * screen's name to its file, a screen and its elements had no ids, there were no blocks, a frame
 * on the canvas named its screen by name, and frames and notes had no ids. The step gives each
 * screen, frame and note an id, lists the screens by id in the order the object held them, moves each screen to
 * the file its name gives, and leaves the elements' ids to the reader, which gives every element
 * that has none an id (`fromFiles`).
 */
const fromVersion0: UpgradeStep = {
  from: 0,
  changes:
    'each screen, frame and note gains a lasting id, the manifest lists the screens by id, and each screen moves to the file its name gives',
  run: (files, random) => {
    const manifest = parsed(files.get(MANIFEST_FILE))
    const fault = (file: string, path: string, message: string) => ({
      faults: [{ file, path, message }],
    })
    if (!isRecord(manifest) || !isRecord(manifest['screens'])) {
      return fault(
        MANIFEST_FILE,
        '$.screens',
        'a project of format 0 lists its screens as an object from name to file',
      )
    }
    const make = idMaker(new Set(), random)
    const out: Files = new Map(files)
    const ids = new Map<string, string>()
    for (const [name, file] of Object.entries(manifest['screens'])) {
      if (typeof file !== 'string')
        return fault(MANIFEST_FILE, `$.screens.${name}`, 'expected the screen’s file')
      const screen = parsed(files.get(file))
      if (!isRecord(screen)) return fault(file, '$', 'the screen’s file is not a JSON object')
      const id = make('screen')
      ids.set(name, id)
      out.delete(file)
      out.set(
        screenFile({ name: typeof screen['name'] === 'string' ? screen['name'] : name }),
        written({ ...screen, id }),
      )
    }
    out.set(
      MANIFEST_FILE,
      written({
        ...manifest,
        format: 'polymorph-project/1',
        screens: [...ids.values()],
        blocks: [],
      }),
    )
    const canvas = parsed(files.get(CANVAS_FILE))
    if (isRecord(canvas)) {
      const frames = Array.isArray(canvas['frames']) ? canvas['frames'] : []
      out.set(
        CANVAS_FILE,
        written({
          frames: frames.map((frame) =>
            isRecord(frame)
              ? {
                  ...frame,
                  id: make('frame'),
                  screen:
                    typeof frame['screen'] === 'string'
                      ? (ids.get(frame['screen']) ?? frame['screen'])
                      : frame['screen'],
                }
              : frame,
          ),
          groups: [],
          arrows: [],
          notes: (Array.isArray(canvas['notes']) ? canvas['notes'] : []).map((note: unknown) =>
            isRecord(note) && note['id'] === undefined ? { ...note, id: make('note') } : note,
          ),
        }),
      )
    }
    return out
  },
}

/** The steps, by the format each reads. Every format below this one has a step. */
export const UPGRADES: Readonly<Record<number, UpgradeStep>> = { 0: fromVersion0 }

const FORMAT = /^polymorph-project\/(\d+)$/

/**
 * The project's files in this version's format. A project without a readable `project.json` is
 * passed on unchanged, for the reader to say what is wrong with it.
 */
export function upgrade(
  input: ProjectFiles,
  random?: RandomBytes,
): { files: Files; from: number } | { faults: Fault[] } {
  let files: Files = new Map(input)
  const manifest = parsed(files.get(MANIFEST_FILE))
  if (!isRecord(manifest)) return { files, from: PROJECT_VERSION }
  const format = manifest['format']
  const version = typeof format === 'string' ? FORMAT.exec(format)?.[1] : undefined
  if (version === undefined) {
    return {
      faults: [
        {
          file: MANIFEST_FILE,
          path: '$.format',
          message: `this is not a Polymorph project — its \`format\` is not \`${PROJECT_FORMAT}\``,
        },
      ],
    }
  }
  const from = Number(version)
  if (from > PROJECT_VERSION) {
    const wrote = typeof manifest['polymorph'] === 'string' ? manifest['polymorph'] : null
    return {
      faults: [
        {
          file: MANIFEST_FILE,
          path: '$.format',
          message:
            `the project is in the format \`${String(format)}\`, ` +
            (wrote === null ? 'which a newer Polymorph wrote' : `which Polymorph ${wrote} wrote`) +
            `, and this version reads \`${PROJECT_FORMAT}\` and older — open it with Polymorph ${wrote ?? 'of a newer major version'}${wrote === null ? '' : ' or later'}`,
        },
      ],
    }
  }
  for (let at = from; at < PROJECT_VERSION; at += 1) {
    const step = UPGRADES[at]
    if (step === undefined) {
      return {
        faults: [
          {
            file: MANIFEST_FILE,
            path: '$.format',
            message: `no step upgrades a project of format ${at}`,
          },
        ],
      }
    }
    const next = step.run(files, random)
    if (!(next instanceof Map)) return next
    files = next
  }
  return { files, from }
}
