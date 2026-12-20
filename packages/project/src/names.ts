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
