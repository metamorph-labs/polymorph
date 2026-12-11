/**
 * The system card's ceiling, in characters, stated once.
 *
 * The card should cost low thousands of tokens: an agent receives it instead of the repository,
 * and a card that doubled would still render and read correctly while no longer fitting the
 * window it was sized for. The card's own law (`card.test.ts`) and the tools that serve the card
 * (`packages/mcp`) all read this number.
 *
 * The ceiling has headroom: about two thousand characters above the measured card, which is
 * room for some twenty member lines. With no headroom every branch that adds a member raises
 * the number, and two such branches conflict on it when they merge. The headroom is for
 * growth an agent cannot work without: a member, a colour role or a prop name. Compress
 * before raising, as `card.test.ts` says.
 *
 * When the card comes within five hundred characters of the ceiling, raise the ceiling by
 * `CARD_STEP_CHARS` in a change of its own, with the reason in the commit. The law
 * `card.test.ts` reports the room left on every run.
 */
export const CARD_CEILING_CHARS = 48_000

/** The step the ceiling is raised by, so a raise is a round number two branches rarely both make. */
export const CARD_STEP_CHARS = 2_000

/**
 * A platform card says, for every adapted member, how it renders there, which the web card
 * never has to. Its ceiling is the web ceiling plus room for about fifteen one-line notes.
 */
export const PLATFORM_CARD_CEILING_CHARS = CARD_CEILING_CHARS + 800
