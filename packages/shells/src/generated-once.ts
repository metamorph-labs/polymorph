import { loadRegistry } from '@polymorph/registry'

import { generateShells, TARGETS, type ShellTarget } from './generate'

/**
 * Each target's generated files, generated once in a process for the laws that read them.
 *
 * The freshness law (`shells.test.ts`) and the Svelte, Solid and Angular renderers' own laws read
 * what a target generates from the current descriptions and registry. A target is generated the
 * first time a law in the process asks for it, and every later law in the process reads the same
 * files. A test run's workers end with the run, so the files are always a generation of the
 * sources the run reads. `shells.test.ts` also generates every target a second time apart from
 * this, so a renderer that gave two different results would still fail its law.
 */

const generations = new Map<string, Promise<Map<string, string>>>()

/** Every file the targets generate, formatted, by repository path, in the targets' order. */
export async function generatedOnce(
  root: string,
  targets: readonly ShellTarget[] = TARGETS,
): Promise<Map<string, string>> {
  const files = new Map<string, string>()
  for (const target of targets) {
    const id = `${root}\0${target.name}`
    let generation = generations.get(id)
    if (generation === undefined) {
      generation = generateShells(root, loadRegistry(root), undefined, [target])
      generations.set(id, generation)
    }
    for (const [path, text] of await generation) files.set(path, text)
  }
  return files
}
