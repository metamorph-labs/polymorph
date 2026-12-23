import { tokenTable, type Project } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { smallProject } from '../storage/project.fixture'
import { loadStarter } from '../starter/starter'
import { guideName, guideStylesheet, systemGuide } from './guide'
import { guideHtml, guideMarkdown } from './guide-text'

/** The system guide's model and its two files, from projects built here and the starter project. */

/** A colour the plain system draws, to pin: a test writes no colour of its own. */
function drawn(name: string): string {
  const table = tokenTable(smallProject(), { system: 'plain', palette: 'neutral' }, REGISTRY)
  if (!table.ok) throw new Error('the pairing does not resolve')
  return (table.table.light.find((row) => row.name === name) as { value: string }).value
}

const PIN = drawn('--pm-danger-solid')

/** The small project with a one-off, a member exception and a pinned colour. */
function decided(): Project {
  const project = smallProject()
  const plain = project.systems['plain'] as Project['systems'][string]
  project.systems['plain'] = {
    ...plain,
    overrides: {
      exceptions: [
        {
          component: 'card',
          family: 'radius',
          class: 'surface',
          step: 'lg',
          because: 'Cards are softer than fields here.',
        },
      ],
    },
  }
  const neutral = project.palettes['neutral'] as Project['palettes'][string]
  project.palettes['neutral'] = { ...neutral, pins: { light: { 'accent.bg': PIN } } }
  const welcome = project.screens['scr_welcome0'] as Project['screens'][string]
  project.screens['scr_welcome0'] = {
    ...welcome,
    root: {
      id: 'n_stack000',
      component: 'Stack',
      children: [
        {
          id: 'n_dense000',
          component: 'DensityScope',
          props: { value: 'compact' },
          exception: { rung: 2, because: 'A long list on a phone.' },
          children: [{ id: 'n_hello000', component: 'Text', children: ['Welcome <back>'] }],
        },
      ],
    },
  }
  return project
}

describe('the system guide', () => {
  it('names each system’s choices, fonts and exceptions, and the screens that wear it', () => {
    const guide = systemGuide(decided(), REGISTRY, '1.0.30')
    const [plain] = guide.systems
    expect(plain?.name).toBe('plain')
    expect(plain?.choices).toContainEqual(['Corners', 'Soft'])
    expect(plain?.choices).toContainEqual(['Depth', 'Lines'])
    expect(plain?.fonts.map(([slot]) => slot)).toEqual(['Body', 'Display', 'Code'])
    expect(plain?.exceptions).toEqual([
      {
        member: 'Card',
        change: 'Corners of cards and panels: Large',
        because: 'Cards are softer than fields here.',
      },
    ])
    expect(plain?.screens).toEqual(['Welcome view'])
  })

  it('names each palette’s colours and the ones it pins', () => {
    const [neutral] = systemGuide(decided(), REGISTRY, '1.0.30').palettes
    expect(neutral?.choices).toContainEqual(['Colour strength', 'None'])
    expect(neutral?.pins).toEqual([{ role: 'Accent fill', mode: 'light', color: PIN }])
  })

  it('lists every token of each pairing in use, in light and dark, by family', () => {
    const [tokens] = systemGuide(decided(), REGISTRY, '1.0.30').tokens
    expect(tokens?.pairing).toEqual({ system: 'plain', palette: 'neutral' })
    expect(tokens?.fault).toBeUndefined()
    const accent = tokens?.families.find((family) => family.family === 'Accent')
    const fill = accent?.rows.find((row) => row.name === '--pm-accent-bg')
    expect(fill).toMatchObject({ light: PIN, source: 'Pinned, dark: derived' })
    expect(tokens?.families.map((family) => family.family)).toContain('Corners')
  })

  it('counts the members the screens draw, and lists the one-offs with their reasons', () => {
    const guide = systemGuide(decided(), REGISTRY, '1.0.30')
    expect(guide.members).toEqual([
      { name: 'Stack', count: 1, screens: ['Welcome view'] },
      { name: 'Text', count: 1, screens: ['Welcome view'] },
    ])
    expect(guide.oneOffs).toEqual([
      {
        member: 'Text',
        change: 'compact density',
        where: 'On “Welcome view”',
        because: 'A long list on a phone.',
        kind: 'A scope',
      },
    ])
    expect(guide.screens).toEqual([
      {
        title: 'Welcome view',
        name: 'WelcomeView',
        purpose: 'Greets a person and starts them off.',
        pairing: { system: 'plain', palette: 'neutral' },
        states: [],
      },
    ])
    expect(guideName(guide)).toBe('Relay system guide')
  })

  it('writes Markdown with a table for each part', () => {
    const markdown = guideMarkdown(systemGuide(decided(), REGISTRY, '1.0.30'))
    expect(markdown.startsWith('# Relay: system guide\n')).toBe(true)
    for (const heading of [
      '## Systems',
      '## Palettes',
      '## Tokens',
      '## Components in use',
      '## One-offs',
      '## Screens',
    ]) {
      expect(markdown).toContain(`\n${heading}\n`)
    }
    expect(markdown).toContain(
      '| Card | Corners of cards and panels: Large | Cards are softer than fields here. |',
    )
    expect(markdown).toContain(`| \`--pm-accent-bg\` | \`${PIN}\` |`)
  })

  it('writes an HTML page that wears the main system and escapes what the project says', () => {
    const project = decided()
    project.manifest.name = 'Relay <beta>'
    const css = guideStylesheet(project)
    expect(css).toContain('--pm-bg-app')
    const html = guideHtml(systemGuide(project, REGISTRY, '1.0.30'), css)
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('<html lang="en" data-system="plain" data-palette="neutral">')
    expect(html).toContain('<title>Relay &lt;beta&gt;: system guide</title>')
    expect(html).toContain(`<span class="swatch" style="background: ${PIN}"></span>`)
    expect(html).not.toContain('<beta>')
    expect(html).not.toContain('<script')
  })

  it('reads the starter project', async () => {
    const guide = systemGuide(await loadStarter(), REGISTRY, '1.0.30')
    expect(guide.screens.length).toBeGreaterThan(5)
    expect(guide.members.length).toBeGreaterThan(10)
    expect(guide.tokens.every((tokens) => tokens.fault === undefined)).toBe(true)
    expect(guideMarkdown(guide)).toContain('DataTable')
  })
})
