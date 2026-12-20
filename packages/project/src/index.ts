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
 * It holds the format's identifier and the theme proposer, which turns plain words, and a brand's
 * exact colours, into a checked system and palette (`./propose`).
 */

/**
 * The format of a project, written into every project's manifest. A minor release may add to the
 * format; only a major release removes from it, with a step that upgrades an older project. A
 * tool refuses a project whose format it does not know and names the version that reads it.
 */
export const PROJECT_FORMAT = 'polymorph-project/1'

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
