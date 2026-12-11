/**
 * The system card's ceiling, in characters, stated once.
 *
 * The ceiling is what the first read of a session may cost: twelve thousand tokens, which is
 * 48,000 characters at `CHARS_PER_TOKEN` (`card.ts`). An agent reads the card whole before it
 * writes anything, beside a skill and the tool list its client sends with every request, and
 * every agent in every application reads it, so each character on the card is paid in every
 * session. A card that doubled would still render and read correctly while no longer fitting
 * the share of a context window it was sized for. The card's own law (`card.test.ts`) and the
 * tools that serve the card (`packages/mcp`) all read this number, and the description of
 * `get_system_card` states the card's measured size in tokens, which a law in
 * `packages/mcp/src/tools.test.ts` computes from the card.
 *
 * The ceiling sits above the measured card, so an ordinary addition passes: a member line is
 * about two hundred characters, a prop name or a colour role a dozen. A jump fails: a new
 * section, or a segment on every member, is the growth the ceiling is for, and the message of
 * `card.test.ts` names what to trade first.
 *
 * When what was added cannot be traded, raise the ceiling by `CARD_STEP_CHARS` in a change of
 * its own, with the reason in the commit, and the token figure in the paragraph above with it.
 */
export const CARD_CEILING_CHARS = 48_000

/** The step the ceiling is raised by, so a raise is a round number two branches rarely both make. */
export const CARD_STEP_CHARS = 2_000

/**
 * A platform card says, for every adapted member, how it renders there, which the web card
 * never has to. Its ceiling is the web ceiling plus room for about fifteen one-line notes.
 */
export const PLATFORM_CARD_CEILING_CHARS = CARD_CEILING_CHARS + 800
