import type { Registry } from '@polymorph/registry'
import type { Shape } from '@polymorph/registry/shape'
import ts from 'typescript'

import { emitScreen } from './emit'
import { mapInput, modulesOf, NativeContractError, Unmapped, type NativeType } from './emit-native'
import { KOTLIN_RULES, kotlinType, readKotlinContract } from './emit-kotlin'
import { readSwiftContract, SWIFT_RULES, swiftType } from './emit-swift'
import { checkSpec, validateSpec } from './lawful'
import {
  LASTING_ID,
  SCREEN_SHAPE,
  SCREEN_STATE_INPUT,
  SPEC_ID,
  type ScreenSpec,
  type SpecElement,
} from './schema'
import type { NativePackage } from './validate'

/**
 * The screen spec's reference, `docs/screen-spec.md`, computed from the
 * format so it cannot go stale.
 *
 * - **The fields** of the document and of each value are read from
 *   `SCREEN_SHAPE`, with the descriptions the published JSON Schema carries.
 * - **The input types** are each mapped by the native type table
 *   (`mapInput`) against the member packages' contracts, so a row says what
 *   the emitters write today.
 * - **The refusals** are probe documents. The check (`validateSpec`, or
 *   `checkSpec` for a rule the emitted screen breaks) or the emitter runs on
 *   each, and its row holds the words it gives back.
 *
 * What is kept here by hand is the prose, which probes to run and which types
 * to map. `pnpm spec:reference` writes the file, and
 * `packages/spec/reference.test.ts` fails when it differs.
 */

export interface ReferenceSources {
  registry: Registry
  ios: NativePackage
  android: NativePackage
}

/** Where the reference is written, from the repository's root. */
export const REFERENCE_PATH = 'docs/screen-spec.md'

/* -------------------------------------------------------------------------- */
/* The fields                                                                 */
/* -------------------------------------------------------------------------- */

type ObjectShape = Extract<Shape, { kind: 'object' }>

const DEFS: Readonly<Record<string, Shape>> = SCREEN_SHAPE.kind === 'defs' ? SCREEN_SHAPE.defs : {}

/** What a field holds, in the words of the reference's own sections. */
function holds(shape: Shape): string {
  switch (shape.kind) {
    case 'ref':
      return HELD[shape.name] ?? shape.name
    case 'string':
      return shape.enum === undefined
        ? 'text'
        : shape.enum.map((value) => `\`"${value}"\``).join(', ')
    case 'number':
      return shape.integer === true ? 'an integer' : 'a number'
    case 'boolean':
      return 'a boolean'
    case 'array':
      return `a list of ${holds(shape.of).replace(/^an? /, '')}s`
    case 'record':
      return `names, each with ${holds(shape.of)}`
    case 'nullable':
      return `${holds(shape.of)}, or \`null\``
    default:
      return 'an object'
  }
}

/** Each definition, as a field names what it holds. */
const HELD: Readonly<Record<string, string>> = {
  Value: 'a value',
  Element: 'an element',
  Exception: 'an exception',
  Pairing: 'a pairing',
  State: 'a state',
  Data: 'a JSON value',
}

const cell = (text: string) => text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim()

/** An object shape's fields: the name, whether it may be left out, what it holds and what it is. */
function fieldsTable(shape: ObjectShape): string[] {
  const optional = new Set(shape.optional ?? [])
  return [
    '| Field | Required | Holds | What it is |',
    '| --- | --- | --- | --- |',
    ...Object.entries(shape.fields).map(([name, field]) => {
      const description = 'description' in field ? (field.description ?? '') : ''
      const pattern =
        field.kind === 'string' && field.pattern !== undefined ? `, \`${field.pattern}\`` : ''
      return `| \`${name}\` | ${optional.has(name) ? 'no' : 'yes'} | ${holds(field)}${cell(pattern)} | ${cell(description)} |`
    }),
  ]
}

/** A definition's shape, which every value form is: an object with a key that names its form. */
function definition(name: string): ObjectShape {
  const shape = DEFS[name]
  if (shape?.kind !== 'object') throw new Error(`the schema has no object named ${name}`)
  return shape
}

/* -------------------------------------------------------------------------- */
/* The input types                                                            */
/* -------------------------------------------------------------------------- */

/** The types the table maps, each with the `types` entry that names what it mentions. */
const TYPES: readonly { type: string; types?: Record<string, string[]> }[] = [
  { type: 'string' },
  { type: 'number' },
  { type: 'boolean' },
  { type: 'string | null' },
  { type: "'low' | 'high'" },
  { type: 'Ticket[]', types: { './tickets': ['Ticket'] } },
  { type: 'readonly string[]' },
  { type: 'Set<string>' },
  { type: 'Record<string, number>' },
  { type: 'readonly Readonly<Record<string, string | number | null>>[]' },
  { type: 'unknown' },
  { type: 'File' },
  { type: 'DataTableSort', types: { '@polymorph/react-ui': ['DataTableSort'] } },
  {
    type: '(SelectOption | SelectOptionGroup)[]',
    types: { '@polymorph/react-ui': ['SelectOption', 'SelectOptionGroup'] },
  },
  { type: 'CalendarDate', types: { '@internationalized/date': ['CalendarDate'] } },
  { type: 'ReactNode', types: { react: ['ReactNode'] } },
  { type: '() => void' },
  { type: '(id: string) => void' },
  { type: '(value: string | null) => void' },
  { type: '(event: MouseEvent) => void', types: { react: ['MouseEvent'] } },
  { type: '(row: Ticket) => string', types: { './tickets': ['Ticket'] } },
  { type: '(() => void) | null' },
  { type: '() => Promise<void>' },
]

/** Where an input lands on a native screen, as the contract's partition names it. */
const ROLE = { data: 'model data', action: 'an action', view: 'a view the app passes' } as const

/* -------------------------------------------------------------------------- */
/* The refusals                                                               */
/* -------------------------------------------------------------------------- */

/** A probe screen: a web settings page by default, changed in one way per refusal. */
const probe = (change: Partial<ScreenSpec> & { root?: SpecElement } = {}): ScreenSpec => ({
  spec: SPEC_ID,
  name: 'ProbeView',
  purpose: 'A probe.',
  inputs: [
    { name: 'onSave', type: '() => void' },
    { name: 'rows', type: 'Row[]' },
    { name: 'isOpen', type: 'boolean' },
    { name: 'title', type: 'string' },
  ],
  types: { './rows': ['Row'] },
  root: { component: 'SettingsPage', props: { title: 'Probe' }, children: [] },
  ...change,
})

/** The probe's root holding one child. */
const holding = (child: unknown, change: Partial<ScreenSpec> = {}): ScreenSpec =>
  probe({ root: { component: 'Stack', children: [child as SpecElement] }, ...change })

const button = (props: Record<string, unknown> = {}) => ({
  component: 'Button',
  props: { label: 'Save', onClick: { $: 'onSave' }, ...props },
})

/** Each refusal of the red rules over the emitted screen: a spec the check alone passes. */
const EMITTED_REFUSALS: readonly { what: string; document: ScreenSpec }[] = [
  {
    what: 'a PageHeader and a Hero on one page',
    document: probe({
      root: {
        component: 'Stack',
        children: [
          { component: 'PageHeader', props: { title: 'Probe' } },
          { component: 'Hero', props: { title: 'Probe' } },
        ],
      },
    }),
  },
]

/** Each refusal: what it is about, and the document that draws it out. */
const REFUSALS: readonly { group: string; what: string; document: unknown }[] = [
  {
    group: 'The document',
    what: 'a field the format does not have',
    document: { ...probe(), notes: 'A finding.' },
  },
  {
    group: 'The document',
    what: 'an input named with a reserved word',
    document: probe({ inputs: [{ name: 'class', type: 'string' }] }),
  },
  {
    group: 'The document',
    what: 'an input declared twice',
    document: probe({
      inputs: [
        { name: 'title', type: 'string' },
        { name: 'title', type: 'string' },
      ],
    }),
  },
  {
    group: 'The document',
    what: 'an input type that is not one TypeScript type',
    document: probe({ inputs: [{ name: 'title', type: 'string; let x = 1' }] }),
  },
  {
    group: 'The document',
    what: 'a screen named as something the file imports',
    document: probe({ name: 'Stack', root: { component: 'Stack', children: [] } }),
  },
  {
    group: 'Members and props',
    what: 'a member the vocabulary does not have',
    document: holding({ component: 'Modal' }),
  },
  {
    group: 'Members and props',
    what: 'a prop the member does not have',
    document: holding(button({ className: 'wide' })),
  },
  {
    group: 'Members and props',
    what: 'a prop named as another system names it',
    document: holding({ component: 'Stack', props: { padding: 4 } }),
  },
  {
    group: 'Members and props',
    what: 'a prop written beside `props`',
    document: holding({ ...button(), icon: 'add' }),
  },
  {
    group: 'Members and props',
    what: 'a value the prop’s type does not hold',
    document: holding(button({ size: 'xl' })),
  },
  {
    group: 'Members and props',
    what: 'a required prop left out',
    document: holding({ component: 'Button', props: { onClick: { $: 'onSave' } } }),
  },
  {
    group: 'Members and props',
    what: 'a variant and tone the grid does not have',
    document: holding(button({ variant: 'solid', tone: 'neutral' })),
  },
  {
    group: 'Members and props',
    what: 'an icon the role set does not have',
    document: holding(button({ icon: 'trash' })),
  },
  {
    group: 'Members and props',
    what: 'a Card inside a Card',
    document: holding({
      component: 'Card',
      props: { title: 'Outer' },
      children: [{ component: 'Card', props: { title: 'Inner' } }],
    }),
  },
  {
    group: 'Members and props',
    what: 'children on a member that takes none',
    document: holding({ component: 'Separator', children: ['x'] }),
  },
  {
    group: 'Members and props',
    what: 'a structured object where things are drawn',
    document: holding({ component: 'Stack', children: [{ $object: { title: 'x' } }] }),
  },
  {
    group: 'Members and props',
    what: 'a structured object in a prop that takes something drawn',
    document: holding({
      component: 'Card',
      props: { media: { $object: { title: 'No messages yet' } } },
      children: [],
    }),
  },
  {
    group: 'Bindings',
    what: 'a binding to an input the screen does not declare',
    document: holding({ component: 'Text', children: [{ $: 'subtitle' }] }),
  },
  {
    group: 'Bindings',
    what: 'a binding to an input whose type the prop does not take',
    document: holding({ component: 'Text', props: { tone: { $: 'isOpen' } }, children: ['x'] }),
  },
  {
    group: 'Bindings',
    what: 'a binding that is an expression',
    document: holding({ component: 'Text', children: [{ $: 'rows.length > 0' }] }),
  },
  {
    group: 'Bindings',
    what: 'a binding with an index',
    document: holding({ component: 'Text', children: [{ $: 'rows[0].name' }] }),
  },
  {
    group: 'Lists and cases',
    what: '`$each` over an input that is no list',
    document: holding({
      $each: 'title',
      as: 'line',
      element: { component: 'Text', children: ['x'] },
    }),
  },
  {
    group: 'Lists and cases',
    what: 'an item named as an input',
    document: holding({
      $each: 'rows',
      as: 'title',
      element: { component: 'Text', children: ['x'] },
    }),
  },
  {
    group: 'Lists and cases',
    what: '`$each` or `$when` where nothing is drawn',
    document: holding({
      component: 'Badge',
      props: { tone: { $when: 'isOpen', cases: { true: 'danger' } } },
      children: ['Due'],
    }),
  },
  {
    group: 'Lists and cases',
    what: 'a case a boolean never takes',
    document: holding({ $when: 'isOpen', cases: { yes: { component: 'Text', children: ['x'] } } }),
  },
  {
    group: 'Lists and cases',
    what: '`$when` by a type that is not closed',
    document: holding({ $when: 'title', cases: { a: { component: 'Text', children: ['x'] } } }),
  },
  {
    group: 'Lists and cases',
    what: '`with` outside a list',
    document: holding(button({ onClick: { $: 'onSave', with: ['row'] } })),
  },
  {
    group: 'Usage',
    what: 'a second main Button in a section',
    document: holding({
      component: 'Card',
      props: { title: 'Plan' },
      children: [button(), button()],
    }),
  },
  {
    group: 'Usage',
    what: 'a main Button a list repeats in a section',
    document: holding({
      component: 'Card',
      props: { title: 'Plan' },
      children: [{ $each: 'rows', as: 'row', element: button() }],
    }),
  },
  {
    group: 'Usage',
    what: 'a danger Button before another in its group',
    document: holding({
      component: 'Inline',
      children: [
        button({ variant: 'ghost', tone: 'danger', label: 'Delete' }),
        button({ variant: 'outline', tone: 'neutral', label: 'Cancel' }),
      ],
    }),
  },
  {
    group: 'Exceptions',
    what: 'a scope that is not declared',
    document: holding({ component: 'DensityScope', props: { value: 'compact' }, children: [] }),
  },
  {
    group: 'Exceptions',
    what: 'an exception at the wrong rung',
    document: holding({
      component: 'DensityScope',
      props: { value: 'compact' },
      exception: { rung: 4, because: 'A queue is scanned rather than read.' },
      children: [],
    }),
  },
  {
    group: 'What a design project adds',
    what: 'an element shown in a state the screen does not declare',
    document: holding(
      { component: 'Text', states: ['st_missing1'], children: ['Saved'] },
      { states: [{ id: 'st_saved001', name: 'Saved', data: {} }] },
    ),
  },
  {
    group: 'What a design project adds',
    what: 'states on `root`',
    document: probe({
      states: [{ id: 'st_saved001', name: 'Saved', data: {} }],
      root: { component: 'Stack', states: ['st_saved001'], children: [] },
    }),
  },
  {
    group: 'What a design project adds',
    what: 'state data for an input the screen does not declare',
    document: probe({ states: [{ id: 'st_saved001', name: 'Saved', data: { count: 3 } }] }),
  },
  {
    group: 'What a design project adds',
    what: 'state data that does not fit its input’s type',
    document: probe({
      inputs: [{ name: 'count', type: 'number' }],
      states: [{ id: 'st_saved001', name: 'Saved', data: { count: 'three' } }],
    }),
  },
  {
    group: 'What a design project adds',
    what: 'two states with one name in the emitted screen',
    document: probe({
      states: [
        { id: 'st_saved001', name: 'Saved', data: {} },
        { id: 'st_saved002', name: 'saved', data: {} },
      ],
    }),
  },
  {
    group: 'What a design project adds',
    what: 'one lasting id on two elements',
    document: probe({
      root: {
        id: 'n_page0001',
        component: 'Stack',
        children: [{ id: 'n_page0001', component: 'Text', children: ['Saved'] }],
      },
    }),
  },
  {
    group: 'What a design project adds',
    what: 'a block placed where data is',
    document: holding({ component: 'Heading', props: { level: { $block: 'blk_banner01' } } }),
  },
  {
    group: 'What a design project adds',
    what: 'an asset where something is drawn',
    document: holding({ component: 'Text', children: [{ $asset: 'ast_logo0001' }] }),
  },
  {
    group: 'Native screens',
    what: 'a root that is no page archetype',
    document: probe({ platform: 'ios', root: { component: 'Stack', children: [] } }),
  },
  {
    group: 'Native screens',
    what: 'an input named `loadStatus`',
    document: probe({ platform: 'ios', inputs: [{ name: 'loadStatus', type: 'string' }] }),
  },
  {
    group: 'Native screens',
    what: 'an object type literal',
    document: probe({ platform: 'ios', inputs: [{ name: 'count', type: '{ shown: number }' }] }),
  },
  {
    group: 'Native screens',
    what: 'an event bound to data',
    document: probe({
      platform: 'ios',
      root: {
        component: 'SettingsPage',
        props: { title: 'Probe' },
        children: [button({ onClick: { $: 'title' } })],
      },
    }),
  },
  {
    group: 'Native screens',
    what: 'a variant or a tone that names no one cell',
    document: probe({
      platform: 'ios',
      root: {
        component: 'SettingsPage',
        props: { title: 'Probe' },
        children: [button({ variant: 'ghost' })],
      },
    }),
  },
]

/** Refusals only the emitter gives, after the check: each a spec the check passes and the contract cannot hold. */
const EMITTER_REFUSALS: readonly { what: string; document: ScreenSpec }[] = [
  {
    what: 'an input of another type than the prop it is bound to',
    document: probe({
      platform: 'ios',
      inputs: [{ name: 'count', type: 'number' }],
      root: {
        component: 'SettingsPage',
        props: { title: 'Probe' },
        children: [{ component: 'Badge', children: [{ $: 'count' }] }],
      },
    }),
  },
]

/* -------------------------------------------------------------------------- */
/* The page                                                                   */
/* -------------------------------------------------------------------------- */

const PURPOSE = `A screen spec is a screen's composition as data: which members it draws, what each prop
holds, which inputs it binds, and which exceptions it declares. The check reads it against the
vocabulary before any code is written, and the emitter writes it as the presentational half of a
screen: a React or Solid component, a Vue or Svelte single-file component, an Angular standalone
component, a SwiftUI view or a Compose screen. The same document can be drawn at run time
([run-time-screens.md](run-time-screens.md)), without its lists and cases.

Written by hand, beside the emitted file:

- the container or the store that renders it: the data, its loading, the state a screen moves
  through, every asynchronous call, navigation, and what each action does;
- anything the format has no form for: an operator or a comparison (a store computes the
  \`boolean\` or the list), an index into a list, a handler's body, a style;
- a \`Bespoke\` zone's drawing, and a view the app passes to a native screen;
- the theme's install at the app's root.

[tooling.md](tooling.md#the-screen-spec) says how a spec is emitted and checked, and
\`design/native/screen-contract.md\` what a native screen is held to.`

const ADDITIONS = `A design project writes five things into a screen that no emitter and no renderer reads:
a lasting id on the screen, each state and each element (\`id\`, \`${LASTING_ID.source}\`), the
pairing the screen wears (\`theme\`), the states it is designed in (\`states\`, and an element's
\`states\`), and references to its own blocks and assets (\`$block\`, \`$asset\`). Every one is
optional, and a spec with none of them is the spec it was.

The check holds an element's \`states\` to the states the screen declares, a state's \`data\` to
its declared data inputs, a placed block to a place where an element is drawn and an asset to a
prop that takes text. Whether a block, an asset or a pairing exists is the design project's to
check, as the spec does not hold them.

Before a spec is emitted or drawn it is lowered (\`@polymorph/spec/lower\`): each placed block is
the block's tree, each asset the text the project gives it, and the ids are dropped. An element
shown in some states is drawn inside a \`$when\` on a \`${SCREEN_STATE_INPUT}\` input, whose type
is the union of the states' names in lower kebab case. The emitted file names the pairing in its
doc comment, and a web framework's file exports each state's data as \`<Name>States\`, typed by
the screen's props. A SwiftUI or Compose screen has no place for sample data, so it has no states
constant. At run time the walk draws one state, the first the screen declares unless the host
names another, and a node carries its element's id.`

export async function renderReference(sources: ReferenceSources): Promise<string> {
  const lines: string[] = [
    '# Screen spec reference',
    '',
    `<!-- Written by \`pnpm spec:reference\` from \`packages/spec/src/reference.ts\`. Do not edit. -->`,
    '',
    PURPOSE,
    '',
    `## The document: \`${SPEC_ID}\``,
    '',
  ]
  const root = SCREEN_SHAPE.kind === 'defs' ? SCREEN_SHAPE.of : SCREEN_SHAPE
  if (root.kind === 'object') lines.push(...fieldsTable(root), '')

  lines.push(
    '## Values',
    '',
    'A value is a string, a number, a boolean, `null`, a list of values, or one of the objects ' +
      'below, each named by the key it cannot be without.',
    '',
  )
  const section = (name: string, title: string) => {
    const shape = definition(name)
    const description = cell(shape.description ?? '')
    lines.push(
      `### ${title}`,
      '',
      ...(description === '' ? [] : [description, '']),
      ...fieldsTable(shape),
      '',
    )
  }
  for (const [name, title] of [
    ['Element', 'An element'],
    ['Binding', 'A binding'],
    ['ObjectValue', 'A structured object'],
    ['Each', 'A list: `$each`'],
    ['When', 'A case: `$when`'],
    ['Exception', 'An exception'],
  ] as const) {
    section(name, title)
  }
  lines.push('## What a design project adds', '', ADDITIONS, '')
  for (const [name, title] of [
    ['Pairing', 'A pairing: `theme`'],
    ['State', 'A state'],
    ['Block', 'A placed block: `$block`'],
    ['Asset', 'An asset: `$asset`'],
  ] as const) {
    section(name, title)
  }
  lines.push(
    '## Input types',
    '',
    "An input's `type` is one TypeScript type, which a web screen declares as it is written. On " +
      "a native screen it is mapped by the native screen contract's table, and lands in the " +
      "model, the actions, or the view's own parameters. Each row is the table run on its type.",
    '',
    '| TypeScript | On a native screen | Swift | Kotlin |',
    '| --- | --- | --- | --- |',
  )
  const swiftContract = readSwiftContract(sources.ios.contract)
  const kotlinContract = readKotlinContract(sources.android.contract)
  for (const { type, types } of TYPES) {
    const spec = { types: types ?? {} }
    const input = { name: 'priority', type }
    const context = (contract: typeof swiftContract, rules: typeof SWIFT_RULES) => ({
      ts,
      modules: modulesOf(spec),
      contract,
      rules,
      taken: new Set<string>(),
    })
    // A type one platform's member package has no name for is refused there, at the input.
    const spelled = (
      contract: typeof swiftContract,
      rules: typeof SWIFT_RULES,
      print: (type: NativeType) => string,
    ) => {
      try {
        const mapped = mapInput(input, context(contract, rules))
        return { role: ROLE[mapped.role], text: `\`${cell(print(mapped.type))}\`` }
      } catch (error) {
        if (error instanceof Unmapped)
          return { role: null, text: 'refused: the member package names no such type' }
        throw error
      }
    }
    const swift = spelled(swiftContract, SWIFT_RULES, swiftType)
    const kotlin = spelled(kotlinContract, KOTLIN_RULES, (mapped) => kotlinType(mapped))
    lines.push(
      `| \`${cell(type)}\` | ${swift.role ?? kotlin.role ?? 'refused'} | ${swift.text} | ${kotlin.text} |`,
    )
  }
  lines.push(
    '',
    'A union of string literals is an enum the record that holds the input declares, named after ' +
      'the input (`Priority` here). A type the table does not map is a refusal at the input, below.',
    '',
    '## Refusals',
    '',
    'Every fault the check gives is a path and a sentence that says what is wrong and what to ' +
      'write instead. Each row is a document written to draw one fault out, and the words the ' +
      'check gives back for it.',
    '',
  )
  let group = ''
  for (const refusal of REFUSALS) {
    if (refusal.group !== group) {
      if (group !== '') lines.push('')
      group = refusal.group
      lines.push(`### ${group}`, '', '| Written | Path | The check says |', '| --- | --- | --- |')
    }
    const platform = (refusal.document as { platform?: string }).platform
    const native =
      platform === 'ios' ? sources.ios : platform === 'android' ? sources.android : undefined
    const [first] = validateSpec(
      sources.registry,
      refusal.document,
      native ? { native } : {},
    ).faults
    if (first === undefined) throw new Error(`the reference's probe for ${refusal.what} is lawful`)
    lines.push(`| ${cell(refusal.what)} | \`${cell(first.path)}\` | ${cell(first.message)} |`)
  }
  lines.push(
    '',
    '### The emitted screen',
    '',
    'A spec the check passes is emitted, and the red rules read the screen it emits, as they read ' +
      'code: a rule about the file as a whole, such as one opener on a page, has no field of the ' +
      'format to read. `validate` on a spec and `render_screen` run them, and say each at the ' +
      'element of the spec it is about.',
    '',
    '| Written | Path | The check says |',
    '| --- | --- | --- |',
  )
  for (const refusal of EMITTED_REFUSALS) {
    const [first] = (await checkSpec(sources.registry, refusal.document)).faults
    if (first === undefined) throw new Error(`the reference's probe for ${refusal.what} emits`)
    lines.push(`| ${cell(refusal.what)} | \`${cell(first.path)}\` | ${cell(first.message)} |`)
  }
  lines.push(
    '',
    '### The emitter',
    '',
    "A native screen the check passes can still ask for what the member package's contract cannot " +
      'hold. The emitter refuses it and writes nothing.',
    '',
    '| Written | The emitter says |',
    '| --- | --- |',
  )
  for (const refusal of EMITTER_REFUSALS) {
    const native = refusal.document.platform === 'android' ? sources.android : sources.ios
    const said = await emitScreen(refusal.document, { native }).then(
      () => null,
      (error: unknown) => (error instanceof NativeContractError ? error.message : String(error)),
    )
    if (said === null) throw new Error(`the reference's probe for ${refusal.what} emits`)
    lines.push(`| ${cell(refusal.what)} | ${cell(said)} |`)
  }
  return `${lines.join('\n').trimEnd()}\n`
}
