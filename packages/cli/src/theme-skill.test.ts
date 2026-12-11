import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { buildRegistry } from '@polymorph/registry'
import { admitTheme } from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { documentsReference } from './skills/theme-documents'

/**
 * The theme skill's reference tells a model that `theme validate` admits each
 * palette it prints. This admits each one, with a shipped system, so the text
 * cannot teach a palette the laws refuse or one that earns a warning.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const reference = documentsReference(buildRegistry(ROOT), 'polymorph')

/** Every palette document the reference prints in a `json` fence. */
const palettes = [...reference.matchAll(/```json\n([\s\S]*?)\n```/g)]
  .map((match) => JSON.parse(match[1] ?? 'null') as Record<string, unknown>)
  .filter((document) => 'accentHue' in document)
  // An editor reads `$schema`; the palette's own name stands in for a file.
  .map(({ $schema: _schema, ...palette }) => palette)

describe('the palettes the theme skill prints', () => {
  it('prints the one-colour brand and the brand’s whole palette', () => {
    expect(palettes.map((palette) => palette['name'])).toEqual(['acme-blue', 'damson'])
  })

  it.each(['plain', 'journal', 'pop'])('are admitted on %s with no warning', (name) => {
    const system = JSON.parse(readFileSync(resolve(ROOT, `design/systems/${name}.json`), 'utf8'))
    for (const palette of palettes) {
      const admission = admitTheme({ system, palette })
      expect(
        admission.faults.map((fault) => fault.message),
        String(palette['name']),
      ).toEqual([])
      expect(admission.warnings, String(palette['name'])).toEqual([])
    }
  })

  it('names every role a palette may pin', () => {
    for (const role of ['bg.app', 'text.primary', 'border.default', 'accent.gradientTo']) {
      expect(reference).toContain(`\`${role}\``)
    }
  })
})
