import { arr, bool, defs, num, obj, ref, str, union, type Shape } from '@polymorph/registry/shape'
import { SCREEN_SHAPE } from '@polymorph/spec/schema'

import { idPattern } from './ids'
import { ASSET_KINDS, PROJECT_FORMAT } from './model'

/**
 * The project format, described once (`@polymorph/registry/shape`, as `packages/spec/src/schema.ts`
 * describes the screen spec). The checker validates against these shapes and `jsonSchema()`
 * publishes them, so a project checked here and one checked against the published schema get
 * the same answer about its shape.
 *
 * Systems and palettes are not here: the theme's own schemas (`systemSchema`, `paletteSchema`)
 * check them. A screen is the screen spec with the fields a project adds, and the spec's
 * validator checks the rest of it.
 */

/** A system or palette name, as the theme names them. */
const NAME_SOURCE = '^[a-z][a-z0-9]*(-[a-z0-9]+)*$'

/** A semantic version: what wrote a project. */
const VERSION_SOURCE = '^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?$'

/** A moment in UTC, in the form `Date.prototype.toISOString` writes. */
const INSTANT_SOURCE = '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?Z$'

/** An asset's file name: lower case, a name and an extension, no folder. */
const FILE_SOURCE = '^[a-z0-9][a-z0-9_-]*(\\.[a-z0-9_-]+)*\\.[a-z0-9]+$'

const id = (kind: Parameters<typeof idPattern>[0], description?: string): Shape =>
  str({ pattern: idPattern(kind), ...(description === undefined ? {} : { description }) })

/**
 * An element named from outside its screen's tree: its id, or, inside a placed block, the ids of
 * the placements it is reached through and its own, joined by `/`. A block placed twice holds the
 * same element ids twice, so the placement tells them apart.
 */
const elementReference = (): Shape => {
  const one = idPattern('element').replace(/^\^|\$$/g, '')
  return str({
    pattern: `^${one}(/${one})*$`,
    description:
      'An element of the screen: its id, or inside a placed block `<placement id>/<element id>`.',
  })
}

export const PAIRING_SHAPE: Shape = obj(
  {
    system: str({ pattern: NAME_SOURCE, description: 'A system the project holds, by name.' }),
    palette: str({ pattern: NAME_SOURCE, description: 'A palette the project holds, by name.' }),
  },
  { description: 'A system and a palette, each by its name.' },
)

/* -------------------------------------------------------------------------- */
/* The manifest                                                               */
/* -------------------------------------------------------------------------- */

export const MANIFEST_SHAPE: Shape = obj(
  {
    format: str({
      enum: [PROJECT_FORMAT],
      description: 'The project format. A tool refuses a format it does not read.',
    }),
    polymorph: str({
      pattern: VERSION_SOURCE,
      description:
        'The Polymorph version that last wrote the project. A tool that reads an older format ' +
        'names it as the version to open the project with.',
    }),
    name: str({ description: 'The project’s name, as a person reads it.' }),
    main: PAIRING_SHAPE,
    screens: arr(id('screen'), {
      description: 'Every screen’s id, in the order the project lists them.',
    }),
    blocks: arr(id('block'), {
      description: 'Every block’s id, in the order the project lists them.',
    }),
  },
  { description: 'A design project: its name, its main pairing and the order of its parts.' },
)

/* -------------------------------------------------------------------------- */
/* Screens and blocks                                                         */
/* -------------------------------------------------------------------------- */

const PLACEMENT = obj(
  {
    $block: id('block', 'The block placed here.'),
    id: id('element', 'This placement’s own id.'),
  },
  {
    description:
      'A block placed where an element can go. It takes the look of the screen it is on, and its ' +
      'bindings name that screen’s inputs.',
  },
)

const ASSET_REFERENCE = obj(
  { $asset: id('asset', 'The asset named here.') },
  { description: 'An asset of the project where a string can go: an image’s source, an icon.' },
)

const STATE_IDS = arr(id('state'), {
  description: 'The ids of the screen’s states this element shows in. Left out: every state.',
})

/** The screen spec's definitions as they are, so a project's element is the spec's and more. */
const SPEC_DEFS: Record<string, Shape> =
  SCREEN_SHAPE.kind === 'defs' ? SCREEN_SHAPE.defs : ({} as Record<string, Shape>)

/** A definition of the spec, which `SCREEN_SHAPE` always has. */
function specDef(name: string): Shape {
  const shape = SPEC_DEFS[name]
  if (shape === undefined) throw new Error(`the screen spec has no definition named ${name}`)
  return shape
}

/** The element fields a project adds; `id` is required in a project, `states` is not. */
const ELEMENT_ADDITIONS: Record<string, Shape> = {
  id: id('element', 'The element’s lasting id.'),
  states: STATE_IDS,
}

/**
 * The spec's definitions with what a project adds: an id on every element, the states an
 * element shows in, a placed block where an element can go and an asset where a value can go.
 */
export const PROJECT_DEFS: Record<string, Shape> = (() => {
  const element = specDef('Element')
  const value = specDef('Value')
  const each = specDef('Each')
  if (element.kind !== 'object' || value.kind !== 'union' || each.kind !== 'object') {
    throw new Error('the screen spec’s Element, Value and Each are not the shapes they were')
  }
  const fields: Record<string, Shape> = { ...element.fields, ...ELEMENT_ADDITIONS }
  const placeable = (shape: Shape): boolean =>
    shape.kind === 'ref' && (shape.name === 'Placement' || shape.name === 'AssetReference')
  return {
    ...SPEC_DEFS,
    Element: {
      ...element,
      // `id` first, as a file writes it.
      fields: { id: ELEMENT_ADDITIONS['id'] as Shape, ...fields },
      optional: [...new Set([...(element.optional ?? []), 'states'])],
    },
    Value: {
      ...value,
      of: [
        ...value.of.filter((member) => !placeable(member)),
        ref('Placement'),
        ref('AssetReference'),
      ],
    },
    Each: {
      ...each,
      fields: { ...each.fields, element: union([ref('Element'), ref('Placement')]) },
    },
    Placement: PLACEMENT,
    AssetReference: ASSET_REFERENCE,
  }
})()

export const STATE_SHAPE: Shape = obj(
  {
    id: id('state'),
    name: str({ description: 'The state’s name, as a person reads it: `Empty`, `Loading`.' }),
    data: {
      kind: 'record',
      of: { kind: 'ref', name: 'Json' },
      description:
        'Values for the screen’s inputs in this state, by input name. An input left out is sampled.',
    },
  },
  { description: 'A named set of sample data the screen is shown with. The first is the default.' },
)

/** Any JSON value, as a state's data holds. */
const JSON_VALUE: Shape = union([
  str(),
  num(),
  bool(),
  { kind: 'nullable', of: str() },
  arr(ref('Json')),
  { kind: 'record', of: ref('Json') },
])

export const BLOCK_SHAPE: Shape = defs(
  PROJECT_DEFS,
  obj(
    {
      id: id('block'),
      name: str({ description: 'The block’s name, as a person reads it: `Order summary`.' }),
      purpose: str({ description: 'One sentence: what the block is for.' }),
      root: ref('Element'),
    },
    { optional: ['purpose'] },
  ),
  {
    description:
      'A saved fragment of screen. It takes the look of the screen it is placed on, and its ' +
      'bindings name that screen’s inputs.',
  },
)

/** The fields a project adds to the screen spec's own, before the spec's validator reads it. */
export const SCREEN_ADDITIONS_SHAPE: Shape = defs(
  { Json: JSON_VALUE },
  obj(
    {
      id: id('screen', 'The screen’s lasting id.'),
      theme: PAIRING_SHAPE,
      states: arr(STATE_SHAPE),
    },
    { optional: ['theme', 'states'] },
  ),
)

/* -------------------------------------------------------------------------- */
/* Assets                                                                     */
/* -------------------------------------------------------------------------- */

export const ASSET_SHAPE: Shape = obj(
  {
    id: id('asset'),
    kind: str({ enum: ASSET_KINDS }),
    name: str({ description: 'The asset’s name, as a person reads it.' }),
    file: str({
      pattern: FILE_SOURCE,
      description:
        'The file in the kind’s folder (`assets/fonts`, `assets/icons`, `assets/images`).',
    }),
    family: str({ description: 'For a font: the family name a system’s `fonts` slot names.' }),
    shareable: bool({
      description: 'For a font: whether its licence allows sharing the file with the project.',
    }),
  },
  { optional: ['family', 'shareable'] },
)

export const ASSETS_FILE_SHAPE: Shape = obj(
  { assets: arr(ASSET_SHAPE) },
  { description: 'The fonts, icons and images a project holds, each with its file.' },
)

/* -------------------------------------------------------------------------- */
/* The canvas                                                                 */
/* -------------------------------------------------------------------------- */

export const FRAME_SHAPE: Shape = obj(
  {
    id: id('frame'),
    screen: id('screen'),
    x: num(),
    y: num(),
    width: num({
      description: 'CSS pixels of the frame’s window: 390 phone, 834 tablet, 1280 desktop.',
    }),
    height: num(),
    state: id('state', 'The state shown. Left out: the screen’s first.'),
    mode: str({ enum: ['light', 'dark'] }),
    dir: str({ enum: ['ltr', 'rtl'] }),
    theme: PAIRING_SHAPE,
  },
  {
    optional: ['state', 'mode', 'dir', 'theme'],
    description: 'One drawing of a screen on the canvas, at a width, in a state and a pairing.',
  },
)

export const GROUP_SHAPE: Shape = obj({
  id: id('group'),
  name: str(),
  frames: arr(id('frame')),
})

export const ARROW_SHAPE: Shape = obj(
  {
    id: id('arrow'),
    from: obj({ screen: id('screen'), element: elementReference() }),
    to: obj({ screen: id('screen'), state: id('state') }, { optional: ['state'] }),
  },
  { description: 'A flow: from an element on a screen to the screen it opens.' },
)

export const NOTE_SHAPE: Shape = obj({
  id: id('note'),
  x: num(),
  y: num(),
  width: num(),
  text: str(),
  kind: str({ enum: ['note', 'label'] }),
})

export const CANVAS_SHAPE: Shape = obj(
  {
    frames: arr(FRAME_SHAPE),
    groups: arr(GROUP_SHAPE),
    arrows: arr(ARROW_SHAPE),
    notes: arr(NOTE_SHAPE),
  },
  { description: 'Where each screen is drawn, and the groups, arrows and notes beside them.' },
)

/* -------------------------------------------------------------------------- */
/* Comments                                                                   */
/* -------------------------------------------------------------------------- */

export const COMMENT_SHAPE: Shape = obj({
  id: id('comment'),
  author: str(),
  at: str({ pattern: INSTANT_SOURCE, description: 'When, in UTC: `2026-12-20T10:00:00.000Z`.' }),
  text: str(),
})

export const THREAD_SHAPE: Shape = obj(
  {
    id: id('thread'),
    on: union([
      obj(
        { screen: id('screen'), element: elementReference(), state: id('state') },
        { optional: ['element', 'state'] },
      ),
      obj({ note: id('note') }),
    ]),
    resolved: bool(),
    comments: arr(COMMENT_SHAPE),
  },
  { description: 'Comments pinned to ids, so they keep their place when a screen changes.' },
)

export const COMMENTS_FILE_SHAPE: Shape = obj(
  { threads: arr(THREAD_SHAPE) },
  { description: 'The comment threads of a project, in the order they were opened.' },
)
