import type { Asset, Block, Screen } from './model'

/**
 * The file each part of a project is written to. The checker names a fault by the file it is in
 * and `files.ts` writes to the same paths, so both read them from here.
 */

/**
 * A name in kebab case, for a file name: `InboxView` is `inbox-view`, `HTMLView` is `html-view`
 * and `Order summary` is `order-summary`. Accents are dropped, and every run of anything but a
 * letter or a digit is one hyphen. A name with no letter or digit has no kebab form (`''`).
 */
export function kebab(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** The manifest's file, at the folder's top. */
export const MANIFEST_FILE = 'project.json'
/** The canvas's file: where each screen is drawn. */
export const CANVAS_FILE = 'canvas.json'
/** The comments' file: every thread of the project. */
export const COMMENTS_FILE = 'comments.json'
/** The asset list's file. Each asset's bytes are in the folder of its kind beside it. */
export const ASSETS_FILE = 'assets/assets.json'

/** The folder a kind of asset is kept in. */
export const ASSET_FOLDERS: Record<Asset['kind'], string> = {
  font: 'assets/fonts',
  icon: 'assets/icons',
  image: 'assets/images',
}

/** A system's file, by the system's name. */
export const systemFile = (name: string): string => `systems/${name}.json`
/** A palette's file, by the palette's name. */
export const paletteFile = (name: string): string => `palettes/${name}.json`
/** A screen's file: its name in kebab case, in `screens/`. */
export const screenFile = (screen: Pick<Screen, 'name'>): string =>
  `screens/${kebab(screen.name)}.json`
/** A block's file: its name in kebab case, in `blocks/`. */
export const blockFile = (block: Pick<Block, 'name'>): string => `blocks/${kebab(block.name)}.json`
/** An asset's bytes' file: its file name, in the folder of its kind. */
export const assetFile = (asset: Pick<Asset, 'kind' | 'file'>): string =>
  `${ASSET_FOLDERS[asset.kind]}/${asset.file}`

/**
 * The folders a project's files are in, relative to the project's folder, its top (`''`) first.
 * A tool that reads a folder lists these and no other, so a project kept inside a repository's
 * `design/` folder reads none of the repository's other files.
 */
export const PROJECT_FOLDERS: readonly string[] = [
  '',
  'systems',
  'palettes',
  'screens',
  'blocks',
  'assets',
  ...Object.values(ASSET_FOLDERS),
]

/** A system's, a palette's, a screen's or a block's file: a JSON file in the folder of its kind. */
const PART_FILE = /^(?:systems|palettes|screens|blocks)\/[^/]+\.json$/

/** The files of the assets, by kind: any file directly in the kind's folder. */
const ASSET_FILE = new RegExp(
  `^(?:${Object.values(ASSET_FOLDERS)
    .map((folder) => folder.replace('/', '\\/'))
    .join('|')})\\/[^/]+$`,
)

/**
 * Whether a path, relative to the project's folder, is a file the project's layout names
 * (`model.ts`). `history/` is not: the history module keeps it, and a check of the project
 * reads none of it.
 */
export function isProjectPath(path: string): boolean {
  return (
    path === MANIFEST_FILE ||
    path === CANVAS_FILE ||
    path === COMMENTS_FILE ||
    path === ASSETS_FILE ||
    PART_FILE.test(path) ||
    ASSET_FILE.test(path)
  )
}

/** Assets in the order `assets/assets.json` lists them: by kind, then by file. */
export function sortedAssets<T extends Pick<Asset, 'kind' | 'file' | 'id'>>(
  assets: readonly T[],
): T[] {
  const rank = (asset: T) => Object.keys(ASSET_FOLDERS).indexOf(asset.kind)
  return [...assets].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}
