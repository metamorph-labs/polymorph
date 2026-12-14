import {
  composeTheme,
  LAWFUL_PAIRINGS,
  MODES,
  parsePalette,
  parseSystem,
  resolveTheme,
} from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import neutral from '../../../../design/palettes/neutral.json'
import orchid from '../../../../design/palettes/orchid.json'
import plain from '../../../../design/systems/plain.json'
import pop from '../../../../design/systems/pop.json'
import { findComponent, REGISTRY } from '../registry'
import { contrastRows, criteria, FOCUS_ROLE } from './evidence'

const THEMES = [
  resolveTheme(composeTheme(parseSystem(plain), parsePalette(neutral))),
  resolveTheme(composeTheme(parseSystem(pop), parsePalette(orchid))),
]

function component(name: string) {
  const found = findComponent(name)
  if (found === undefined) throw new Error(`${name} is not in the registry`)
  return found
}

describe('the contrast a component page shows', () => {
  it('never shows a colour below its floor, on any component, in a shipped theme', () => {
    for (const theme of THEMES) {
      for (const entry of REGISTRY.components) {
        for (const row of contrastRows(entry, theme)) {
          for (const mode of MODES) {
            expect(
              row.worst[mode],
              `${theme.name} ${mode} ${entry.name} ${row.role}`,
            ).toBeGreaterThanOrEqual(row.floor)
          }
        }
      }
    }
  })

  it('lists the label on a filled Button, its edges and its focus ring', () => {
    const roles = contrastRows(component('Button'), THEMES[0]!).map((row) => row.role)
    expect(roles).toContain('accent.contrast')
    expect(roles).toContain('border.field')
    expect(roles).toContain(FOCUS_ROLE)
  })

  it('counts each background a colour is held on once, though both modes measure it', () => {
    const row = contrastRows(component('Button'), THEMES[0]!).find(
      (entry) => entry.role === 'accent.contrast',
    )
    const held = LAWFUL_PAIRINGS.filter(
      (pairing) => pairing.foreground === 'accent.contrast' && pairing.minRatio !== undefined,
    )
    expect(row?.backgrounds).toBe(held.length)
  })

  it('leaves out the disabled text colour, which WCAG exempts', () => {
    const roles = contrastRows(component('Input'), THEMES[0]!).map((row) => row.role)
    expect(roles).not.toContain('text.disabled')
  })

  it('shows nothing for a layout container that draws no colour', () => {
    expect(contrastRows(component('Stack'), THEMES[0]!)).toEqual([])
  })
})

describe('the WCAG criteria a component page names', () => {
  it('names keyboard and focus only where a test checks them', () => {
    const button = component('Button')
    const named = criteria(button, contrastRows(button, THEMES[0]!)).map(([criterion]) => criterion)
    expect(named).toContain('2.1.1 Keyboard')
    expect(named).toContain('4.1.2 Name, Role, Value')

    const text = component('Text')
    const forText = criteria(text, contrastRows(text, THEMES[0]!)).map(([criterion]) => criterion)
    expect(forText).not.toContain('2.1.1 Keyboard')
    expect(forText).not.toContain('2.4.7 Focus Visible')
  })
})
