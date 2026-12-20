import type { Pairing } from '@polymorph/project'

/**
 * A pairing in a designer's words: "the starter system and palette" when both share a name, which
 * a new project's pairing does, otherwise "the calm system and the ocean palette".
 */
export function pairingWords(pairing: Pairing): string {
  return pairing.system === pairing.palette
    ? `the ${pairing.system} system and palette`
    : `the ${pairing.system} system and the ${pairing.palette} palette`
}
