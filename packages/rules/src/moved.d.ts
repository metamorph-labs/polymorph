/** The file the moved list is in, at the project's root: `polymorph.json`. */
export declare const MOVED_FILE: 'polymorph.json'

/** The field of that file that holds the list: `moved`. */
export declare const MOVED_FIELD: 'moved'

/**
 * The moved list of the project at `dir`, as paths or globs from `dir`, or `null` when there is
 * none and every file is held.
 */
export function movedFiles(dir: string | URL): string[] | null

/**
 * The globs that match the moved files, each entry as itself and as a directory, or `null` when
 * there is no list.
 */
export function movedGlobs(dir: string | URL): string[] | null

/** The `ignores` that keep an ESLint block to the moved files; empty when there is no list. */
export function notMoved(dir: string | URL): string[]
