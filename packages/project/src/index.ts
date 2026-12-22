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
 * link (`link.ts`), the format's published JSON Schemas (`schema.ts`), the operations that are the
 * one way a project changes (`ops.ts`), undo, redo, the history log and versions (`history.ts`),
 * a screen's data and what shows it (`screen-data.ts`),
 * the system's token table, overrides and readability (`system.ts`), the reach of a system change
 * (`impact.ts`), a one-off or a system change for one wish (`decide.ts`), where a project is kept
 * and how a change made outside merges with one made inside (`storage.ts`), what Studio and a
 * designer's agent say over the live connection (`live.ts`), and the theme proposer,
 * which turns plain words, and a brand's exact colours, into a checked system and palette
 * (`./propose`).
 */

export * from './model'
export { changedParts, checkProject, checkScreen, MAX_DEPTH } from './check'
export type { Checked, CheckOptions, CheckResult, CheckScope, ScreenContext } from './check'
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
  ASSET_FOLDERS,
  assetFile,
  ASSETS_FILE,
  blockFile,
  CANVAS_FILE,
  COMMENTS_FILE,
  isProjectPath,
  kebab,
  MANIFEST_FILE,
  paletteFile,
  PROJECT_FOLDERS,
  screenFile,
  sortedAssets,
  systemFile,
} from './names'
export { isNode, mapNodes, mapRoot, namedAssets, nodesOf, placedBlocks } from './tree'
export type { TreeNode, Visited } from './tree'
export { equal, idsIn, placeOf, places } from './places'
export type { Place, Seat } from './places'

export {
  apply,
  applyAll,
  cloneToSystem,
  duplicateScreen,
  FRAME_FIELDS,
  freshIds,
  newElement,
  NOTE_FIELDS,
  OPERATION_TYPES,
  operationFaults,
  removeElement,
  removeScreen,
  SCREEN_FIELDS,
} from './ops'
export type {
  ApplyAllResult,
  ApplyResult,
  Built,
  DocumentPath,
  FrameField,
  NoteField,
  OpContext,
  Operation,
  OperationFault,
  OperationType,
  ScreenField,
} from './ops'
export { newElementWithData, SAMPLE_ROW_TYPE, sampleData, TYPES_MODULE } from './samples'
export type { DataElementResult, SampleHint } from './samples'
export {
  actionsForProp,
  addCase,
  addCaseFrom,
  addData,
  besideChoice,
  changeCase,
  changeData,
  chooseElement,
  conformed,
  dataForProp,
  dataPaths,
  dataUses,
  deciders,
  formAround,
  freeDataName,
  listPaths,
  listsAround,
  readDataKind,
  removeData,
  removeDrawn,
  renameItem,
  repeatElement,
  repeatFromWords,
  shapeFits,
  shapeOfPath,
  stopChoosing,
  stopRepeating,
  typeForProp,
  valueOfPath,
  writeDataKind,
} from './screen-data'
export type {
  ActionChoice,
  DataChange,
  DataKind,
  DataPart,
  DataPath,
  DataUse,
  Decider,
  FormAround,
  ListAround,
  NewData,
  PlainData,
  PlainKind,
} from './screen-data'
export {
  commit,
  compact,
  compare,
  createHistory,
  forgetVersion,
  fromLog,
  head,
  HISTORY_LIMIT,
  historyEntry,
  HISTORY_IGNORE,
  LOG_FORMAT,
  logSize,
  nameVersion,
  perform,
  projectAt,
  record,
  redo,
  restore,
  restoreVersion,
  sameContent,
  startLog,
  toLog,
  undo,
} from './history'
export type {
  Changes,
  Comparison,
  FromLogResult,
  History,
  HistoryEntry,
  HistoryResult,
  Log,
  LogEntry,
  LogOptions,
  ProjectAtResult,
  Snapshot,
  StepDetails,
  TreeChanges,
  Version,
} from './history'
export {
  duplicatePalette,
  duplicateSystem,
  familyOf,
  readability,
  removeMemberException,
  setAxis,
  setMemberException,
  setOverride,
  setPin,
  tokenTable,
} from './system'
export type {
  Control,
  ExceptionKey,
  Readability,
  ReadabilityFault,
  ReadabilityKind,
  SystemRegistry,
  TokenRow,
  TokenSource,
  TokenTable,
  TokenTableResult,
} from './system'
export { impact, memberOf, pairingOf, wearing } from './impact'
export type { Change, Impact, ScreenImpact } from './impact'
export { decide, DENSITIES, oneOffs, RADIUS_STEPS, repeated, systemWay } from './decide'
export type {
  DecideContext,
  Decision,
  OneOffPlace,
  OneOffWay,
  Repeat,
  SystemWay,
  Wish,
} from './decide'
export {
  bytesOf,
  catchUp,
  changesBetween,
  diffFiles,
  fromStore,
  HISTORY_FOLDER,
  isHistoryPath,
  isStorePath,
  STORE_FOLDERS,
  projectFileName,
  reconcile,
  sameFile,
  saver,
  OUTSIDE_CHANGES,
  textOf,
  toStore,
  unchanged,
  UnreadableProject,
  valueAt,
  WHOLE_FILE,
  withChanges,
} from './storage'
export type {
  CatchUpResult,
  ConflictChoices,
  ConflictSide,
  FileChanges,
  FileConflict,
  FileContent,
  FileDiff,
  ProjectStore,
  Reconciled,
  Saver,
  Stored,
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

export {
  blockEdit,
  blockReach,
  blocksPlacedBy,
  detachPlacement,
  freeBlockName,
  isBlockAddress,
  nearCopies,
  outermost,
  placeBlock,
  placementsOf,
  readAddress,
  saveAsBlock,
  spotAfter,
  throughBlocks,
} from './blocks'
export type {
  BlockAddress,
  BlockReach,
  Detached,
  NearCopy,
  Placed,
  PlacementPlace,
  Saved,
  Spot,
  TextVocabulary,
  ThroughBlocks,
} from './blocks'
export { copyNodes, isFragment, pasteNodes } from './copies'
export { dropOps, lawfulSpots, readSpots, sameSpot, seatsOf, spotOfNodes } from './spots'
export type { Carried, DropSpot, SpotReading } from './spots'
export type { Fragment, Pasted } from './copies'
export { foldOneOffs, undoOneOff, wishesOf } from './fold'
export type { Folded, OneOffWishes } from './fold'
export {
  agentName,
  bridgeOrigin,
  CODE_ALPHABET,
  connectionCode,
  isAgentMessage,
  isLiveAnswer,
  isLiveRequest,
  isLiveView,
  isStudioMessage,
  LIVE_LIMITS,
  LIVE_PROTOCOL,
  newSecret,
  readConnectionCode,
  SECRET_LENGTH,
  STUDIO_ORIGINS,
} from './live'
export type {
  AgentMessage,
  LiveAnswer,
  LiveCanvasSelected,
  LiveFault,
  LiveRequest,
  LiveSelected,
  LiveView,
  ReadCode,
  StudioMessage,
} from './live'
