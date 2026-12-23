import type { Pairing, Project } from '@polymorph/project'

import { themeName } from './looks'

/**
 * A system or a palette as a designer reads it. The one a project started with carries the
 * product's own name as the person typed it ("Brew & Co"); any other is its file's name as words,
 * so `calm-dark` is "Calm dark". The name code uses is the file's, which Handoff shows.
 */
export function lookTitle(name: string, project: Project): string {
  const product = project.manifest.name
  if (name === themeName(product)) return product
  const words = name.replace(/-+/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * A pairing in a designer's words: "the Acme system" when its system and palette share a name,
 * which a new project's pairing does, otherwise "the Calm system in the Ocean palette".
 */
export function pairingWords(pairing: Pairing, project: Project): string {
  const system = lookTitle(pairing.system, project)
  return pairing.system === pairing.palette
    ? `the ${system} system`
    : `the ${system} system in the ${lookTitle(pairing.palette, project)} palette`
}
