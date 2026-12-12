import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { systemOverridesSchema, systemSchema } from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { readAgent } from './agent'
import { type Registry } from './build'
import { loadRegistry } from './cache'
import {
  agentSegment,
  CHARS_PER_TOKEN,
  estimateTokens,
  factored,
  renderSystemCard,
  valueList,
} from './card'
import { CARD_CEILING_CHARS, PLATFORM_CARD_CEILING_CHARS } from './card-budget'
import { firstDifference } from './diff'
import { INSTALLED_PACKAGES } from './install'

/**
 * The system card's laws.
 *
 * Two claims and one budget. The budget matters most. An agent receives the
 * card *instead of* the repository, so a silent failure defeats the card's
 * purpose. A card that doubled in size would still render and still read
 * correctly, but it would stop fitting. The only symptom would be worse output
 * from a model nobody was watching.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry = loadRegistry(ROOT)
const card = renderSystemCard(registry)

/**
 * The budget, in characters. The number and the reason for its headroom are in
 * `card-budget.ts`, where the tools that serve the card read it too.
 *
 * Growth is justified when the new content is something an agent cannot infer and cannot work
 * without. A model not told that `CheckboxGroup` exists stacks bare Checkboxes. One not told
 * about `Histogram` uses a `BarChart` over a continuum. One not told about `border.field` writes
 * `border.default` on a field. One not told about `messages` ships "Select all" to a French
 * screen. Carrying names like these is the card's job.
 *
 * Compress before raising. A member's opening sentence should match the length of its
 * neighbours' ("Inline status callout" is the house register), because every agent pays for each
 * paragraph on the card. One shared type is cheaper than many: the chart tier's single
 * `ChartMessages` type costs the card one prop name per member, where a type per member would
 * add eight type names and forty-odd keys.
 */
const BUDGET_CHARS = CARD_CEILING_CHARS
const PLATFORM_BUDGET_CHARS = PLATFORM_CARD_CEILING_CHARS

/**
 * What a failure of the budget says to trade, in the order to try them. A raise comes last, in a
 * change of its own, because every agent in every application pays for the card's growth.
 */
const TRADES =
  'Trade before raising: shorten the purpose you added to its neighbours’ length; share one ' +
  'type among members instead of one each; leave a long union or a data type to ' +
  '`polymorph component`, which prints it; move text only some screens need to the skill ' +
  'that needs it. If what was added cannot be traded, raise `CARD_CEILING_CHARS` by ' +
  '`CARD_STEP_CHARS` in a change of its own, with the reason in the commit.'

describe('the system card fits a context window', () => {
  it(`is under ${BUDGET_CHARS} characters (~${Math.round(BUDGET_CHARS / CHARS_PER_TOKEN)} tokens)`, () => {
    // Reported in both units so a failure says how far over, not just that.
    expect(
      card.length,
      `system card is ${card.length} chars (~${estimateTokens(card)} tokens), ` +
        `${card.length - BUDGET_CHARS} over ${BUDGET_CHARS}. ${TRADES}`,
    ).toBeLessThanOrEqual(BUDGET_CHARS)
  })

  it('stays above a minimum size', () => {
    // The lower bound of the budget. A renderer that dropped a section would
    // pass the ceiling, so this floor catches it.
    expect(card.length).toBeGreaterThan(8_000)
  })
})

describe('it renders deterministically', () => {
  it('is the same card twice, from the same tree', () => {
    // A second registry of the tree, equal to the first and an object of its own. That two
    // builds of one tree give the same registry is a law of `registry.test.ts`.
    expect(firstDifference(card, renderSystemCard(loadRegistry(ROOT)))).toBeNull()
  }, 60_000)

  it('contains no absolute path or timestamp', () => {
    expect(card).not.toContain(ROOT)
    expect(card).not.toMatch(/\d{4}-\d{2}-\d{2}T/)
  })
})

describe('it is the whole vocabulary, compressed', () => {
  it('names every component, under its tier', () => {
    for (const component of registry.components) {
      expect(card, component.name).toContain(`**${component.name}**`)
    }
  })

  it('names every law, every rung, every axis and every icon role', () => {
    for (const law of registry.laws) expect(card).toContain(law.name)
    for (const rung of registry.exceptions.ladder) expect(card).toContain(rung.name)
    for (const axis of registry.theme.axes) expect(card).toContain(`**${axis.name}**`)
    for (const role of registry.icons.roles) expect(card).toContain(role.name)
  })

  it('says how another library’s component is hosted, in each framework’s own words', () => {
    const flat = (text: string) => text.replace(/\s+/g, ' ')
    expect(flat(card)).toContain('goes inside `<ThirdParty library="…" reason="…">`')
    expect(flat(card)).toContain('`useThemeValues()` (`@polymorph/react`)')
    const angular = flat(renderSystemCard(registry, { framework: 'angular' }))
    expect(angular).toContain('goes inside `<pm-third-party library="…" reason="…">`')
    expect(angular).toContain('`useThemeValues()` (`@polymorph/angular`)')
    // A page has no hooks; the engine's reader, which the elements foundation re-exports, reads
    // the same values.
    const elements = flat(renderSystemCard(registry, { framework: 'elements' }))
    expect(elements).toContain('goes inside `<poly-third-party library="…" reason="…">`')
    expect(elements).toContain('`readThemeValues()` (`@polymorph/elements`)')
    expect(elements).not.toContain('useThemeValues')
    // The boundary's rules are lint rules for web code, so a native card leaves it out.
    for (const platform of ['ios', 'android'] as const) {
      expect(renderSystemCard(registry, { platform })).not.toContain('useThemeValues')
    }
  })

  it('names the date and time values, from the foundation that exports them', () => {
    const flat = (text: string) => text.replace(/\s+/g, ' ')
    // The engine re-exports the three classes, and each foundation re-exports the engine whole,
    // so the package the card names is one the app already installs.
    const engine = readFileSync(resolve(ROOT, 'packages/engine/src/index.ts'), 'utf8')
    expect(engine).toMatch(
      /export \{ CalendarDate, CalendarDateTime, Time \} from '@internationalized\/date'/,
    )
    for (const framework of ['react', 'vue', 'svelte', 'solid', 'angular'] as const) {
      const foundation = readFileSync(resolve(ROOT, `packages/${framework}/src/index.ts`), 'utf8')
      expect(foundation, framework).toContain("export * from '@polymorph/engine'")
      expect(flat(renderSystemCard(registry, { framework })), framework).toContain(
        'A date or time prop takes `CalendarDate`, `CalendarDateTime` or `Time` from ' +
          `\`@polymorph/${framework}\`, never a \`Date\`.`,
      )
    }
    expect(flat(renderSystemCard(registry, { framework: 'elements' }))).toContain(
      'A date or a time is an ISO 8601 attribute',
    )
  })

  it('says a Vue member drops a listener it does not declare, as it drops `class`', () => {
    // The Vue renderer declares every member with `inheritAttrs: false`, so `@submit` on a
    // member with no `submit` event binds nothing, and vue-tsc does not report it.
    const vue = renderSystemCard(registry, { framework: 'vue' }).replace(/\s+/g, ' ')
    expect(vue).toContain('inherits no attribute or listener it does not declare')
    expect(vue).toContain('an undeclared `@submit` on a member does nothing')
  })

  it('states the destructive order in the words the rule and the specs use', () => {
    const flat = card.replace(/\s+/g, ' ')
    expect(flat).toContain(
      'within one group of Buttons placed together, a danger Button comes last. A destructive ' +
        'action in a group of its own, apart from the group that holds the main Button, may come first.',
    )
  })

  it('publishes the lawful cells, which are the ones a call site may write', () => {
    expect(card).toContain('solid(accent|danger)')
    expect(card).toContain('ghost(neutral|accent|danger)')
  })

  it('leaves out prop types and file paths, which `polymorph component` prints', () => {
    // Prop *types* and file paths would exceed the budget first, and the
    // registry has both for any reader that needs them.
    expect(card).not.toContain('packages/react-ui/src')
    expect(card).not.toContain('packages/recipes/src')
    expect(card).not.toContain('ReactElement')
    expect(card).not.toContain('| undefined')
  })

  it('says in its first lines where the types are, in each framework’s command', () => {
    const opening = (text: string) => text.split('\n## ')[0]?.replace(/\s+/g, ' ') ?? ''
    expect(opening(card)).toContain('`polymorph component <Name>` (MCP `get_component`)')
    for (const framework of ['vue', 'svelte', 'solid', 'angular', 'elements'] as const) {
      expect(opening(renderSystemCard(registry, { framework })), framework).toContain(
        `\`polymorph component <Name> --framework ${framework}\``,
      )
    }
  })

  it('states the conventions once instead of per component', () => {
    expect(card).toContain('aria-describedby')
    expect(card.split('aria-describedby')).toHaveLength(2)
  })

  /**
   * Five facts a contributor needs that a component list does not give.
   *
   * A member built without any one of them shows the gap. A mark cannot be
   * sized from step names, a stylesheet cannot be written without knowing which
   * literals are lawful, and nobody can add a member without knowing where the
   * contribution workflow starts.
   */
  it('prints the space magnitudes and control heights beside the step names', () => {
    const { space, controlHeight } = registry.theme.standardDensity
    // The magnitudes sit beside the step names, not in a separate table, because
    // a step and its magnitude are one fact.
    expect(card).toContain(`0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 → 0 2 4 8 12 16 24 32 48 64 96px`)
    expect(space['6']).toBe('24px')
    expect(card).toContain(
      `sm ${controlHeight['sm']} · md ${controlHeight['md']} · lg ${controlHeight['lg']}`,
    )
  })

  it('gives override examples that every shipped system admits', () => {
    // An example the schema refuses teaches an agent a refusal. Control heights stay in order,
    // so `{ "md": 48 }` alone is refused, and the card's example sets `lg` with it.
    const examples = [...card.matchAll(/`(\{ "[^`]*\})`/g)]
      .map((match) => JSON.parse(match[1] ?? '') as Record<string, unknown>)
      .flatMap((span) =>
        'md' in span
          ? [{ controlHeight: span }]
          : Object.keys(span).every((key) => key in systemOverridesSchema.shape)
            ? [span]
            : [],
      )
    expect(examples).toHaveLength(3)
    const dir = resolve(ROOT, 'design/systems')
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
      const system = JSON.parse(readFileSync(resolve(dir, file), 'utf8')) as object
      for (const overrides of examples) {
        const result = systemSchema.safeParse({ ...system, overrides })
        expect(result.error?.issues ?? [], `${file}: ${JSON.stringify(overrides)}`).toEqual([])
      }
    }
  })

  it('says which literals a stylesheet may write, since every other value is a token', () => {
    expect(card).toContain('structural rather than aesthetic')
    for (const literal of ['`0`', '`9999px`', '`auto`', '`none`', '`currentcolor`']) {
      expect(card, literal).toContain(literal)
    }
  })

  it('states both directions of the client directive rule, for member source, as the law checks both', () => {
    // The law reads the members' modules, and a vendored copy is one; an app's own modules are
    // not held to it.
    const flat = card.replace(/\s+/g, ' ')
    expect(flat).toContain(
      "In a member's source, a vendored copy included, `'use client'` runs both directions",
    )
    expect(flat).toContain('a purely static one must not')
    expect(flat).toContain('An app’s own modules follow React’s rule.')
  })

  it('says a `class` or `style` on an Angular member is refused, not that it does nothing', () => {
    // A static one lands on `<pm-x>`, where an inherited property reaches the
    // member's content and Angular ranks it above the host's `display: contents`.
    const angular = renderSystemCard(registry, { framework: 'angular' }).replace(/\s+/g, ' ')
    expect(angular).toContain('A `class` or `style` on a member is outside its contract')
    expect(angular).toContain('the red rules remove a static one and report a bound one')
    expect(angular).not.toContain('does nothing')
  })

  it('says a `class` or `style` on an element reaches its content, and that no red rule reads HTML', () => {
    // An element's host keeps the page's attributes, so an inherited property reaches the
    // member's content, and the red rules read no HTML page to report it.
    const elements = renderSystemCard(registry, { framework: 'elements' }).replace(/\s+/g, ' ')
    expect(elements).toContain('A `class` or `style` on it is outside its contract')
    expect(elements).toContain('the red rules do not read HTML')
    expect(elements).not.toContain('does nothing')
  })

  it('says what an app does when no member fits, with what an app has', () => {
    const flat = (text: string) => text.replace(/\s+/g, ' ')
    expect(flat(card)).toContain('A need no member meets climbs the exception ladder below.')
    expect(flat(card)).toContain('a new member, is polymorph’s to add, asked for in an issue')
    expect(flat(card)).toContain('`polymorph add <name>` vendors a member’s source into the app')
    // A page with no build vendors nothing: its files come from `polymorph init`.
    expect(flat(renderSystemCard(registry, { framework: 'elements' }))).not.toContain(
      'polymorph add',
    )
  })

  /**
   * The card is written into every application by `polymorph agents` and served by
   * `get_system_card`, so a command or a path only this repository has sends an agent after
   * something it cannot find. Every root script is such a command, and these files and
   * directories are such paths.
   */
  it('names no command or path that only this repository has, on any card', () => {
    const scripts = Object.keys(
      (
        JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
          scripts: Record<string, string>
        }
      ).scripts,
    )
    const repositoryOnly = [
      ...scripts.map((script) => `pnpm ${script}`),
      'CONTRIBUTING.md',
      'AGENTS.md',
      'docs/',
      'design/',
      'packages/',
      'platforms/',
      'registry/',
      'scripts/',
      'apps/',
      'polymorph-registry/',
      'the registry',
    ]
    expect(repositoryOnly).toContain('pnpm new:member')
    const cards = [
      ...(['react', 'vue', 'svelte', 'solid', 'angular', 'elements'] as const).map((framework) =>
        renderSystemCard(registry, { framework }),
      ),
      ...(['ios', 'android'] as const).map((platform) => renderSystemCard(registry, { platform })),
    ]
    for (const text of cards) {
      const flat = text.replace(/\s+/g, ' ')
      expect(repositoryOnly.filter((name) => flat.includes(name))).toEqual([])
    }
  })

  it('names the packages a consumer installs and the one the members come from', () => {
    // An agent writing imports needs the package names, and none of them can
    // be inferred from a component list.
    for (const name of [...INSTALLED_PACKAGES, '@polymorph/react-ui']) {
      expect(card, name).toContain(`\`${name}\``)
    }
  })
})

describe('it lists each member’s whole surface', () => {
  const line = (text: string, name: string) =>
    text.split('\n').find((row) => row.startsWith(`- **${name}**`)) ?? ''

  it('lists every compound part of every member, with the part’s own props', () => {
    for (const component of registry.components) {
      for (const part of component.parts) {
        expect(line(card, component.name), `${component.name}.${part.name}`).toContain(
          ` · ${component.name}.${part.name}`,
        )
      }
    }
    expect(line(card, 'AppShell')).toContain('AppShell.NavItem: ')
    expect(line(card, 'AppShell')).toContain('AppShell.NavGroup: label*')
    expect(line(card, 'Dashboard')).toContain('Dashboard.Panel: title')
    expect(line(card, 'Tabs')).toContain('Tabs.Content: value*')
    expect(line(card, 'Table')).toContain('Table.Row: interactive, onClick, selected')
    // A part's props are listed with the part, not again among the member's.
    expect(card).not.toContain('Row.selected')
  })

  it('gives a short union’s values beside its prop, and leaves a long one to `component`', () => {
    expect(line(card, 'Heading')).toContain(' · id, level=2|3|4, size=md|lg|xl')
    expect(line(card, 'Badge')).toContain('tone=info|warning|success|accent|danger|neutral')
    expect(line(card, 'Stack')).toContain('gap=0–10, justify=start|center|end|between')
    expect(line(card, 'Grid')).toContain('columns=1|2|3|4|6|12')
    expect(line(card, 'Table')).toContain(
      'Table.Header: end, numeric, onSort, sortable, sortDirection=asc|desc',
    )
    // An icon prop takes a role, which the card lists once under Icon roles.
    expect(line(card, 'Badge')).toContain(' · count, dot, icon, max, ')
    // A long union of an HTML attribute's keywords is a lookup.
    expect(line(card, 'Image')).toMatch(/ referrerPolicy, /)
    // A member's lawful cells name the variants and tones it takes, so the props do not repeat them.
    expect(line(card, 'Button')).toMatch(/ tone, trailingIcon, type=button\|submit, variant · /)
    expect(line(card, 'Button')).toContain('lawful cells: solid(accent|danger)')
  })

  it('writes a value list only for a short union of literals', () => {
    const roles = new Set(registry.icons.roles.map((role) => role.name))
    expect(valueList('"sm" | "md" | "lg"', roles)).toBe('sm|md|lg')
    expect(valueList('"auto" | "popover" | undefined', roles)).toBe('auto|popover')
    expect(valueList('2 | 3 | 4', roles)).toBe('2|3|4')
    expect(valueList('0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10', roles)).toBe('0–10')
    expect(valueList('1 | 2 | 3 | 4 | 6 | 12', roles)).toBe('1|2|3|4|6|12')
    expect(valueList('false | true', roles)).toBeNull()
    expect(valueList('string | undefined', roles)).toBeNull()
    expect(valueList('"start" | undefined', roles)).toBeNull()
    expect(valueList('"a" | (() => void)', roles)).toBeNull()
    expect(valueList([...roles].map((role) => `"${role}"`).join(' | '), roles)).toBeNull()
    const keywords = ['no-referrer', 'origin', 'same-origin', 'strict-origin', 'unsafe-url']
    expect(valueList(keywords.map((word) => `"${word}-long"`).join(' | '), roles)).toBeNull()
  })

  it('publishes Toast as React ships it: toast() with its options, the host, the notice and the target', () => {
    const toast = line(card, 'Toast')
    expect(toast).toContain(' · toast(): action, content, description, dismissible, durationMs')
    expect(toast).toContain('onDismiss, retained, title*, tone')
    expect(toast).toContain(' · toast.{success, danger, warning, info, promise, dismiss}')
    expect(toast).toContain(' · ToastHost: messages*')
    expect(toast).toMatch(/ · ToastNotice: [^·]*eventKey, onDismiss, title\*, tone/)
    expect(toast).toContain(' · ToastViewportTarget')
    // A companion whose props are the member's own is named and not listed again.
    expect(line(card, 'FormField')).toMatch(/ · ToastFormField$/)
  })

  it('lists the parts another framework’s shell declares, and none of React’s exports', () => {
    // An element's parts are elements of their own (`<poly-toast-viewport>`), read from their
    // definition modules.
    for (const framework of ['vue', 'svelte', 'solid', 'angular', 'elements'] as const) {
      const toast = line(renderSystemCard(registry, { framework }), 'Toast')
      expect(toast, framework).toContain(' · Toast.Viewport')
      expect(toast, framework).toContain(' · action, content, description')
      expect(toast, framework).not.toContain('ToastHost')
      expect(toast, framework).not.toContain('toast()')
    }
  })

  it('lists a native member’s props and the parts its contract carries, and none of React’s exports', () => {
    // SwiftUI's and Compose's Toast is a member whose props are the options. A
    // native card that named `toast()` or `ToastHost` would send an agent after
    // functions the platform does not have.
    for (const platform of ['ios', 'android'] as const) {
      const rendered = renderSystemCard(registry, { platform })
      const toast = line(rendered, 'Toast')
      expect(toast, platform).toContain(' · action, content, description')
      expect(toast, platform).not.toContain('toast()')
      expect(toast, platform).not.toContain('ToastHost')
      expect(toast, platform).not.toContain('ToastNotice')
      expect(line(rendered, 'FormField'), platform).not.toContain('ToastFormField')
      expect(line(rendered, 'Table'), platform).toContain(
        'Table.Row: interactive, onClick, selected',
      )
      // Head, Body and Foot hold rows and nothing else, and their contracts carry that, so a
      // native screen can name them, as it names Dashboard's Panel.
      expect(line(rendered, 'Table'), platform).toMatch(/ · Table\.Head( ·|$)/)
      expect(line(rendered, 'Dashboard'), platform).toContain(' · Dashboard.Panel: title')
      expect(line(rendered, 'AppShell'), platform).toContain('AppShell.NavItem: current, end, href')
      expect(line(rendered, 'AppShell'), platform).not.toContain('AppShell.NavGroup')
    }
  })
})

describe('it says what exists on each platform', () => {
  const members = [...registry.components, ...registry.exceptions.primitives]

  it('counts native, adapted and absent per platform, and names each absent member’s substitute', () => {
    expect(card).toContain('## Platforms')
    for (const platform of registry.platforms) {
      const count = (status: string) =>
        members.filter((member) => member.platforms[platform].status === status).length
      expect(card).toContain(
        `- **${platform}** — ${count('native')} native · ${count('adapted')} adapted · ${count('absent')} absent`,
      )
    }
    const line = card.split('\n').find((text) => text.startsWith('- **ios**')) ?? ''
    expect(line).toContain('Tooltip → Text')
    expect(line).toContain('Command → SearchInput')
  })

  it('names every framework and native renderer, and how an agent picks one', () => {
    // An agent told only of React writes React into a Vue app, and one not told
    // which toolkit a platform renders with cannot read its screen's imports.
    // The paragraph is wrapped, so it is read with its line breaks as spaces.
    const prose = (text: string) => text.replace(/\s+/g, ' ')
    expect(prose(card)).toContain(`${registry.frameworks.join(', ')} (this card is react's)`)
    expect(prose(renderSystemCard(registry, { framework: 'vue' }))).toContain(
      "(this card is vue's)",
    )
    expect(prose(renderSystemCard(registry, { framework: 'elements' }))).toContain(
      "(this card is elements')",
    )
    expect(prose(card)).toContain('`polymorph init --framework`')
    expect(prose(card)).toContain('ios renders SwiftUI (`PolymorphUI`)')
    expect(prose(card)).toContain('android renders Compose (`dev.polymorph.ui`)')
  })

  it('is the web card by default', () => {
    expect(firstDifference(card, renderSystemCard(registry, { platform: 'web' }))).toBeNull()
    expect(card).not.toContain('(adapted:')
  })

  for (const platform of ['ios', 'android'] as const) {
    it(`renders the vocabulary for ${platform}: absent members left out, adapted ones say how`, () => {
      const rendered = renderSystemCard(registry, { platform })
      expect(rendered).toContain(`Rendered for **${platform}**`)
      for (const component of registry.components) {
        const entry = component.platforms[platform]
        const row = `- **${component.name}**`
        if (entry.status === 'absent') expect(rendered, component.name).not.toContain(`${row} `)
        else if (entry.status === 'adapted') {
          expect(rendered, component.name).toContain(`${row} (adapted: ${entry.as ?? ''})`)
        } else expect(rendered, component.name).toContain(row)
      }
    })

    it(`fits the platform budget for ${platform}`, () => {
      const rendered = renderSystemCard(registry, { platform })
      expect(
        rendered.length,
        `${platform} card is ${rendered.length} chars (~${estimateTokens(rendered)} tokens)`,
      ).toBeLessThanOrEqual(PLATFORM_BUDGET_CHARS)
    })
  }
})

describe('the colour families are factored where they are a product', () => {
  it('writes the status grid once instead of forty times', () => {
    expect(card).toContain('{danger, warning, success, info}.{solid,')
    expect(card).not.toContain('warning.solidHover')
  })

  it('leaves a family that is not a product in the long form', () => {
    // Two roles from two different families. Factoring them would need a term
    // that neither family has.
    expect(factored(['accent.gradient', 'bg.wash'])).toBe('accent.gradient, bg.wash')
    expect(factored(['xs', 'sm'])).toBe('xs, sm')
    expect(factored(['a.one', 'a.two', 'b.one'])).toBe('a.one, a.two, b.one')
    expect(factored(['a.one', 'a.two', 'b.one', 'b.two'])).toBe('{a, b}.{one, two}')
  })
})

/**
 * The agent segment, shown on copies of the registry: one in which no member
 * carries a fence, and one in which three do. The copies are made from the
 * tree's registry with every fence cleared first, so these hold whichever
 * specs carry a fence. The card lists no segment: it says once where a
 * member's contract is read, and the agent-bridge skill lists every member's
 * segment (`agentSegment`).
 */
describe('it says where an agent’s contract with each member is read', () => {
  const contract = (...lines: string[]) =>
    readAgent(['## Agent', '```agent', ...lines, '```'].join('\n'), 'sample.md').agent
  const hidden = JSON.parse(JSON.stringify(registry)) as Registry
  for (const component of hidden.components) component.agent = null
  const baseline = renderSystemCard(hidden)
  const sample = JSON.parse(JSON.stringify(hidden)) as Registry
  const member = (name: string) => {
    const found = sample.components.find((component) => component.name === name)
    if (found === undefined) throw new Error(`no ${name} in the registry`)
    return found
  }
  member('Checkbox').agent = contract(
    'state checked tristate as box aria-checked',
    'state disabled boolean',
    'action check sets checked calls onCheckedChange',
    'action uncheck sets checked calls onCheckedChange',
  )
  member('PasswordInput').agent = contract('state value text secret', 'state disabled boolean')
  member('Button').agent = contract('action press calls onClick', 'destructive when tone=danger')
  const POINTER = 'What an agent on a running page may run and read on a member'
  const flat = (text: string) => text.replace(/\s+/g, ' ')

  it('lists no segment and no pointer when no member has a fence', () => {
    expect(baseline).not.toContain(' · agent: ')
    expect(flat(baseline)).not.toContain(POINTER)
  })

  it('lists no segment on the card the tree renders, and points to the contracts once', () => {
    expect(card).not.toContain(' · agent: ')
    const visible = registry.components.some((component) => component.agent !== null)
    expect(flat(card).split(POINTER)).toHaveLength(visible ? 2 : 1)
    expect(flat(card)).toContain('the `agent` field of `polymorph component <Name> --json`')
  })

  it('costs the card the pointer and nothing per member', () => {
    const text = renderSystemCard(sample)
    expect(text.length - baseline.length).toBeLessThan(220)
    expect(text).not.toContain(' · agent: ')
  })

  it('writes a segment as the actions, then after `|` the states, marking a secret one', () => {
    expect(agentSegment(member('Checkbox'), 'web')).toBe(
      'agent: check, uncheck | checked, disabled',
    )
    expect(agentSegment(member('PasswordInput'), 'web')).toBe('agent: | value (secret), disabled')
    expect(agentSegment(member('Button'), 'web')).toBe('agent: press')
    expect(agentSegment(member('Select'), 'web')).toBeNull()
  })

  it('points on every web framework’s card and on no native card', () => {
    for (const framework of ['vue', 'svelte', 'solid', 'angular', 'elements'] as const) {
      expect(flat(renderSystemCard(sample, { framework })), framework).toContain(POINTER)
    }
    for (const platform of ['ios', 'android'] as const) {
      expect(flat(renderSystemCard(sample, { platform })), platform).not.toContain(POINTER)
      expect(agentSegment(member('Checkbox'), platform)).toBeNull()
    }
  })
})
