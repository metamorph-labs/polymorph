// The pure subpaths, so the browser can check a document against this shape
// without loading the registry builder's node dependencies. The root re-exports
// the same objects, so every importer of the root sees the same shapes.
import { PLATFORMS, type Platform } from '@polymorph/registry/platforms'
import {
  arr,
  bool,
  defs,
  nullable,
  num,
  obj,
  rec,
  ref,
  str,
  union,
  type Shape,
} from '@polymorph/registry/shape'

/**
 * The screen spec, described once.
 *
 * The format is *declarative and LLM-friendly (JSON, not a TSX subset). Specs
 * express composition, variants, bindings, and declared exceptions — never
 * style, never motion.* This file is that sentence as a schema, and the last
 * clause matters most.
 *
 * **There is no field for a style.** Styles are not rejected, because there is
 * no place to write one. A prop is a name and a value, and `validate.ts` checks
 * the name against the registry's prop surface for that component. So
 * `className` and `style` fail for the same reason `titel` fails: no component
 * has that prop. The law is not a denylist that a new CSS-in-JS prop could get
 * past. There is no place to write one.
 *
 * **There is no field for logic either.** A binding names an *input the screen
 * declares*, such as `{"$": "onSave"}`, and that is all the behaviour a spec
 * has. A spec cannot write a handler body, an operator, a comparison or an
 * index. Two forms read an input's value to decide what is drawn, and neither
 * computes: `$each` draws one element for each item of a list an input holds,
 * and `$when` draws the case named by a value whose type is closed, a
 * `boolean` or a union of string literals. The store that fills the input
 * makes the decision; the spec only says what each answer draws. This is
 * deliberate. A spec format with an expression language becomes a programming
 * language with worse tools, and the properties it should guarantee can no
 * longer be checked. Data and callbacks come from the component that renders
 * the emitted view.
 *
 * The schema is recursive, so it needs `$defs`, which is why the registry's
 * Shape DSL has them. An element tree contains element trees, and a schema that
 * could not refer to itself could not express that.
 */

export const SPEC_ID = 'polymorph-screen/1'

/* -------------------------------------------------------------------------- */
/* Values                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * A binding: the value comes from an input the screen declares.
 *
 * Dotted paths are allowed (`draft.subject`) because a screen receives objects,
 * not fifty scalars. The head of the path must be a declared input, and every
 * segment must be a name. `validate.ts` checks both. Whether the path exists on
 * the input's type is left to the emitted TypeScript, which `tsc` checks.
 *
 * **A path, and only a path.** The emitter prints a binding verbatim. A binding
 * that could hold a call, an index or an element would be the expression
 * language this format excludes. It would also let a spec write, in a field
 * that looks harmless, every raw control and style the rest of the document
 * has no field for.
 */
/**
 * What a binding's `$` must be: names joined by dots. It is a pattern in the
 * schema, so the published JSON Schema also rejects an expression. It is also
 * exported as a RegExp for the validator, which explains the fault in words.
 */
const BINDING_PATH_SOURCE = '^[A-Za-z_$][A-Za-z0-9_$]*(\\.[A-Za-z_$][A-Za-z0-9_$]*)*$'
export const BINDING_PATH = new RegExp(BINDING_PATH_SOURCE)

const BINDING = obj(
  {
    $: str({
      pattern: BINDING_PATH_SOURCE,
      description:
        'A declared input, optionally with a dotted path of names into it: `onSave`, ' +
        '`draft.subject`. Inside an `$each`, the item’s name too: `ticket.subject`. Not an ' +
        'expression — no calls, indexes, operators or elements.',
    }),
    with: arr(str({ pattern: BINDING_PATH_SOURCE }), {
      description:
        'On an action bound to an event inside an `$each`: the item, or paths into it, that the ' +
        'action is called with, before the event’s own arguments. `{ "$": "onOpen", "with": ' +
        '["ticket.id"] }` calls `onOpen(ticket.id)`.',
    }),
  },
  { optional: ['with'], description: 'The value comes from the screen’s own inputs.' },
)

/**
 * A list drawn from an input: one element for each item.
 *
 * `$each` names a list, as a binding names a value: an input, or a path into
 * one or into an enclosing item. `as` names the item, which the element's
 * bindings read (`ticket.subject`), and `key` is the path into the item that
 * tells one item from another, so a list that changes keeps each item's
 * state. Without `key`, the item is its own key, as text or a number is. The
 * element is written once. Nothing is computed: the list is drawn as the
 * input holds it, in its order, and an empty list draws nothing.
 */
const EACH = obj(
  {
    $each: str({
      pattern: BINDING_PATH_SOURCE,
      description:
        'The list to draw: an input, or a dotted path into an input or an enclosing item.',
    }),
    as: str({
      pattern: '^[a-z][A-Za-z0-9]*$',
      description: 'The item’s name, which bindings in `element` read. No input has it.',
    }),
    key: str({
      pattern: BINDING_PATH_SOURCE,
      description:
        'The path into the item that names it apart from the others: `id`. Left out, the item ' +
        'is its own key, as a text or a number is.',
    }),
    element: ref('Element'),
  },
  {
    optional: ['key'],
    description:
      'One element for each item of a list, in the list’s order. Drawn only where an element ' +
      'is: among children, or in a prop that holds elements.',
  },
)

/**
 * One subtree or another, chosen by a value of a closed type.
 *
 * `$when` names a value, as a binding does, and `cases` holds what each of its
 * values draws: `"true"` and `"false"` for a `boolean`, each literal for a
 * union of string literals. A value no case names draws nothing. There is no
 * operator and no comparison: the input is the condition, and the store that
 * fills it decides it.
 */
const WHEN = obj(
  {
    $when: str({
      pattern: BINDING_PATH_SOURCE,
      description:
        'What decides: an input whose type is `boolean` or a union of string literals, or a ' +
        'path to a boolean in an input or an item.',
    }),
    cases: rec(ref('Value'), {
      description:
        'Each value, and what it draws: `"true"` and `"false"` for a boolean, the literals for a ' +
        'union of string literals. A value left out draws nothing.',
    }),
  },
  {
    description:
      'What is drawn depends on a boolean or a union of string literals, one subtree for each ' +
      'value. Drawn only where an element is.',
  },
)

/**
 * A plain object prop, marked with a discriminator on purpose.
 *
 * Without `$object`, an element with a mistyped `component` key would validate
 * as an ordinary object and reach the semantic pass looking like data. So every
 * object form in this format has a required key that names the form. That lets
 * the union be checked strictly instead of loosely.
 */
const OBJECT_VALUE = obj(
  { $object: rec(ref('Value')) },
  { description: 'A structured prop value — `emptyState`, a column, an option.' },
)

const VALUE = union(
  [
    str(),
    num(),
    bool(),
    // `null` is a value a prop can take. `value={null}` on a clearable control
    // means "nothing is chosen", which differs from the prop being absent.
    nullable(str()),
    ref('Binding'),
    ref('Element'),
    ref('ObjectValue'),
    ref('Each'),
    ref('When'),
    ref('Block'),
    ref('Asset'),
    arr(ref('Value')),
  ],
  {
    description:
      'A literal, a binding, an element, a structured object, a list drawn from an input ' +
      '(`$each`), a choice by an input (`$when`), a placed block (`$block`), an asset ' +
      '(`$asset`), or a list of those. There is no expression form: a spec composes and binds, ' +
      'it does not compute.',
  },
)

/* -------------------------------------------------------------------------- */
/* What a design project adds                                                 */
/* -------------------------------------------------------------------------- */

/**
 * A lasting id: lower-case letters that name what it is (`scr` a screen, `st` a state, `n` an
 * element, `blk` a block, `ast` an asset), an underscore, and eight lower-case letters or digits.
 *
 * A design project (`@polymorph/project`) gives every screen, element and state one, so a
 * selection, a comment or a history entry names the same thing after a move or an edit. Every
 * field that holds one is optional, and the emitters and the run-time walk read none of them: a
 * spec with ids is lowered first (`lower.ts`).
 */
const LASTING_ID_SOURCE = '^[a-z]+_[a-z0-9]{8}$'
export const LASTING_ID = new RegExp(LASTING_ID_SOURCE)

const lastingId = (description: string) => str({ pattern: LASTING_ID_SOURCE, description })

/**
 * A block placed where an element can go: a fragment a design project saves once and places on
 * many screens. It takes the look of the screen it sits on. Lowering (`lower.ts`) puts the
 * block's tree in its place.
 */
const BLOCK = obj(
  {
    $block: lastingId('The id of the block the design project holds.'),
    id: lastingId(
      'The id of this placement, apart from the block’s own: a block placed twice is two things ' +
        'to select.',
    ),
  },
  {
    optional: ['id'],
    description:
      'A block of the design project, placed here. Drawn only where an element is. Lowering puts ' +
      'the block’s tree in its place.',
  },
)

/**
 * A file of the design project where a string can go: a picture's address, an icon's name.
 * Lowering (`lower.ts`) writes the string the project gives the asset in its place.
 */
const ASSET = obj(
  { $asset: lastingId('The id of the asset the design project holds.') },
  {
    description:
      'A font, an icon or a picture of the design project, where a prop takes text. Lowering ' +
      'writes the asset’s path or address in its place.',
  },
)

/** The pairing a screen is designed in: a system and a palette, each by its name. */
const PAIRING = obj(
  {
    system: str({ pattern: '^[a-z][a-z0-9]*(-[a-z0-9]+)*$', description: 'A system, by name.' }),
    palette: str({ pattern: '^[a-z][a-z0-9]*(-[a-z0-9]+)*$', description: 'A palette, by name.' }),
  },
  {
    description:
      'The system and the palette the screen wears. The emitted file names them; the app ' +
      'installs the theme.',
  },
)

/**
 * A value a state holds for an input: anything JSON says. It is data, never a binding or an
 * element, and the emitters write it as a constant beside the screen.
 */
const DATA = union([str(), num(), bool(), nullable(str()), arr(ref('Data')), rec(ref('Data'))], {
  description: 'A JSON value.',
})

/**
 * One state the screen is designed in: empty, loading, an error, a long list. The first is the
 * one shown first. An element that names states shows only in those.
 */
const STATE = obj(
  {
    id: lastingId('The state’s lasting id, which an element’s `states` names.'),
    name: str({
      description:
        'What a designer calls it: `Empty`, `Saving failed`. Written in lower kebab case ' +
        '(`saving-failed`), it is the literal the emitted screen’s `screenState` takes, so no ' +
        'two states share it.',
    }),
    data: rec(ref('Data'), {
      description:
        'A value for some of the screen’s data inputs, by input name. An input left out is ' +
        'filled as the screen’s host fills it.',
    }),
  },
  {
    description:
      'A state the screen is designed in, with the data it shows. The emitted file exports each ' +
      'state’s data beside the component.',
  },
)

/* -------------------------------------------------------------------------- */
/* Exceptions                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * A declared exception, at the rung it is taken at.
 *
 * The exception ladder (`docs/rules.md`) holds that *exceptions are not
 * forbidden; undeclared exceptions are*. A declared, bounded, inventoried
 * exception is itself a design decision, with an owner and a visible cost. In
 * a spec this becomes mechanical. A node that patches a token or opens a scope
 * or a bespoke zone must have this field, a node that does not must not, and
 * `because` must say something real. The spec validator checks this. It
 * enforces the ladder where the deviation is *authored*, instead of counting
 * it afterwards as `pnpm inventory` does.
 */
const EXCEPTION = obj({
  rung: num({
    integer: true,
    description:
      'Which rung of the exception ladder (docs/rules.md) this is: 2 a contextual scope, ' +
      '3 an instance patch, 4 a bespoke zone. Rung 1 is not an exception and rung 5 is a ' +
      'promotion, not a screen.',
  }),
  because: str({
    description: 'Written for the reviewer who finds this in the inventory a year from now.',
  }),
})

/* -------------------------------------------------------------------------- */
/* Elements                                                                   */
/* -------------------------------------------------------------------------- */

const ELEMENT = obj(
  {
    id: lastingId(
      'The element’s lasting id, which a design project keeps through moves and edits. No two ' +
        'elements of a screen share one.',
    ),
    component: str({
      description:
        'A vocabulary member, or a compound part like `SettingsRow.Group`. Checked against the ' +
        'registry — an invented name is a fault here rather than a runtime surprise.',
    }),
    props: rec(ref('Value'), {
      description:
        'Every prop must exist on that component. That is what makes style unsayable. Every ' +
        'prop of the element is written here, and none beside it.',
    }),
    children: arr(ref('Value')),
    states: arr(lastingId('A state the screen declares.'), {
      description:
        'The ids of the states the element shows in. Left out, it shows in every state. Only ' +
        'where elements are drawn, and never on `root`.',
    }),
    exception: ref('Exception'),
  },
  {
    optional: ['id', 'props', 'children', 'states', 'exception'],
    description:
      'A member or a compound part, with its props and its children. An element has no field ' +
      'for a note or a comment: a remark for a reader goes in `purpose` or in an input’s `doc`.',
  },
)

/* -------------------------------------------------------------------------- */
/* The screen                                                                 */
/* -------------------------------------------------------------------------- */

const INPUT = obj(
  {
    name: str({ pattern: '^[a-z][A-Za-z0-9]*$' }),
    type: str({
      description:
        'The TypeScript type, verbatim — `Ticket[]`, `(value: string) => void`. One type: its ' +
        'brackets balance and it holds no comment. The emitter writes it into the props ' +
        'interface and `tsc` is what checks it.',
    }),
    doc: str(),
  },
  { optional: ['doc'] },
)

export const SCREEN_SHAPE: Shape = defs(
  {
    Value: VALUE,
    Binding: BINDING,
    ObjectValue: OBJECT_VALUE,
    Each: EACH,
    When: WHEN,
    Block: BLOCK,
    Asset: ASSET,
    Element: ELEMENT,
    Exception: EXCEPTION,
    Pairing: PAIRING,
    State: STATE,
    Data: DATA,
  },
  obj(
    {
      spec: str({
        enum: [SPEC_ID],
        description: 'Identifies the shape. Bumped by a breaking change.',
      }),
      id: lastingId('The screen’s lasting id in a design project.'),
      name: str({
        pattern: '^[A-Z][A-Za-z0-9]*$',
        description: 'The component the emitter writes.',
      }),
      purpose: str({ description: 'One sentence. Becomes the emitted file’s doc comment.' }),
      platform: str({
        enum: PLATFORMS,
        description:
          'The platform the screen is for; `web` when absent. A member the registry marks absent ' +
          'on it is a fault that names the substitute.',
      }),
      theme: ref('Pairing'),
      types: rec(arr(str()), {
        description:
          'Module -> the type names the inputs mention. A screen is handed its own domain’s types ' +
          '(`Ticket`) and some of the vocabulary’s (`DataTableColumn`), and neither can be derived ' +
          'from the tree — the emitter writes `import type` lines from this and `tsc` checks them. ' +
          'Each key is a module specifier and each name an identifier. There is no default or ' +
          'namespace import: a type is imported by its own name and an input writes it bare, ' +
          '`ReactNode` from `react` and not `React.ReactNode`.',
      }),
      inputs: arr(INPUT, {
        description:
          'What the screen is handed: data and callbacks. Everything a binding can name, and the ' +
          'only way behaviour enters a spec. Every binding in `root` names one of these, a ' +
          'function a member requires included.',
      }),
      states: arr(ref('State'), {
        description:
          'The states the screen is designed in, the first shown first. An element’s `states` ' +
          'names some of them.',
      }),
      // `root` is last, after the inputs it binds. Written first, the tree would
      // let an author declare each input with every binding already in view. But
      // a model that writes it first must close the tree's brackets exactly, in
      // the middle of the document, and it writes JSON that does not parse far
      // more often: the agent eval measures this. Written last, the tree is
      // closed by closing everything. A document's own key order is free.
      root: ref('Element'),
    },
    { optional: ['id', 'platform', 'theme', 'types', 'states'] },
  ),
  {
    description:
      'A screen, as composition rather than code. Carries no style and no motion, because there ' +
      'is nowhere in this document to write either, and emits TSX that is held to the red rules.',
  },
)

/* -------------------------------------------------------------------------- */
/* The types the emitter and the validator work in                            */
/* -------------------------------------------------------------------------- */

export interface Binding {
  $: string
  /** The paths into enclosing items an action is called with, before the event's arguments. */
  with?: string[]
}

export interface ObjectValue {
  $object: Record<string, SpecValue>
}

/** One element for each item of the list `$each` names. */
export interface SpecEach {
  $each: string
  /** The item's name, in scope in `element`. */
  as: string
  /** The path into the item that names it apart from the others; the item itself when absent. */
  key?: string
  element: SpecElement
}

/** What each value of a boolean (`"true"`, `"false"`) or of a union of string literals draws. */
export interface SpecWhen {
  $when: string
  cases: Record<string, SpecValue>
}

export interface SpecException {
  rung: number
  because: string
}

/** A block of a design project, placed where an element can go. */
export interface SpecBlock {
  $block: string
  /** The placement's own lasting id. */
  id?: string
}

/** An asset of a design project, where a string can go. */
export interface SpecAsset {
  $asset: string
}

export interface SpecElement {
  /** The element's lasting id in a design project. */
  id?: string
  component: string
  props?: Record<string, SpecValue>
  children?: SpecValue[]
  /** The ids of the states the element shows in; every state when absent. */
  states?: string[]
  exception?: SpecException
}

export type SpecValue =
  | string
  | number
  | boolean
  | null
  | Binding
  | ObjectValue
  | SpecElement
  | SpecEach
  | SpecWhen
  | SpecBlock
  | SpecAsset
  | SpecValue[]

export interface ScreenInput {
  name: string
  type: string
  doc?: string
}

/** The system and the palette a screen wears, each by its name. */
export interface ScreenPairing {
  system: string
  palette: string
}

/** A state a screen is designed in, with a value for some of its data inputs. */
export interface ScreenState {
  id: string
  name: string
  /** Values for the screen's inputs in this state, by input name. An input left out is sampled. */
  data: Record<string, unknown>
}

export interface ScreenSpec {
  spec: typeof SPEC_ID
  /** The screen's lasting id in a design project. */
  id?: string
  name: string
  purpose: string
  /** The platform the screen is for. `web` when absent. */
  platform?: Platform
  /** The pairing the screen wears; the project's main pairing when absent. */
  theme?: ScreenPairing
  /** Module -> type names, for the `import type` lines the inputs need. */
  types?: Record<string, string[]>
  inputs: ScreenInput[]
  /** The states the screen is designed in; the first is shown first. */
  states?: ScreenState[]
  root: SpecElement
}

/* ---- narrowing, shared by the validator and the emitter ------------------ */

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const isBinding = (value: SpecValue): value is Binding =>
  isObject(value) && typeof value['$'] === 'string'

export const isObjectValue = (value: SpecValue): value is ObjectValue =>
  isObject(value) && '$object' in value

export const isElement = (value: SpecValue): value is SpecElement =>
  isObject(value) && typeof value['component'] === 'string'

export const isEach = (value: SpecValue): value is SpecEach =>
  isObject(value) && typeof value['$each'] === 'string'

export const isWhen = (value: SpecValue): value is SpecWhen =>
  isObject(value) && typeof value['$when'] === 'string'

/**
 * The input a lowered screen decides its states by (`lower.ts`), when an element shows in some
 * states only. A screen that declares states cannot declare an input of this name.
 */
export const SCREEN_STATE_INPUT = 'screenState'

/**
 * A state's literal: its name in lower kebab case (`Saving failed` and `SavingFailed` are
 * `saving-failed`), which the lowered screen's `screenState` takes and its states' constant is
 * keyed by. A name with no Latin letter or digit has its id as its literal.
 */
export function stateLiteral(state: Pick<ScreenState, 'id' | 'name'>): string {
  const kebab = state.name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return kebab === '' ? state.id : kebab
}

export const isBlock = (value: SpecValue): value is SpecBlock =>
  isObject(value) && typeof value['$block'] === 'string'

export const isAsset = (value: SpecValue): value is SpecAsset =>
  isObject(value) && typeof value['$asset'] === 'string'

/** A value drawn from an input: a list (`$each`) or a choice (`$when`). */
export const isDrawnFrom = (value: SpecValue): value is SpecEach | SpecWhen =>
  isEach(value) || isWhen(value)

/** Every item name an `$each` in the value gives, at any depth: names an emitter keeps apart. */
export function itemNames(value: SpecValue): string[] {
  if (Array.isArray(value)) return value.flatMap(itemNames)
  if (isEach(value)) return [value.as, ...itemNames(value.element)]
  if (isWhen(value)) return branchesOf(value).flatMap(([, branch]) => itemNames(branch))
  if (isObjectValue(value)) return Object.values(value.$object).flatMap(itemNames)
  if (isElement(value)) {
    return [
      ...Object.values(value.props ?? {}).flatMap(itemNames),
      ...(value.children ?? []).flatMap(itemNames),
    ]
  }
  return []
}

/** What a `$when` may draw, each case by the path below the `$when` it is at (`cases.open`). */
export function branchesOf(when: SpecWhen): [string, SpecValue][] {
  return Object.entries(when.cases).map(
    ([literal, value]) => [`cases.${literal}`, value] as [string, SpecValue],
  )
}

/** The cases of a `$when` on a boolean, which are named by its two values. */
export const BOOLEAN_CASES: readonly string[] = ['true', 'false']

/**
 * A `$when` as an emitter writes it: a boolean's two cases as a test and what
 * fails it, the test negated when only `false` draws; or a union's cases, each
 * literal and what it draws.
 */
export type WhenForm =
  | { kind: 'boolean'; negated: boolean; then: SpecValue; otherwise: SpecValue | undefined }
  | { kind: 'cases'; cases: [literal: string, value: SpecValue][] }

export function whenForm(when: SpecWhen): WhenForm {
  if (!decidesByBoolean(when)) return { kind: 'cases', cases: Object.entries(when.cases) }
  const yes = when.cases['true']
  const no = when.cases['false']
  return yes === undefined
    ? { kind: 'boolean', negated: true, then: no as SpecValue, otherwise: undefined }
    : { kind: 'boolean', negated: false, then: yes, otherwise: no }
}

/**
 * A `$when` as a chain of answers, each with a test of its own: a boolean's
 * `true` and `false`, a union's literals. An emitter writes a slot whose one
 * value is a `$when` as a choice between the answers and nothing, so a slot
 * is absent while no answer draws, and a member's "slot given" branch does
 * not run for a slot that holds nothing.
 */
export type WhenAnswer = { test: boolean | string; value: SpecValue }

export function whenAnswers(when: SpecWhen): WhenAnswer[] {
  const boolean = decidesByBoolean(when)
  return Object.entries(when.cases).map(([literal, value]) => ({
    test: boolean ? literal === 'true' : literal,
    value,
  }))
}

/**
 * The `$when` a slot's value is, when it is one: the value itself, or a list
 * that holds it and nothing else that draws. `null` for anything else.
 */
export function onlyWhen(value: SpecValue): SpecWhen | null {
  const items = (
    Array.isArray(value) ? (value.flat(Infinity as 1) as SpecValue[]) : [value]
  ).filter((item) => item !== null && typeof item !== 'boolean')
  const [only] = items
  return items.length === 1 && only !== undefined && isWhen(only) ? only : null
}

/** Whether a value draws nothing: `null`, a boolean, or a list of those. */
export const drawsNothingAt = (value: SpecValue): boolean =>
  Array.isArray(value)
    ? (value.flat(Infinity as 1) as SpecValue[]).every(drawsNothingAt)
    : value === null || typeof value === 'boolean'

/** Whether a `$when` decides by a boolean: every case it names is `true` or `false`. */
export const decidesByBoolean = (when: SpecWhen): boolean =>
  Object.keys(when.cases).length > 0 &&
  Object.keys(when.cases).every((literal) => BOOLEAN_CASES.includes(literal))
