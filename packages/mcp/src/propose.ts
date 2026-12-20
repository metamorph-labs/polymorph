import type { Registry } from '@polymorph/registry'
import {
  proposeTheme as proposeFrom,
  type ProposeAnswer,
  type ProposeArgs,
} from '@polymorph/project/propose'

/**
 * `propose_theme`: the theme proposer of `@polymorph/project`, over the registry's theme
 * catalogue. The proposer is browser-safe and takes the catalogue as an argument, so a design
 * tool in a page and this server give the same answer to the same words.
 *
 * The table of words is re-exported here because the server's description of the tool lists
 * them, and `tools.ts` re-exports the rest so the server imports every tool from one place.
 */

export {
  DEGREES,
  IGNORED,
  PHRASES,
  phraseHead,
  PROJECTIONS,
  vocabulary,
} from '@polymorph/project/propose'
export type {
  Move,
  Phrase,
  Projection,
  ProposeAnswer,
  ProposeArgs,
  RationaleEntry,
  ReadWord,
  UnreadEntry,
  WordReading,
} from '@polymorph/project/propose'

/**
 * Takes the context structurally instead of importing `ToolContext`, which
 * would create an import cycle for a type this needs only one field of.
 * Nothing here reads the repository: a proposal is a projection of the
 * catalogue plus the engine's verdict on it.
 */
export function proposeTheme(context: { registry: Registry }, args: ProposeArgs): ProposeAnswer {
  return proposeFrom(context.registry.theme, args)
}
