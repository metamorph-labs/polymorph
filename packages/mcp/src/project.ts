import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { installFramework, MANIFEST_FILE, readManifest } from '@polymorph/cli'
import {
  codeFrameworkOf,
  FRAMEWORK_VOCABULARY,
  FRAMEWORKS,
  type Framework,
} from '@polymorph/registry/frameworks'

/**
 * What a tool reads of the project it was started for: which packages it
 * depends on, the framework its install manifest records, and from those the
 * framework a tool answers in when the caller names none.
 *
 * It is its own module because the tools that read and the tools that write
 * both ask it, and it reads two small files: a tool that only looks a member
 * up loads it without the emitter and the red rules the write tools load.
 * Nothing here writes.
 */

/**
 * The web framework the project is written in, or `undefined` when there is
 * no project or it names none: the framework its install manifest records,
 * else the first whose vocabulary its `package.json` depends on, React's first.
 * `get_component` answers in it when the caller names no framework.
 */
export function projectFramework(context: { project?: string }): Framework | undefined {
  const project = context.project
  if (project === undefined) return undefined
  const recorded = recordedFramework(project)
  if (recorded !== undefined) return recorded
  return FRAMEWORKS.find(
    (framework) => declares(project, 'package.json', FRAMEWORK_VOCABULARY[framework]) === true,
  )
}

/**
 * Whether the package a project path belongs to declares a dependency, or
 * `null` when that cannot be determined.
 *
 * Uses the nearest `package.json` at or above the path, because a project can
 * be a workspace, and the relevant manifest is that of the package the file is
 * in. A manifest that cannot be read is not a "no". Each caller decides what
 * an unknown answer means for it.
 */
export function declares(project: string, path: string, name: string): boolean | null {
  let directory = dirname(resolve(project, path))
  while (!existsSync(resolve(directory, 'package.json'))) {
    const above = dirname(directory)
    if (above === directory) return null
    directory = above
  }

  try {
    const manifest = JSON.parse(readFileSync(resolve(directory, 'package.json'), 'utf8')) as Record<
      string,
      Record<string, string> | undefined
    >
    return ['dependencies', 'devDependencies', 'peerDependencies'].some(
      (field) => manifest[field]?.[name] !== undefined,
    )
  } catch {
    return null
  }
}

/**
 * The module a rewritten `<button>` may import `Button` from, or `null` when
 * this project has none.
 *
 * The one fix that writes an import of a member needs this answer, and a wrong
 * guess breaks the file the fix touched. A project that vendors its members
 * imports them by path and has no such package to name. The module is the
 * framework's vocabulary (`@polymorph/react-ui`, `@polymorph/solid-ui`, …).
 *
 * For a file, the question is asked of the package the file is in, and only a
 * clear yes counts. For a fragment that is not a file yet, there is no package
 * to ask. The answer is then the vocabulary's own package, which the emitter
 * also writes, unless the project is recorded as vendoring instead: it has an
 * install manifest and no dependency on the package.
 */
export function vocabularyFor(
  context: { project?: string },
  framework: Framework,
  path?: string,
): string | null {
  // An element is not imported by name, so a rewritten `<button>` has nothing to import.
  if (framework === 'elements') return null
  const vocabulary = FRAMEWORK_VOCABULARY[framework]
  const project = context.project
  if (project === undefined || !existsSync(resolve(project, 'package.json'))) return vocabulary

  if (path !== undefined) return declares(project, path, vocabulary) === true ? vocabulary : null

  if (declares(project, 'package.json', vocabulary) === true) return vocabulary
  // A `polymorph.json` that holds only a moved list records no install, and no vendoring.
  return recordsInstall(project) ? null : vocabulary
}

/** Whether the project's install manifest records an install: one that cannot be read counts. */
function recordsInstall(project: string): boolean {
  if (!existsSync(resolve(project, MANIFEST_FILE))) return false
  try {
    return readManifest(project) !== null
  } catch {
    return true
  }
}

/**
 * The framework a tool reads code or a spec in, when the caller names none:
 * the registry's `codeFrameworkOf`, asked with this project's facts.
 *
 * Every tool that reads code or a screen spec asks it, so a fragment
 * `validate` passes is the fragment `fix` leaves alone, and a spec `validate`
 * accepts is the spec `emit_screen` writes: `validate` and `fix` for a
 * fragment or a spec, which have no path, `fix_file` for a file, and
 * `emit_screen` for a TSX path. `polymorph check` asks the same function, so
 * a file it passes is a file `fix_file` leaves alone.
 *
 * A package uses a vocabulary when it depends on it, or when the project's
 * install manifest records that framework's members as vendored, or the
 * project as a page's (`elements`). In a Solid package a rewritten `<button>`
 * imports from `@polymorph/solid-ui` and `class` reads as Solid's. `path` is
 * the file in the project. Without one, the project's own `package.json`
 * answers. A page with no build has no `package.json`, and its manifest
 * answers. Without a project, the answer is React's.
 */
export function codeFrameworkIn(
  context: { project?: string },
  asked: Framework | undefined,
  path?: string,
): Framework {
  const project = context.project
  const recorded = project === undefined ? undefined : recordedFramework(project)
  return codeFrameworkOf(
    asked,
    path,
    project === undefined ||
      (!existsSync(resolve(project, 'package.json')) && recorded === undefined)
      ? null
      : (framework) =>
          recorded === framework ||
          declares(project, path ?? 'package.json', FRAMEWORK_VOCABULARY[framework]) === true,
  )
}

/**
 * The framework the project's install manifest records, or `undefined` when it
 * records none or cannot be read.
 */
function recordedFramework(project: string): Framework | undefined {
  try {
    return readManifest(project)?.framework
  } catch {
    return undefined
  }
}

/**
 * The framework an install in the project plans in, by `polymorph add`'s rule
 * (`installFramework`): the project's manifest decides once there is one, and
 * a framework asked for that differs from it is refused.
 */
export function installFrameworkOf(context: { project?: string }, asked?: Framework): Framework {
  const manifest = context.project === undefined ? null : readManifest(context.project)
  return installFramework(manifest === null ? null : manifest.framework, asked)
}
