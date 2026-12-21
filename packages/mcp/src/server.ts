import type { ToolAnswer } from '@polymorph/cli'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { ShapeOutput, ZodRawShapeCompat } from '@modelcontextprotocol/sdk/server/zod-compat.js'
import type { CallToolResult, ToolAnnotations } from '@modelcontextprotocol/sdk/types.js'
import { FRAMEWORKS } from '@polymorph/registry/frameworks'
import { PLATFORMS } from '@polymorph/registry/platforms'
import { ADDRESS_POLICIES } from '@polymorph/registry/runtime-members'
import { z } from 'zod'

import type * as LiveModule from './live'
import { vocabulary } from './propose'
import type { ToolContext } from './tools'
import { VIEWPORTS } from './viewports'

/**
 * `@polymorph/mcp`: the protocol wiring, and nothing else.
 *
 * One table of tools (`TOOLS`): each tool's name, its argument schema, and
 * the function it calls. Every answer comes from the tools' modules,
 * and nothing in this file knows what a component is. `createServer`
 * registers the table with the SDK and writes each answer as text, and
 * `toolCaller` (`oneshot.ts`) calls the same table by name for a command line,
 * so the two cannot differ. This is the thin-front rule applied one level
 * down. If the protocol handlers could compute answers, they would, and the
 * registry would stop being canonical inside its own front.
 *
 * **Nothing that answers is loaded before it is asked.** A client starts the
 * server, sends `initialize` and `tools/list`, and waits for both before its
 * first call. The table needs only names, words and schemas, so this module
 * imports nothing that lints, parses, emits or formats. Each answer loads its
 * module the first time it runs: the lookups (`lookups.ts`), the checks
 * (`tools.ts`, which loads the red rules and the spec emitter), the writes
 * (`write.ts`), the theme proposal (`propose.ts`), the browser
 * (`render.ts`), the design project's check (`design-project.ts`), the Studio link
 * (`studio-link.ts`) and the live connection to Studio (`live.ts`). `thin-front.test.ts` holds
 * this module's imports to that.
 *
 * **Stdio only.** This is a local package a consumer runs against their own
 * repository. It works with every MCP client immediately, with no hosting and
 * no auth. A hosted HTTP variant would be a separate decision. `createServer`
 * therefore returns a server with no transport attached: `serveStdio`
 * (`stdio.ts`) connects stdio, and the tests connect an in-memory pair.
 * Nothing here mentions a port: the live tools' bridge to Studio listens on one
 * of the loopback address's, and it is theirs (`bridge.ts`).
 *
 * **Every tool declares its effect on a repository** through its annotations.
 * A client shows them to a user deciding whether to approve a call, and many
 * clients run a `readOnlyHint` tool without asking. The tools that read say
 * so. The tools that write write into the project the server was started for
 * and nowhere else, and each says which kind of write it is. A server with no
 * project registers only the tools that read, so it is exactly the read-only
 * server its annotations describe. The live tools (`LIVE_TOOLS`) write no file:
 * they change the project the designer has open in Studio, through Studio's
 * checker, only once the designer has typed the code, and each change is a step
 * the designer can undo. A server started over stdio registers them, with a
 * project or without.
 *
 * **Each fact is stated once.** Every client reads the instructions and the
 * whole tool list before its first call, and pays for each word of them in
 * every session. So the framework paragraph is in the instructions and in no
 * description, and an argument several tools share has one description.
 * `server.test.ts` holds the list to a ceiling.
 */

/**
 * Read-only, non-destructive, no side effects. True of every tool that reads.
 * `render_screen` runs a browser to answer, and the browser writes no file and
 * reaches no network, so the same three words are true of it.
 */
const READS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true } as const

/**
 * Writes files into the project, and only ever adds: new files, new lines in
 * the project's own configuration. A file somebody has edited is kept.
 */
const ADDS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const

/**
 * Writes files into the project and can replace an existing one: an earlier
 * emit, a theme file the caller said to overwrite, or a source file a fix
 * rewrote. Marked destructive because replacing a file is destructive, however
 * narrow the conditions. The client decides how much confirmation that needs,
 * and it can only decide well if it is told.
 */
const REPLACES = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
} as const

/**
 * Starts the live connection's bridge on the loopback address and writes no file. Asked again, it
 * gives the same code while the code lasts.
 */
const CONNECTS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const

/**
 * Changes the project the designer has open in Studio, and writes no file. Not destructive: Studio
 * applies each group as one step of its history, which the designer undoes as they undo their
 * own. Not idempotent: the same group applied twice is two steps, and the second may be refused.
 */
const CHANGES_IN_STUDIO = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const

/** The modules that answer, each loaded by the first answer that needs it. */
const lookups = () => import('./lookups')
const checks = () => import('./tools')
const writes = () => import('./write')
const proposals = () => import('./propose')
const renders = () => import('./render')
const projects = () => import('./design-project')
const studio = () => import('./studio-link')
/** The live module, once a live tool has loaded it: it holds the connection. */
let liveModule: Promise<typeof LiveModule> | undefined
const live = () => (liveModule ??= import('./live'))

/** An answer, as data. The server writes it as text, and the one-shot caller returns it. */
const answered = (value: unknown): ToolAnswer => ({ value, images: [], isError: false })

/**
 * An expected failure, reported as a tool error instead of thrown.
 *
 * "No component called Modal — did you mean Dialog?" is an *answer*: the agent
 * should read it and try again. A thrown exception would surface as a protocol
 * error, which most clients show as a broken tool instead of a correction, and
 * the agent would stop asking.
 */
const refused = (message: string): ToolAnswer => ({ value: message, images: [], isError: true })

/**
 * The failures a write tool is expected to have: no project, a path that
 * leaves it, a file that belongs to somebody, a folder that is not a design
 * project's, a name the registry does not have, or an install that stopped at
 * a config it cannot edit. Each is a
 * sentence written for an agent to act on. Anything else is rethrown, and the
 * SDK reports it as a tool error too, in the exception's own words.
 */
async function refusal(error: unknown): Promise<ToolAnswer> {
  const [write, lookup, project] = await Promise.all([writes(), lookups(), projects()])
  if (
    error instanceof write.RefusedWriteError ||
    error instanceof project.ProjectFolderError ||
    error instanceof write.EscapingDirError ||
    error instanceof write.UnfinishedInstallError ||
    error instanceof lookup.UnknownItemError ||
    error instanceof lookup.UnshippedMemberError ||
    error instanceof lookup.FrameworkMismatchError
  ) {
    return refused(error.message)
  }
  throw error
}

/** The platform of the tools that answer about the vocabulary. */
const PLATFORM_ARGUMENT = z
  .enum(PLATFORMS)
  .optional()
  .describe('The platform you build for; `web` when omitted. A member absent there is left out.')

/** The framework of the tools that answer about the vocabulary. */
const FRAMEWORK_ARGUMENT = z
  .enum(FRAMEWORKS)
  .optional()
  .describe('The web framework; `react` when omitted. A member it does not ship is left out.')

/**
 * The framework of the tools that read code or a spec: `validate`, `fix`,
 * `fix_file` and `emit_screen`. Omitted, each asks the project through one
 * function (`codeFrameworkOf`), so they read one fragment or spec alike. How
 * it is read is in the instructions (`FRAMEWORKS_PARAGRAPH`).
 */
const CODE_FRAMEWORK_ARGUMENT = z
  .enum(FRAMEWORKS)
  .optional()
  .describe('The framework the code or spec is in. Omitted, read from the file and the project.')

/** The framework of an install: the project's recorded one when omitted, and refused when it differs. */
const INSTALL_FRAMEWORK_ARGUMENT = z
  .enum(FRAMEWORKS)
  .optional()
  .describe(
    'The framework whose members are vendored. `elements` vendors none: a page loads them from ' +
      'the files `polymorph init --framework elements` copies. Omitted, the one polymorph.json ' +
      'records, or `react`; another is refused.',
  )

/** What the code is: a screen or a member. */
const SURFACE_ARGUMENT = z
  .enum(['application', 'vocabulary'])
  .optional()
  .describe(
    '`application` (the default) is a screen, which makes no style decision; `vocabulary` is a ' +
      'member, which spells its style only as tokens.',
  )

/** The items of an install, as `get_install_plan` and `install` take them. */
const ITEMS_ARGUMENT = z
  .array(z.string())
  .min(1)
  .describe('`["button", "bespoke", "theme:pastel", "palette:orchid"]`.')

/**
 * A screen spec as `validate`, `render_screen` and `emit_screen` take it: the
 * document as an object, or its JSON text (`submittedDocument`).
 */
const SPEC = z
  .union([z.string(), z.record(z.string(), z.unknown())])
  .describe('A screen spec, as an object or as its JSON text.')

/** A theme document by name, or the project's own as an object. */
const THEME_DOCUMENT = z.union([z.string(), z.record(z.string(), z.unknown())])

const READ_INSTRUCTIONS =
  'Polymorph is a UI library where style is not a call-site decision. Application code ' +
  'composes components and binds content. It may not express a colour, a spacing, a raw ' +
  'interactive element or any motion. Before the first screen, write the product’s own system ' +
  'and palette from its brief with `propose_theme`, named by the product: a house pairing is an ' +
  'example, and every product that wears one looks the same. A brand’s exact colours are a ' +
  'palette’s `pins`, and its own icons an icon declaration (`polymorph icons`).\n\n' +
  'Call `get_system_card` first: it holds the whole vocabulary in one read. ' +
  '`search_components` finds a member by its name, its purpose or another system’s word for ' +
  'it, and `get_component` reads one member or several. Call `validate` on code or a screen ' +
  'spec before you return it: each report names its fix or the exception-ladder rung to ' +
  'climb, and `fix` applies every fix that has exactly one lawful rewrite. `render_screen` ' +
  'draws a spec `validate` accepts at a phone width and a desktop width, and reports its ' +
  'layout faults beside the pictures.'

/**
 * How each framework reads a prop, and how a tool that reads code or a spec
 * tells the framework when the caller names none. Every tool that takes a
 * `framework` depends on it, so it is said here once.
 */
const FRAMEWORKS_PARAGRAPH =
  '\n\nFrameworks. A tool that takes `framework` answers for `react` when it is omitted. A ' +
  'tool that reads code or a spec reads it from the file and the project: a `.vue` or ' +
  '`.svelte` file names its own, and so does an emitted screen’s `.ts` path (Angular); a ' +
  '`.html` file is an elements page in a project that uses the elements, and an Angular ' +
  'template otherwise; a `.ts` module in a package that depends on `@polymorph/angular-ui` is ' +
  'an Angular component; TSX and a web spec are Solid’s in a package that depends on ' +
  '`@polymorph/solid-ui` and not `@polymorph/react-ui`; otherwise React. A fragment for Vue, ' +
  'Svelte or Angular names its framework. The red rules do not read an elements page. A prop ' +
  'keeps its name in each framework: in Vue `onFoo` is the event `@foo` and a node-typed ' +
  'prop the slot of that name; in Svelte a node-typed prop is a snippet of that name; in ' +
  'Solid it takes a `JSX.Element`; in Angular a prop is an input, `onFoo` the output `(foo)` ' +
  'and a node-typed prop content marked `slot="foo"`. In elements a member is ' +
  '`<poly-button>`, a prop its kebab-case attribute (data as JSON), `onFoo` the event ' +
  '`poly-foo`, a node-typed prop a child marked `slot="foo"`, and a function a property set ' +
  'from script.'

const WRITE_INSTRUCTIONS =
  '\n\nFive tools write into the project. Each refuses anything unlawful and reports what ' +
  'it wrote. `emit_screen` compiles a spec `validate` accepts to a file in the project’s ' +
  'framework, or to SwiftUI or Compose for a spec whose platform is `ios` or `android`, so a ' +
  'screen is a checked spec and not typed code. `install` vendors components and themes as ' +
  '`polymorph add` does. `save_theme` writes the system and palette `propose_theme` ' +
  'returned. `fix_file` applies `fix` to a file in the project, so you do not send its ' +
  'contents. `new_project` starts a design project’s folder for `check_project` to check.'

const LIVE_INSTRUCTIONS =
  '\n\nStudio. When a designer asks you to work in their Studio project, call `connect_studio` ' +
  'and give them its code.'

/**
 * The instructions a server sends at `initialize`: what the system is, the
 * order to call the tools in, the framework paragraph, with a project the
 * write tools, with the live tools a paragraph on Studio, and the line
 * `release` holds when the project is on another release
 * (`releaseInstruction` in `@polymorph/cli`).
 */
export function instructionsFor(context: ToolContext, release = '', live = false): string {
  return (
    READ_INSTRUCTIONS +
    FRAMEWORKS_PARAGRAPH +
    (context.project === undefined ? '' : WRITE_INSTRUCTIONS) +
    (live ? LIVE_INSTRUCTIONS : '') +
    release
  )
}

/**
 * One tool: its name, the schema of its arguments, what it declares about its
 * effect, and the function that answers it.
 *
 * The table below is the only list of tools. `createServer` registers each
 * entry with the SDK, and `toolCaller` (`oneshot.ts`) calls the same entry by
 * name outside the protocol, so a tool answers a client and a command line
 * with one function under one schema.
 */
export interface ToolEntry {
  name: (typeof TOOL_NAMES)[number] | (typeof LIVE_TOOL_NAMES)[number]
  /** Writes into the project, so only a server or a caller that has a project offers it. */
  writes: boolean
  title: string
  description: string
  inputSchema: ZodRawShapeCompat
  annotations: ToolAnnotations
  answer: (context: ToolContext, args: Record<string, unknown>) => ToolAnswer | Promise<ToolAnswer>
}

/** An entry whose `answer` is typed by its own schema, as `registerTool` types a callback. */
function tool<Shape extends ZodRawShapeCompat>(entry: {
  name: ToolEntry['name']
  writes?: true
  title: string
  description: string
  inputSchema: Shape
  annotations: ToolAnnotations
  answer: (context: ToolContext, args: ShapeOutput<Shape>) => ToolAnswer | Promise<ToolAnswer>
}): ToolEntry {
  return { ...entry, writes: entry.writes === true, answer: entry.answer as ToolEntry['answer'] }
}

/** Every tool, in the order a server lists them: the tools that read, then the tools that write. */
export const TOOLS: readonly ToolEntry[] = [
  tool({
    name: 'search_components',
    title: 'Search components',
    description:
      'Find members by name, purpose, another system’s word for one (`modal`, `wizard`), prop ' +
      'or variant; omit `query` to list the catalogue. Each hit says what it matched. A query ' +
      'that matches nothing is answered with the nearest names, each marked `nearest name`.',
    inputSchema: {
      query: z.string().optional().describe('A name, a concept, a prop or a variant value.'),
      tier: z
        .enum(['icon', 'layout', 'controls', 'overlays', 'structure', 'charts', 'ai', 'archetypes'])
        .optional(),
      origin: z
        .enum(['installed', 'vendored'])
        .optional()
        .describe('`installed` ships in the foundation package; `vendored` is copied and owned.'),
      platform: PLATFORM_ARGUMENT,
      framework: FRAMEWORK_ARGUMENT,
      limit: z.number().int().min(1).max(200).optional(),
    },
    annotations: READS,
    answer: async (context, args) => answered((await lookups()).searchComponents(context, args)),
  }),
  tool({
    name: 'get_component',
    title: 'Get a component',
    description:
      'One member, or several with `names`, as one framework reads it: its props with their ' +
      'types, the fields of each data type a prop names (`types`), its lawful variant × tone ' +
      'cells, its states and `data-*` attributes, where it renders and what it depends on.',
    inputSchema: {
      name: z.string().optional().describe('`DatePicker`, `date-picker` or `datepicker`.'),
      names: z
        .array(z.string())
        .min(1)
        .optional()
        .describe('Several members, answered as `components` with their `types` once.'),
      framework: z
        .enum(FRAMEWORKS)
        .optional()
        .describe('The framework to read it in. Omitted, the project’s, or `react`.'),
      source: z
        .boolean()
        .optional()
        .describe('Add its own files: the member, its recipe and its states fixture.'),
      full: z
        .boolean()
        .optional()
        .describe('The registry’s whole entry: every framework, and the repository’s paths.'),
    },
    annotations: READS,
    answer: async (context, args) => {
      const lookup = await lookups()
      try {
        return answered(lookup.getComponent(context, args))
      } catch (error) {
        if (
          error instanceof lookup.UnknownComponentError ||
          error instanceof lookup.NoComponentNamedError
        ) {
          return refused(error.message)
        }
        throw error
      }
    },
  }),
  tool({
    name: 'get_install_plan',
    title: 'Get an install plan',
    description:
      'What `polymorph add <items>` would copy: the file closure, the packages and ranges to ' +
      'add, and the webfonts a theme needs. Writes nothing. Items are member names, the ' +
      'ladder’s primitives (`bespoke`, `density-scope`, `tone-scope`), `theme:<system>` (the ' +
      'system, its palette and fonts) or `palette:<name>`.',
    inputSchema: {
      items: ITEMS_ARGUMENT,
      dir: z.string().optional().describe('Where vendored source would land.'),
      framework: INSTALL_FRAMEWORK_ARGUMENT,
    },
    annotations: READS,
    answer: async (context, args) => {
      const lookup = await lookups()
      try {
        return answered(lookup.getInstallPlan(context, args))
      } catch (error) {
        if (
          error instanceof lookup.UnknownItemError ||
          error instanceof lookup.UnshippedMemberError ||
          error instanceof lookup.FrameworkMismatchError
        ) {
          return refused(error.message)
        }
        throw error
      }
    },
  }),
  tool({
    name: 'get_system_card',
    title: 'Get the system card',
    description:
      'The whole vocabulary in about 12 thousand tokens: every member with its purpose, props ' +
      'and short value lists, the tokens and axes, the red rules and the exception ladder, and ' +
      'what each platform renders, adapts or lacks. Read it first. With `runtime: true`, the ' +
      'run-time card instead: what a product puts in its model’s system prompt for a screen ' +
      'the model writes while the product runs.',
    inputSchema: {
      platform: PLATFORM_ARGUMENT,
      framework: FRAMEWORK_ARGUMENT,
      runtime: z
        .boolean()
        .optional()
        .describe(
          'The run-time card, as `runtimeCard` from `@polymorph/screen/card` writes it, for ' +
            '`framework` `react` (the default) or `elements`.',
        ),
      members: z
        .array(z.string())
        .optional()
        .describe(
          'With `runtime`: the members the product allows. Omitted, every member the ' +
            'framework draws but `ThirdParty` and, in React, `Toast`.',
        ),
      addresses: z
        .enum(ADDRESS_POLICIES)
        .optional()
        .describe(
          'With `runtime`: `refused` for a product that shows no link and loads no picture a ' +
            'model chose; the card then lists no prop that takes an address.',
        ),
    },
    annotations: READS,
    answer: async (context, args) => {
      const lookup = await lookups()
      try {
        return answered(lookup.getSystemCard(context, args))
      } catch (error) {
        if (error instanceof lookup.SystemCardError) return refused(error.message)
        throw error
      }
    },
  }),
  tool({
    name: 'get_theme_axes',
    title: 'Get the theme axes',
    description:
      'The theme’s parameter space: the design axes and their values, the shipped systems and ' +
      'palettes, the colour roles, the roles a palette may pin to a brand’s exact colour ' +
      '(`pinRoles`) and the token scales. A theme is a system paired with a palette, and every ' +
      'pair is lawful. A system’s `overrides` are not axes and are not listed: text sizes, ' +
      'heading and label weights, capitals, corners and pill controls, padding, shadows, control ' +
      'heights, a filled chip; `polymorph theme schema system` prints each with its range.',
    inputSchema: {
      customProperties: z
        .boolean()
        .optional()
        .describe('Add every `--pm-*` property a theme emits. Long.'),
      tokenValues: z
        .boolean()
        .optional()
        .describe('Add what each system’s tokens are worth with its default palette. Long.'),
    },
    annotations: READS,
    answer: async (context, args) => answered((await lookups()).getThemeAxes(context, args)),
  }),
  tool({
    name: 'validate',
    title: 'Validate code against the red rules',
    description:
      'Check code or a screen spec before you return it. Code gets the reports the ' +
      'repository’s own lint run gives, each with its fix or the lawful alternatives and the ' +
      'ladder rungs that answer it (`climb`; `ladder` describes each rung once). A usage ' +
      'rule’s report is in `warnings` and does not make `ok` false. TSX, a component and a ' +
      'template are also checked against the registry: an unknown member, prop or value, a ' +
      'cell the grid lacks and a missing required prop are `registry/*` reports naming the ' +
      'nearest answer. Code is parsed, never run. A spec is checked against the vocabulary on ' +
      'its `platform` and in its framework, then emitted and held to the red rules, so a spec ' +
      'it accepts emits. A colour or an icon it refuses has a lawful place: the palette’s ' +
      '`pins`, the icon declaration.',
    inputSchema: {
      code: z
        .string()
        .optional()
        .describe(
          'TSX, a Vue or Svelte component, an Angular component module or template, or CSS. ' +
            'A fragment is fine.',
        ),
      spec: SPEC.optional(),
      filename: z
        .string()
        .optional()
        .describe(
          'Where the code would live: several rules read the path. A `.css` name routes to ' +
            'Stylelint.',
        ),
      surface: SURFACE_ARGUMENT,
      framework: CODE_FRAMEWORK_ARGUMENT,
    },
    annotations: READS,
    answer: async (context, args) => answered(await (await checks()).validate(context, args)),
  }),
  tool({
    name: 'fix',
    title: 'Fix code against the red rules',
    description:
      'The code back with every report that has exactly one lawful rewrite rewritten, as ' +
      '`eslint --fix` does: a `className` or `style` a member ignores is removed, a ' +
      '`lucide-react` glyph the role map names becomes `<Icon name="…">`, a `<button>` whose ' +
      'content is its text becomes `<Button label="…">`. What is left are decisions, reported ' +
      'as `validate` reports them. A stylesheet is reported, never rewritten. Writes nothing.',
    inputSchema: {
      code: z.string().describe('As `validate` takes it.'),
      filename: z.string().optional().describe('As for `validate`.'),
      surface: SURFACE_ARGUMENT,
      framework: CODE_FRAMEWORK_ARGUMENT,
    },
    annotations: READS,
    answer: async (context, args) => answered(await (await checks()).fix(context, args)),
  }),
  tool({
    name: 'propose_theme',
    title: 'Propose a theme',
    description:
      'A product’s own system and palette from its brief in plain words, with the theme ' +
      'engine’s verdict. Each word moves an axis one step or sets one value, in order, so a ' +
      'later word wins; `<axis>=<value>` sets a value `get_theme_axes` lists; `pill` and `bold ' +
      'headings` set `overrides`. Colours (`teal`, `#ff69b4`) seed the accent, then the ' +
      'gradient’s partner, and before `background` the neutrals; a font family (`Nunito`) or ' +
      'mood (`rounded type`) fills the font slots. Words it lacks, words of degree and values ' +
      'the catalogue lacks come back in `unmapped`, with why in `unread`. Writes nothing. ' +
      `The words: ${vocabulary().join(', ')}.`,
    inputSchema: {
      intent: z.string().min(1).describe('Plain words, and `<axis>=<value>` for an exact value.'),
      name: z
        .string()
        .optional()
        .describe(
          'The product’s name, for both documents; omitted, one the intent gives ("for X").',
        ),
      basedOn: z
        .object({
          system: z.string().optional(),
          palette: z.string().optional(),
        })
        .optional()
        .describe('The house pair to start from; omitted, the system the words move least.'),
      pins: z
        .object({
          light: z.record(z.string(), z.string()).optional(),
          dark: z.record(z.string(), z.string()).optional(),
        })
        .optional()
        .describe(
          'A brand’s exact colours per mode: a role from `pinRoles` and `#rrggbb` (a border ' +
            'or the ring may be `rgb(r g b / a)`), as `{"light": {"bg.app": "#f7f1e3", ' +
            '"accent.bg": "#6b2d5c"}}`. A pinned pair under its contrast floor is a fault.',
        ),
    },
    annotations: READS,
    answer: async (context, args) => answered((await proposals()).proposeTheme(context, args)),
  }),
  tool({
    name: 'render_screen',
    title: 'Render a screen',
    description:
      'A screen spec drawn in a real browser with the real members, under a system and ' +
      'palette, at a phone (375px) and a desktop (1440px) width: JSON, then one PNG per ' +
      'width. Or `url`: a page the project’s dev server serves, drawn light and dark. The ' +
      'JSON lists each layout fault with its element and numbers: `sideways-scroll`, ' +
      '`clipped-text`, `broken-figure`, `small-target` (under 24px beside another control), ' +
      '`cut-off`, `no-gap` (members touching), `page-edge` (no inset from the window or ' +
      'page), `stretched-control`, `blank-region` and `unseen-focus` (a focus mark missing, ' +
      'under 2px, under 3:1 or cut). Inputs not in `data` are sampled from their types; the ' +
      'answer says how each was filled. It checks the spec as `validate` does. Writes ' +
      'nothing. Needs Playwright’s Chromium, and says how to get it.',
    inputSchema: {
      spec: SPEC.optional(),
      url: z
        .string()
        .optional()
        .describe('In place of `spec`: `http://localhost:5173/`. Local hosts only.'),
      system: THEME_DOCUMENT.optional().describe(
        'A shipped system by name (`plain`, `journal`, …), or the project’s own system ' +
          'document as an object. Omitted, the project’s.',
      ),
      palette: THEME_DOCUMENT.optional().describe(
        'A shipped palette by name, or the project’s own palette document. Omitted, the ' +
          'system’s.',
      ),
      moreContrast: z
        .record(z.string(), z.unknown())
        .optional()
        .describe('The palette document an own palette’s `moreContrast` names.'),
      mode: z.enum(['light', 'dark']).optional().describe('Omitted, the system’s default mode.'),
      data: z
        .record(z.string(), z.unknown())
        .optional()
        .describe('A JSON value for each input, by name: `{"tickets": [{"id": "T-1"}]}`.'),
      empty: z
        .record(z.string(), z.unknown())
        .optional()
        .describe('Values laid over `data` for a second drawing: `{"tickets": []}`.'),
      viewports: z
        .array(z.enum(VIEWPORTS))
        .min(1)
        .optional()
        .describe('Which widths to draw. Omitted, both.'),
    },
    annotations: READS,
    answer: async (context, args) => {
      const render = await renders()
      try {
        const { answer, images } = await render.renderScreen(context, args)
        return {
          value: answer,
          images: images.map((png) => ({ data: png, mediaType: 'image/png' })),
          isError: false,
        }
      } catch (error) {
        // No browser, or no page to draw in. The message says what to run.
        if (error instanceof render.ScreenUnavailableError) return refused(error.message)
        throw error
      }
    },
  }),
  tool({
    name: 'check_project',
    title: 'Check a design project',
    description:
      'Check a design project’s folder (`project.json`, `screens/`…) as Studio reads it: ' +
      'each fault with its file, JSON path and element `id`. `ids` counts the parts with no ' +
      'id, which keep the ids they had in `previous`. Call it after each edit. Writes nothing.',
    inputSchema: {
      path: z.string().describe('The folder: relative to the project, or absolute.'),
      previous: z.string().optional().describe('The folder of the version before.'),
    },
    annotations: READS,
    answer: async (context, args) => {
      const project = await projects()
      try {
        return answered(project.checkProjectFolder(context, args))
      } catch (error) {
        if (error instanceof project.ProjectFolderError) return refused(error.message)
        throw error
      }
    },
  }),
  tool({
    name: 'open_in_studio',
    title: 'Open a theme or a screen in Studio',
    description:
      'A link that opens a theme, or one screen in it, in Studio, polymorph’s design tool. Pass ' +
      '`proposal`, or `system` and `palette`; for a `screen` they default to its design ' +
      'project’s pairing, else the project’s. It rides in the link’s fragment. An unlawful ' +
      'pair, a screen Studio refuses or a link over 32 KB is refused. Writes nothing.',
    inputSchema: {
      system: THEME_DOCUMENT.optional().describe('A shipped system by name, or a document.'),
      palette: THEME_DOCUMENT.optional().describe('Likewise. Omitted, the system’s.'),
      proposal: z.record(z.string(), z.unknown()).optional().describe('A `propose_theme` answer.'),
      screen: SPEC.optional().describe('A screen spec, its JSON text or its file’s path.'),
      blocks: z.array(z.record(z.string(), z.unknown())).optional().describe('Blocks it places.'),
    },
    annotations: READS,
    answer: async (context, args) => {
      const link = await studio()
      try {
        return answered(await link.openInStudio(context, args))
      } catch (error) {
        if (error instanceof link.StudioLinkError) return refused(error.message)
        throw error
      }
    },
  }),
  tool({
    name: 'emit_screen',
    writes: true,
    title: 'Emit a screen',
    description:
      'Compile a spec `validate` accepts to a file in the project: React or Solid TSX, a Vue ' +
      'or Svelte component, an Angular standalone component, or for an `ios` or `android` ' +
      'spec a SwiftUI or Compose screen (a model, an actions record and a stateless view; ' +
      'design/native/screen-contract.md). The framework is read as `validate` reads it, and ' +
      '`elements` is refused: HTML cannot bind a screen’s callbacks. A Swift or Gradle ' +
      'project takes only its platform’s screens. An unlawful spec writes nothing and comes ' +
      'back with its faults. A lawful one is formatted and held to every red rule before it ' +
      'is written, and it replaces only an emitted screen. State and handlers belong in a ' +
      'container that renders it. The answer names the `language` written.',
    inputSchema: {
      spec: SPEC,
      path: z
        .string()
        .describe(
          'Relative to the project: `.tsx` (React or Solid), `.vue`, `.svelte`, `.ts` ' +
            '(Angular), `.swift` (`ios`) or `.kt` (`android`).',
        ),
      framework: CODE_FRAMEWORK_ARGUMENT,
    },
    annotations: REPLACES,
    answer: async (context, args) => {
      try {
        return answered(await (await writes()).emitScreen(context, args))
      } catch (error) {
        return refusal(error)
      }
    },
  }),
  tool({
    name: 'install',
    writes: true,
    title: 'Install components and themes',
    description:
      'Run `polymorph add <items>` in the project, `get_install_plan`’s plan applied: copy ' +
      'the members’ file closure, record every file in the install manifest, add the packages ' +
      'to `package.json`, and extend the ESLint and Stylelint configs so the red rules govern ' +
      'the app. A theme also adds the pre-paint script and an import to the app entry. A file ' +
      'the project edited, or did not get from an install, is kept and named. It runs no ' +
      'package manager.',
    inputSchema: {
      items: ITEMS_ARGUMENT,
      dir: z.string().optional().describe('Where vendored source lands. Default `src/polymorph`.'),
      framework: INSTALL_FRAMEWORK_ARGUMENT,
    },
    annotations: ADDS,
    answer: async (context, args) => {
      try {
        return answered((await writes()).install(context, args))
      } catch (error) {
        return refusal(error)
      }
    },
  }),
  tool({
    name: 'save_theme',
    writes: true,
    title: 'Save a theme',
    description:
      'Write a system and a palette, as `propose_theme` returned them or edited since, to ' +
      '`<dir>/systems/<name>.json` and `<dir>/palettes/<name>.json`, once the theme engine ' +
      'admits the pair again: an unlawful pair writes nothing and comes back with the laws’ ' +
      'sentences. A file already there is reported, not replaced, unless `overwrite`. Save a ' +
      '`moreContrast` partner first. The answer lists the font packages the system needs.',
    inputSchema: {
      system: z
        .record(z.string(), z.unknown())
        .describe('A system document: name, axes, fonts, defaultPalette, defaultMode.'),
      palette: z
        .record(z.string(), z.unknown())
        .describe('A palette document: name, accentHue, neutralTint, chromaBudget.'),
      dir: z.string().optional().describe('Holds `systems/` and `palettes/`. Default `design`.'),
      overwrite: z.boolean().optional().describe('Replace a file saved under the same name.'),
    },
    annotations: REPLACES,
    answer: async (context, args) => {
      try {
        return answered((await writes()).saveTheme(context, args))
      } catch (error) {
        return refusal(error)
      }
    },
  }),
  tool({
    name: 'fix_file',
    writes: true,
    title: 'Fix a file against the red rules',
    description:
      '`fix`, applied to a file in the project where it stands, so its code never passes ' +
      'through the conversation: call it after you edit a file. It changes only what a fix ' +
      'changes and writes the file back if anything changed; a file that does not parse is ' +
      'not touched. The answer counts the reports each rule’s fixes answered and lists what is ' +
      'left, which are decisions.',
    inputSchema: {
      path: z
        .string()
        .describe(
          'Relative to the project: TypeScript or JavaScript, a `.vue` or `.svelte` component, ' +
            'an Angular `.html` template, or `.css`.',
        ),
      surface: SURFACE_ARGUMENT,
      framework: CODE_FRAMEWORK_ARGUMENT,
    },
    annotations: REPLACES,
    answer: async (context, args) => {
      try {
        return answered(await (await writes()).fixFile(context, args))
      } catch (error) {
        return refusal(error)
      }
    },
  }),
  tool({
    name: 'new_project',
    writes: true,
    title: 'Start a design project',
    description:
      'Write an empty design project into a folder: `project.json`, a system and its palette, ' +
      'no screens. The system is the folder’s own (`systems/`) or a house one. A file there is ' +
      'kept; a folder with a `project.json` is refused.',
    inputSchema: {
      path: z.string().describe('Relative to the project: `design`.'),
      system: z.string().optional().describe('Default `plain`.'),
      name: z.string().optional(),
    },
    annotations: ADDS,
    answer: async (context, args) => {
      try {
        return answered((await writes()).newProject(context, args))
      } catch (error) {
        return refusal(error)
      }
    },
  }),
]

/** A live tool's answer, or its refusal when Studio is not connected or did not answer. */
async function liveAnswer(work: (module: typeof LiveModule) => Promise<unknown>) {
  const module = await live()
  try {
    return answered(await work(module))
  } catch (error) {
    if (error instanceof module.StudioLiveError) return refused(error.message)
    throw error
  }
}

/**
 * The live tools: the agent's end of the connection to Studio (`live.ts`). They hold a
 * connection between calls, which a command that runs once cannot, so no verb does their job and
 * only a running server offers them: `createServer` with `live`, as `serveStdio` starts it.
 */
export const LIVE_TOOLS: readonly ToolEntry[] = [
  tool({
    name: 'connect_studio',
    title: 'Connect to Studio',
    description:
      'Join Studio, where the designer has a design project open. Answers a code they type in ' +
      'Studio’s “Connect an agent”. `agent` is your name for their history; `end: true` ends it.',
    inputSchema: { agent: z.string().max(40).optional(), end: z.boolean().optional() },
    annotations: CONNECTS,
    answer: (context, args) => liveAnswer((module) => module.connectStudio(context, args)),
  }),
  tool({
    name: 'get_studio_selection',
    title: 'Read what the designer selected in Studio',
    description:
      'The screen Studio shows, its file and state, and what the designer selected, by id. ' +
      '`changed` names what changed since you last read. `wait: true` answers at their next ' +
      'selection, within 50 seconds.',
    inputSchema: { wait: z.boolean().optional() },
    annotations: READS,
    answer: (context, args) => liveAnswer((module) => module.getStudioSelection(context, args)),
  }),
  tool({
    name: 'get_studio_project',
    title: 'Read the project open in Studio',
    description:
      'The project open in Studio as its folder’s JSON files, with their ids, and its ' +
      '`revision`. `paths` reads only those files.',
    inputSchema: { paths: z.array(z.string()).min(1).optional() },
    annotations: READS,
    answer: (context, args) => liveAnswer((module) => module.getStudioProject(context, args)),
  }),
  tool({
    name: 'apply_in_studio',
    title: 'Change the project in Studio',
    description:
      'Change the project in Studio. Studio checks the operations as it checks the designer’s ' +
      'and applies them as one step they can undo, or refuses all with each fault. ' +
      '`{"type": "element.setProp", "screen": "scr_…", "id": "n_…", "name": "gap", "value": 3}`; ' +
      'a new element, state or screen carries an id you make (`n_`, `st_`, `scr_` and eight ' +
      'lowercase letters or digits). `label` names the step: `Tighten the form`.',
    inputSchema: {
      operations: z.array(z.record(z.string(), z.unknown())).min(1).max(200),
      label: z.string().min(1).max(80),
    },
    annotations: CHANGES_IN_STUDIO,
    answer: (context, args) => liveAnswer((module) => module.applyInStudio(context, args)),
  }),
]

/**
 * A tool's answer as the protocol carries it: the value as text, then each
 * image in base64. The value is written as JSON with no indentation: a model
 * reads it as well either way, and indentation is a quarter of a long answer.
 */
export function encoded(answer: ToolAnswer): CallToolResult {
  return {
    ...(answer.isError ? { isError: true } : {}),
    content: [
      {
        type: 'text' as const,
        text: typeof answer.value === 'string' ? answer.value : JSON.stringify(answer.value),
      },
      ...answer.images.map((image) => ({
        type: 'image' as const,
        data: Buffer.from(image.data).toString('base64'),
        mimeType: image.mediaType,
      })),
    ],
  }
}

/**
 * The server, with no transport. `release` is the paragraph the instructions
 * end with when the project is on another release than the tools
 * (`releaseInstruction` in `@polymorph/cli`); `serveStdio` reads it from the
 * project before it starts the server, and a caller with no project passes
 * none.
 */
export function createServer(
  context: ToolContext,
  options: { release?: string; live?: boolean } = {},
): McpServer {
  const writes = context.project !== undefined
  const lives = options.live === true

  const server = new McpServer(
    { name: 'polymorph', version: context.registry.version },
    { instructions: instructionsFor(context, options.release, lives) },
  )

  // A server with no project registers no write tool, so it is exactly the
  // read-only server its annotations describe. The live tools write no file,
  // and a server that holds a connection between calls has them.
  for (const entry of [...TOOLS, ...(lives ? LIVE_TOOLS : [])]) {
    if (entry.writes && !writes) continue
    server.registerTool(
      entry.name,
      {
        title: entry.title,
        description: entry.description,
        inputSchema: entry.inputSchema,
        annotations: entry.annotations,
      },
      async (args) => encoded(await entry.answer(context, args)),
    )
  }

  return server
}

/**
 * Ends the live connection the server for `context` holds, if a live tool started one, and stops
 * its bridge. `serveStdio` calls it once the client has gone.
 */
export async function closeLive(context: ToolContext): Promise<void> {
  if (liveModule !== undefined) await (await liveModule).endConnection(context)
}

/**
 * The tools that read, in the order a session uses them.
 *
 * `propose_theme` comes last. It is the only one that answers about something
 * the system does not hold: a theme nobody has saved. Every other one describes
 * the system as shipped. It
 * is still read-only: a proposal is two JSON documents that an agent (or a
 * designer, through the studio) decides whether to save.
 */
export const READ_TOOL_NAMES = [
  'search_components',
  'get_component',
  'get_install_plan',
  'get_system_card',
  'get_theme_axes',
  'validate',
  'fix',
  'propose_theme',
  'render_screen',
  'check_project',
  'open_in_studio',
] as const

/**
 * The tools that write, each paired with the read tool whose answer it writes:
 * `validate` checks a spec and `emit_screen` compiles it, `get_install_plan`
 * plans and `install` applies, `propose_theme` proposes and `save_theme` saves,
 * `fix` rewrites code it is given and `fix_file` rewrites a file, and
 * `new_project` writes a design project that `check_project` passes.
 * Registered only when the server has a project.
 */
export const WRITE_TOOL_NAMES = [
  'emit_screen',
  'install',
  'save_theme',
  'fix_file',
  'new_project',
] as const

/** Every tool a server with a project exposes. The transcript test asserts this list. */
export const TOOL_NAMES = [...READ_TOOL_NAMES, ...WRITE_TOOL_NAMES] as const

/**
 * The live tools, which a server started with `live` adds to either list: join Studio, read what
 * the designer selected, read the project, and change it through Studio. The CLI names the same
 * list (`LIVE_TOOLS` in `@polymorph/cli`), and `verbs.test.ts` holds the two to each other.
 */
export const LIVE_TOOL_NAMES = [
  'connect_studio',
  'get_studio_selection',
  'get_studio_project',
  'apply_in_studio',
] as const
