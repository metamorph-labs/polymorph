/**
 * `@polymorph/project`: the core of a design project, shared by Studio, the MCP server and the
 * command line.
 *
 * A project is a folder of plain JSON: the product's systems and palettes, its screens and the
 * notes and comments on them. This package holds what every tool that reads or changes one needs,
 * so a page, a worker and a server give the same answer. It imports no framework and no node
 * module (`browser-surface.test.ts` holds it to that), and it reads no file: whatever a project is
 * read from, a folder, a downloaded file or a link, the caller reads it and hands the data in.
 *
 * It holds the format (`model.ts`) and its checker (`check.ts`), lasting ids (`ids.ts`), a project as
 * the files of its folder (`files.ts`) and as one project file (`bundle.ts`), the upgrade of an
 * older format (`upgrade.ts`), what may come in from outside (`safe.ts`), the payload of a Studio
 * link (`link.ts`), the format's published JSON Schemas (`schema.ts`), where a project is kept
 * and how a change made outside merges with one made inside (`storage.ts`), and the theme proposer,
 * which turns plain words, and a brand's exact colours, into a checked system and palette
 * (`./propose`).
 */

export * from './model'
export { checkProject, checkScreen, MAX_DEPTH } from './check'
export type { Checked, CheckResult, ScreenContext } from './check'
export {
  assignIds,
  assignScreenIds,
  ID_PATTERN,
  ID_PREFIXES,
  idMaker,
  idPattern,
  idsOf,
  isId,
  matchBlockIds,
  matchIds,
  newId,
} from './ids'
export type { IdKind, IdPrefix, MatchOptions, RandomBytes } from './ids'
export { fromFiles, jsonText, ordered, toFiles } from './files'
export type { KeyOrder, ReadOptions } from './files'
export { bundle, BUNDLE_EXTENSION, BUNDLE_FORMAT, pathFault, unbundle } from './bundle'
export { fromBase64, fromBase64Url, toBase64, toBase64Url } from './base64'
export { upgrade, UPGRADES } from './upgrade'
export type { UpgradeStep } from './upgrade'
export {
  EXTENSIONS,
  LIMITS,
  readableSize,
  sanitiseSvg,
  sizeFault,
  sniff,
  SVG_MAX_DEPTH,
  SVG_MAX_ELEMENTS,
} from './safe'
export type { FileType, Limited, SvgResult } from './safe'
export { decodeLink, encodeLink, LINK_LIMIT, LINK_VERSION, MAX_INFLATED } from './link'
export type { LinkPayload } from './link'
export { jsonSchema, SCHEMA_DIR, SCHEMA_DOCUMENTS, schemaFiles } from './schema'
export {
  ASSETS_FILE,
  assetFile,
  blockFile,
  CANVAS_FILE,
  COMMENTS_FILE,
  kebab,
  MANIFEST_FILE,
  paletteFile,
  screenFile,
  sortedAssets,
  systemFile,
} from './names'
export { isNode, mapNodes, mapRoot, namedAssets, nodesOf, placedBlocks } from './tree'
export type { TreeNode, Visited } from './tree'
export {
  bytesOf,
  changesBetween,
  diffFiles,
  HISTORY_FOLDER,
  isHistoryPath,
  isProjectPath,
  PROJECT_FOLDERS,
  projectFileName,
  reconcile,
  sameFile,
  saver,
  textOf,
  unchanged,
  UnreadableProject,
  withChanges,
} from './storage'
export type {
  FileChanges,
  FileConflict,
  FileContent,
  FileDiff,
  ProjectStore,
  Reconciled,
  Saver,
  StoredFiles,
  StoreKind,
} from './storage'

export {
  COLOUR_NAMES,
  DEGREES,
  IGNORED,
  PHRASES,
  phraseHead,
  productSlug,
  PROJECTIONS,
  proposeTheme,
  vocabulary,
} from './propose'
export type {
  HouseCatalogue,
  HousePalette,
  HouseSystem,
  Move,
  Phrase,
  Projection,
  ProposeAnswer,
  ProposeArgs,
  RationaleEntry,
  ReadWord,
  UnreadEntry,
  WordReading,
} from './propose'
