import { Icon } from '@polymorph/solid'

import { DEFINITIONS } from '../definitions'
import { define, ELEMENTS, type ServerElement } from './foundation'

/**
 * Every element the vocabulary ships, as a server renders it: each element's
 * definition module, read with the server's `define` (`foundation.ts`), and
 * `poly-icon`, whose module the foundation holds and which renders the Solid
 * foundation's Icon.
 */
import.meta.glob(
  '../{ai,archetypes,charts,controls,exceptions,layout,overlays,structure}/[A-Z]*.ts',
  {
    eager: true,
  },
)
define(DEFINITIONS['poly-icon'] as ServerElement['definition'], Icon)

export { ELEMENTS }

/**
 * The elements a server leaves as the page wrote them, each with the reason
 * the report gives. Each renders in the browser as it does on any page.
 */
export const LEFT: Readonly<Record<string, string>> = {
  'poly-screen': 'a run-time screen draws its document in the browser',
}
