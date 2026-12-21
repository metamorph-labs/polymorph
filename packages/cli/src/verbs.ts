import { DEFAULT_DIR, DEFAULT_SYSTEM, ELEMENTS_DIR } from './plan'

/**
 * The verbs of `polymorph`, as data, and the two functions an entry point
 * supplies so that a verb can ask the MCP tools.
 *
 * The help reads this list. So do the docs' verb table and anything else that
 * names a verb, which is why `@polymorph/cli` exports it. A verb that answers
 * through the MCP tools names them in `tools`, and a law in `packages/mcp`
 * (`verbs.test.ts`) holds the two lists to each other: every tool the server
 * registers is the job of some verb, and every tool a verb names is one the
 * server registers. The law lives there because that package may import this
 * one, and this one may not import it.
 */

/** The groups the help lists the verbs in, in the order it lists them. */
export const VERB_GROUPS = ['start', 'look up', 'check', 'write', 'themes', 'agents'] as const
export type VerbGroup = (typeof VERB_GROUPS)[number]

export interface VerbFlag {
  /** The flag without its dashes: `framework`. */
  readonly name: string
  /** What the usage calls its value (`name` in `--framework <name>`). Absent for a flag that takes none. */
  readonly value?: string
  readonly summary: string
}

export interface Verb {
  /** The words that name it: `card`, `theme propose`. */
  readonly name: string
  readonly group: VerbGroup
  /** What it does, in one line. */
  readonly summary: string
  /** The whole command line: arguments, then flags, optional ones in brackets. */
  readonly usage: string
  readonly flags: readonly VerbFlag[]
  /**
   * The MCP tools that do this verb's job. A verb that `needs` the tools calls
   * them through `cli.tools` and prints their answer. A verb the CLI answers
   * with its own code names the tool that does the same job (`add` is
   * `install`), so an agent with either finds the other.
   */
  readonly tools: readonly string[]
  /**
   * What the entry point must supply for the verb to run: the tool caller
   * (`cli.tools`), the server starter (`cli.serve`), or nothing.
   */
  readonly needs: 'tools' | 'server' | null
}

/* -------------------------------------------------------------------------- */
/* The seams an entry point supplies                                          */
/* -------------------------------------------------------------------------- */

/** A picture that comes with a tool's answer: `render_screen`'s PNGs. */
export interface ToolImage {
  readonly data: Uint8Array
  /** `image/png`. */
  readonly mediaType: string
}

/**
 * One tool's answer, as data. It is what the MCP server sends for the same
 * call, before the protocol encodes it: the server writes `value` as text (a
 * string as it is, anything else as JSON) and each image as base64.
 */
export interface ToolAnswer {
  /**
   * The answer: its JSON value, or its text where the answer is text (the
   * system card). For an error, the sentence that says why.
   */
  readonly value: unknown
  /** The pictures that follow the answer, in order. Empty for every tool but `render_screen`. */
  readonly images: readonly ToolImage[]
  /** The tool refused or failed, and `value` is its message. */
  readonly isError: boolean
}

/**
 * Calls one MCP tool by name, in this process, with the project at `cli.root`.
 * `@polymorph/mcp` exports the factory (`toolCaller`). The arguments are checked
 * against the tool's own input schema, as the server checks them. `granted` is
 * what the person at the command line allowed and no schema field carries:
 * `anyHost`, from `polymorph render --url … --any-host`.
 */
export type ToolCaller = (
  name: string,
  args: unknown,
  granted?: { anyHost?: boolean },
) => Promise<ToolAnswer>

/**
 * Starts the MCP server over this process's stdin and stdout, and resolves when
 * the client has gone and every request has its answer. `project` is the
 * absolute path the write tools write into, and absent for a read-only server.
 * `@polymorph/mcp` exports the function an entry point wraps (`serveStdio`).
 */
export type ServerStarter = (options: { project?: string }) => Promise<void>

/* -------------------------------------------------------------------------- */
/* The flags several verbs share                                              */
/* -------------------------------------------------------------------------- */

const JSON_FLAG: VerbFlag = {
  name: 'json',
  summary: 'print the tool’s JSON answer and nothing else',
}

const LOOKUP_FRAMEWORK: VerbFlag = {
  name: 'framework',
  value: 'name',
  summary:
    '`react` (default), `vue`, `svelte`, `solid`, `angular` or `elements`: leave out the ' +
    'members with no shell there',
}

const PLATFORM: VerbFlag = {
  name: 'platform',
  value: 'name',
  summary: '`web` (default), `ios` or `android`: leave out the members absent there',
}

const CODE_FRAMEWORK: VerbFlag = {
  name: 'framework',
  value: 'name',
  summary: 'the framework the code or spec is written in; omitted, the project decides',
}

const SURFACE: VerbFlag = {
  name: 'surface',
  value: 'name',
  summary: '`application` (default), a screen, or `vocabulary`, a member',
}

const INSTALL_FRAMEWORK: VerbFlag = {
  name: 'framework',
  value: 'name',
  summary:
    'the framework whose members are vendored; omitted, the one `polymorph.json` records, or ' +
    '`react`',
}

const DIR: VerbFlag = {
  name: 'dir',
  value: 'path',
  summary: `where vendored source lands (default \`${DEFAULT_DIR}\`)`,
}

/**
 * The MCP server's live tools, which join a designer's Studio to the agent: join, read what the
 * designer selected, read the project, change it through Studio. They hold a connection between
 * calls, and a verb runs once and ends, so no verb does their job. The server names the same list
 * (`LIVE_TOOL_NAMES` in `@polymorph/mcp`), and its verbs law holds the two to each other.
 */
export const LIVE_TOOLS = [
  'connect_studio',
  'get_studio_selection',
  'get_studio_project',
  'apply_in_studio',
] as const

/* -------------------------------------------------------------------------- */
/* The verbs                                                                  */
/* -------------------------------------------------------------------------- */

export const VERBS: readonly Verb[] = [
  {
    name: 'init',
    group: 'start',
    summary: 'Write a new app: packages, its own theme, rules, agent tools and a first screen.',
    usage:
      'polymorph init <dir> [--brief "<words>"] [--name <name>] [--platform <name>] ' +
      '[--framework <name>] [--system <name>] [--template <name>] [--registry <name>] ' +
      '[--dir <path>] [--id <id>] [--package <name>] [--no-install] [--dry-run] [--force]',
    flags: [
      {
        name: 'brief',
        value: 'words',
        summary:
          'the product in plain words, its colours, fonts and mood: the app wears a system and ' +
          'a palette of its own proposed from them, in place of a house pairing (asked for on a ' +
          'terminal when neither this nor `--system` is given)',
      },
      {
        name: 'name',
        value: 'name',
        summary:
          'with a brief, the product’s name, which names its system and palette (default: the ' +
          'directory’s name); for `ios` and `android`, the app’s name, a capital letter then ' +
          'letters and digits (default: the directory’s name as `MyApp`)',
      },
      {
        name: 'platform',
        value: 'name',
        summary:
          '`web` (default), `ios` or `android`: a native app written from the platform’s ' +
          'starter, which names Polymorph at this release and installs nothing',
      },
      {
        name: 'framework',
        value: 'name',
        summary: '`react` (default), `vue`, `svelte`, `solid`, `angular` or `elements`',
      },
      {
        name: 'system',
        value: 'name',
        summary:
          `the house system the app wears when it has no brief (default \`${DEFAULT_SYSTEM}\`), ` +
          'or the one a brief’s proposal starts from',
      },
      {
        name: 'template',
        value: 'name',
        summary:
          '`app`: an AppShell with two pages, its own router and a layout test, in place of ' +
          'the welcome screen, in every framework but `elements`',
      },
      {
        name: 'registry',
        value: 'name',
        summary:
          'where the app installs the packages from: `npmjs` (no `.npmrc`, no token) or ' +
          '`github` (GitHub Packages, with a token); default `npmjs` from the published ' +
          'tools, `github` from a checkout',
      },
      {
        name: 'dir',
        value: 'path',
        summary: `for \`elements\`, the static directory the page is written in (default \`${ELEMENTS_DIR.split('/')[0]}\`)`,
      },
      {
        name: 'id',
        value: 'id',
        summary:
          'for `ios`, the bundle identifier; for `android`, the application id (default ' +
          '`com.example.<name>`, a placeholder no store takes)',
      },
      {
        name: 'package',
        value: 'name',
        summary: 'for `android`, the Kotlin package and namespace (default: the application id)',
      },
      {
        name: 'no-install',
        summary: 'write the app and do not install it with the package manager that ran this',
      },
      { name: 'dry-run', summary: 'print the plan and write nothing' },
      {
        name: 'force',
        summary:
          'with `elements`, write the page with no build inside a project a server renders ' +
          '(Astro, Next.js, Nuxt, SolidStart, Angular SSR, SvelteKit), which is refused without it',
      },
    ],
    tools: [],
    needs: null,
  },
  {
    name: 'project new',
    group: 'start',
    summary: 'Write an empty design project into a folder: one system and its palette, no screens.',
    usage: 'polymorph project new <folder> [--system <name>] [--name <name>] [--json]',
    flags: [
      {
        name: 'system',
        value: 'name',
        summary:
          'a system the folder’s `systems/` holds, or a house system (default `plain`); its ' +
          'default palette comes with it',
      },
      {
        name: 'name',
        value: 'name',
        summary: 'the project’s name, as a person reads it (default the directory’s name)',
      },
      JSON_FLAG,
    ],
    tools: ['new_project'],
    needs: 'tools',
  },
  {
    name: 'card',
    group: 'look up',
    summary: 'Print the system card: every member, the tokens, the red rules and the ladder.',
    usage:
      'polymorph card [--framework <name>] [--platform <name>] [--runtime] [--members <list>] ' +
      '[--addresses <policy>] [--json]',
    flags: [
      {
        name: 'framework',
        value: 'name',
        summary:
          '`react` (default), `vue`, `svelte`, `solid`, `angular` or `elements`: the card ' +
          'for an app in that framework; with `--runtime`, `react` or `elements`',
      },
      { ...PLATFORM, summary: '`web` (default), `ios` or `android`: the card for that platform' },
      {
        name: 'runtime',
        summary:
          'print the run-time card a product puts in its model’s system prompt instead, and its ' +
          'length in characters on stderr',
      },
      {
        name: 'members',
        value: 'list',
        summary:
          'with `--runtime`, the members the product allows, comma-separated; omitted, the ' +
          'framework’s default',
      },
      {
        name: 'addresses',
        value: 'policy',
        summary:
          'with `--runtime`, `allowed` (default) or `refused`: a product that shows no link and ' +
          'loads no picture a model chose',
      },
      JSON_FLAG,
    ],
    tools: ['get_system_card'],
    needs: 'tools',
  },
  {
    name: 'search',
    group: 'look up',
    summary: 'Find members by name, purpose, prop or variant; with no query, list them all.',
    usage:
      'polymorph search [query] [--tier <tier>] [--origin <origin>] [--framework <name>] ' +
      '[--platform <name>] [--limit <n>] [--json]',
    flags: [
      { name: 'tier', value: 'tier', summary: 'only the members of one tier: `controls`, …' },
      {
        name: 'origin',
        value: 'origin',
        summary: '`installed` (in the foundation package) or `vendored` (copied by `add`)',
      },
      LOOKUP_FRAMEWORK,
      PLATFORM,
      { name: 'limit', value: 'n', summary: 'at most this many hits' },
      JSON_FLAG,
    ],
    tools: ['search_components'],
    needs: 'tools',
  },
  {
    name: 'component',
    group: 'look up',
    summary:
      'Print a member, or several: its props, its lawful cells, its states and what it depends on.',
    usage: 'polymorph component <name...> [--framework <name>] [--source] [--full] [--json]',
    flags: [
      {
        name: 'framework',
        value: 'name',
        summary: 'read the member as that framework does; the project’s, or react, when omitted',
      },
      { name: 'source', summary: 'add the member’s source, stylesheet and states fixture' },
      {
        name: 'full',
        summary: 'print the registry’s whole entry, every framework and the repository’s paths',
      },
      JSON_FLAG,
    ],
    tools: ['get_component'],
    needs: 'tools',
  },
  {
    name: 'axes',
    group: 'look up',
    summary:
      'Print the theme axes, the systems and palettes, the colour roles and the scales. A system’s `overrides` are not listed: `theme schema system` prints them.',
    usage: 'polymorph axes [--properties] [--values] [--json]',
    flags: [
      { name: 'properties', summary: 'add every `--pm-*` property a theme emits' },
      { name: 'values', summary: 'add each system’s token values with its default palette' },
      JSON_FLAG,
    ],
    tools: ['get_theme_axes'],
    needs: 'tools',
  },
  {
    name: 'plan',
    group: 'look up',
    summary: 'Print what `add` would copy and install, and write nothing.',
    usage: 'polymorph plan <item...> [--dir <path>] [--framework <name>] [--json]',
    flags: [DIR, INSTALL_FRAMEWORK, JSON_FLAG],
    tools: ['get_install_plan'],
    needs: 'tools',
  },
  {
    name: 'validate',
    group: 'check',
    summary: 'Check code against the red rules, or a screen spec against the vocabulary.',
    usage:
      'polymorph validate <file...|-> [--filename <name>] [--surface <name>] ' +
      '[--framework <name>] [--json]',
    flags: [
      {
        name: 'filename',
        value: 'name',
        summary: 'with `-`, the name the text read from stdin is checked as',
      },
      SURFACE,
      CODE_FRAMEWORK,
      JSON_FLAG,
    ],
    tools: ['validate'],
    needs: 'tools',
  },
  {
    name: 'check',
    group: 'check',
    summary: 'Run the red rules over directories and files, with no lint config.',
    usage: 'polymorph check [path...] [--framework <name>] [--json]',
    flags: [
      {
        name: 'framework',
        value: 'name',
        summary: 'read every file in this framework instead of inferring each file’s',
      },
      { name: 'json', summary: 'print the report as JSON' },
    ],
    tools: [],
    needs: null,
  },
  {
    name: 'render',
    group: 'check',
    summary:
      'Draw a screen spec, or a page the dev server serves, in a browser, and report its layout ' +
      'faults beside the pictures.',
    usage:
      'polymorph render [spec.json] [--url <address>] [--any-host] [--system <name|file>] ' +
      '[--palette <name|file>] [--mode <mode>] [--data <file>] [--empty <file>] ' +
      '[--viewports <list>] [--out <dir>] [--json]',
    flags: [
      {
        name: 'url',
        value: 'address',
        summary:
          'a page the project’s dev server serves (`http://localhost:5173/settings`), drawn ' +
          'light and dark in place of a spec',
      },
      {
        name: 'any-host',
        summary: 'let `--url` name a host other than this machine',
      },
      {
        name: 'system',
        value: 'name|file',
        summary:
          'a shipped system (`plain`, `journal`, …), or the path of the app’s own; omitted, the ' +
          'pairing the project’s Vite config or polymorph.json names',
      },
      {
        name: 'palette',
        value: 'name|file',
        summary: 'a shipped palette, or the path of the app’s own; omitted, the system’s',
      },
      {
        name: 'mode',
        value: 'mode',
        summary: '`light` or `dark`; omitted, the system’s default, or both for `--url`',
      },
      {
        name: 'data',
        value: 'file',
        summary: 'a JSON file with a value for each input: the populated screen',
      },
      {
        name: 'empty',
        value: 'file',
        summary: 'a JSON file laid over `--data` for a second drawing: the empty screen',
      },
      {
        name: 'viewports',
        value: 'list',
        summary: '`phone`, `desktop` or `phone,desktop` (default both)',
      },
      {
        name: 'out',
        value: 'dir',
        summary:
          'where the pictures are written (default `<spec>.render/` beside the spec, or ' +
          '`polymorph-render/<host>-<port>-<path>/` for `--url`)',
      },
      JSON_FLAG,
    ],
    tools: ['render_screen'],
    needs: 'tools',
  },
  {
    name: 'project check',
    group: 'check',
    summary:
      'Check a design project’s folder as Studio reads it, and print each fault with its file ' +
      'and JSON path.',
    usage: 'polymorph project check <folder> [--previous <folder>] [--json]',
    flags: [
      {
        name: 'previous',
        value: 'folder',
        summary:
          'the folder of the version before, from which a screen or block that lost its ids ' +
          'takes them back',
      },
      JSON_FLAG,
    ],
    tools: ['check_project'],
    needs: 'tools',
  },
  {
    name: 'diff',
    group: 'check',
    summary: 'List what you have changed in an install, and what has changed upstream.',
    usage: 'polymorph diff',
    flags: [],
    tools: [],
    needs: null,
  },
  {
    name: 'add',
    group: 'write',
    summary: 'Vendor members and themes, and extend the lint configs with the red rules.',
    usage: 'polymorph add <item...> [--dir <path>] [--framework <name>] [--force] [--dry-run]',
    flags: [
      DIR,
      INSTALL_FRAMEWORK,
      { name: 'force', summary: 'overwrite files you have edited' },
      { name: 'dry-run', summary: 'print the plan and write nothing' },
    ],
    tools: ['install'],
    needs: null,
  },
  {
    name: 'update',
    group: 'write',
    summary: 'Vendor again the files you have not edited, and keep the ones you have.',
    usage: 'polymorph update [--force]',
    flags: [{ name: 'force', summary: 'take upstream’s copy of files you have edited' }],
    tools: [],
    needs: null,
  },
  {
    name: 'prerender',
    group: 'write',
    summary: 'Render a page’s poly-* elements into it, so it reads before polymorph.js runs.',
    usage: 'polymorph prerender <page.html...> [--out <dir> | --write] [--dry-run]',
    flags: [
      {
        name: 'out',
        value: 'dir',
        summary: 'write each page into this directory, at its path from here',
      },
      { name: 'write', summary: 'write each page over itself' },
      { name: 'dry-run', summary: 'report each page, and write and print none' },
    ],
    tools: [],
    needs: null,
  },
  {
    name: 'fix',
    group: 'write',
    summary: 'Rewrite what has exactly one lawful rewrite in a file, and report the rest.',
    usage:
      'polymorph fix <file|-> [--dry-run] [--filename <name>] [--surface <name>] ' +
      '[--framework <name>] [--json]',
    flags: [
      { name: 'dry-run', summary: 'print the fixed code and write nothing' },
      {
        name: 'filename',
        value: 'name',
        summary: 'with `-`, the name the text read from stdin is fixed as',
      },
      SURFACE,
      CODE_FRAMEWORK,
      JSON_FLAG,
    ],
    tools: ['fix_file', 'fix'],
    needs: 'tools',
  },
  {
    name: 'emit',
    group: 'write',
    summary: 'Compile a screen spec to a file in the project, checked against the red rules.',
    usage: 'polymorph emit <spec.json> <out> [--framework <name>] [--json]',
    flags: [
      {
        name: 'framework',
        value: 'name',
        summary: 'the framework to emit for; omitted, the path’s extension and the project decide',
      },
      JSON_FLAG,
    ],
    tools: ['emit_screen'],
    needs: 'tools',
  },
  {
    name: 'theme propose',
    group: 'themes',
    summary: 'Turn plain words into a checked system and palette, and save them with `--save`.',
    usage:
      'polymorph theme propose "<intent>" [--name <name>] [--based-on <system>/<palette>] ' +
      '[--pins <file>] [--save] [--dir <path>] [--overwrite] [--json]',
    flags: [
      {
        name: 'name',
        value: 'name',
        summary:
          'the product’s name, which the system and the palette take (default: a name the intent ' +
          'gives, as "for Classmates", or the starting system’s name and the first two words)',
      },
      {
        name: 'based-on',
        value: 'system>/<palette',
        summary:
          'the shipped system and palette to start from; either half may be left out (default: ' +
          'the house system the words move least)',
      },
      {
        name: 'pins',
        value: 'file',
        summary:
          'a JSON file of a brand’s exact colours per mode, as a palette’s `pins`; they are kept as given',
      },
      { name: 'save', summary: 'write the two documents into the project' },
      {
        name: 'dir',
        value: 'path',
        summary:
          'with `--save`, the directory holding `systems/` and `palettes/` (the tool’s default is `design`)',
      },
      { name: 'overwrite', summary: 'with `--save`, replace files already saved under the names' },
      JSON_FLAG,
    ],
    tools: ['propose_theme', 'save_theme'],
    needs: 'tools',
  },
  {
    name: 'theme link',
    group: 'themes',
    summary:
      'Print a link that opens a system and a palette in Studio, for a designer to see on every ' +
      'member and change.',
    usage: 'polymorph theme link [<system>] [<palette>] [--proposal <file>] [--json]',
    flags: [
      {
        name: 'proposal',
        value: 'file',
        summary:
          'a JSON file `theme propose --json` printed, in place of a system and a palette; each ' +
          'of those is a shipped one by name or the path of a JSON document',
      },
      JSON_FLAG,
    ],
    tools: ['open_in_studio'],
    needs: 'tools',
  },
  {
    name: 'screen link',
    group: 'themes',
    summary:
      'Print a link that opens one screen, with its blocks, in Studio, in the system and palette ' +
      'it is drawn in.',
    usage:
      'polymorph screen link <spec.json> [--system <name|file>] [--palette <name|file>] ' +
      '[--blocks <file>] [--proposal <file>] [--json]',
    flags: [
      {
        name: 'system',
        value: 'name|file',
        summary:
          'a shipped system, or the path of a JSON document; omitted, the pairing the screen ' +
          'wears in its design project, else the project’s own',
      },
      {
        name: 'palette',
        value: 'name|file',
        summary: 'a shipped palette, or the path of a JSON document; omitted, the system’s',
      },
      {
        name: 'blocks',
        value: 'file',
        summary:
          'a JSON file of the blocks the spec places, as a list; a screen of a design project ' +
          'brings its own',
      },
      {
        name: 'proposal',
        value: 'file',
        summary: 'a JSON file `theme propose --json` printed, in place of a system and a palette',
      },
      JSON_FLAG,
    ],
    tools: ['open_in_studio'],
    needs: 'tools',
  },
  {
    name: 'theme validate',
    group: 'themes',
    summary: 'Check a system and a palette you wrote against the laws.',
    usage: 'polymorph theme validate <system.json> <palette.json> [partner.json]',
    flags: [],
    tools: [],
    needs: null,
  },
  {
    name: 'theme emit',
    group: 'themes',
    summary: 'Print the stylesheet a system and a palette you wrote emit, for handoff.',
    usage:
      'polymorph theme emit <system.json> <palette.json> [partner.json] [--out <file>] [--lint]',
    flags: [
      { name: 'out', value: 'file', summary: 'write the sheet to a file' },
      {
        name: 'lint',
        summary:
          'write the theme’s token values into polymorph.eslint.mjs and polymorph.stylelint.mjs',
      },
    ],
    tools: [],
    needs: null,
  },
  {
    name: 'theme schema',
    group: 'themes',
    summary: 'Print the JSON Schema of a system or a palette document, for an editor.',
    usage: 'polymorph theme schema <system|palette> [--out <file>]',
    flags: [{ name: 'out', value: 'file', summary: 'write the schema to a file' }],
    tools: [],
    needs: null,
  },
  {
    name: 'theme hue',
    group: 'themes',
    summary:
      'Print a colour’s OKLCH lightness, chroma and hue, and the accentHue it gives a palette.',
    usage: 'polymorph theme hue <colour> [--json]',
    flags: [{ name: 'json', summary: 'print the reading as JSON' }],
    tools: [],
    needs: null,
  },
  {
    name: 'icons',
    group: 'themes',
    summary:
      'Check a brand’s icon declaration, and write the module that registers it with `--out`.',
    usage: 'polymorph icons <declaration.json> [--out <file>] [--format <ts|js>] [--from <module>]',
    flags: [
      {
        name: 'out',
        value: 'file',
        summary: 'write the module that registers the drawings, for an app without the Vite plugin',
      },
      {
        name: 'format',
        value: 'ts|js',
        summary:
          '`ts`, with the types that make each own name an icon role, or `js` for a page with no ' +
          'build; omitted, the extension of `--out` decides',
      },
      {
        name: 'from',
        value: 'module',
        summary:
          'where the module imports `defineIcons` from: `@polymorph/engine` for `ts`, ' +
          '`./polymorph.js` for `js`',
      },
    ],
    tools: [],
    needs: null,
  },
  {
    name: 'mcp',
    group: 'agents',
    summary: 'Start the MCP server over stdio, for an agent’s client.',
    usage: 'polymorph mcp [--project <path>] [--read-only]',
    flags: [
      {
        name: 'project',
        value: 'path',
        summary: 'the repository the write tools write into (default this directory)',
      },
      { name: 'read-only', summary: 'start with no project, and so with no write tool' },
    ],
    tools: [],
    needs: 'server',
  },
  {
    name: 'agents',
    group: 'agents',
    summary:
      'Write the files a coding agent reads: AGENTS.md, the skills, the MCP entries, the card.',
    usage:
      'polymorph agents [--harness <list>] [--remove <list>] [--framework <name>] [--native] ' +
      '[--no-claude-skills] [--force] [--dry-run]',
    flags: [
      {
        name: 'harness',
        value: 'list',
        summary:
          '`claude`, `codex`, `cursor`, `generic` or `all`, comma-separated; omitted, the ones ' +
          'written before, or `claude,codex,cursor`',
      },
      {
        name: 'remove',
        value: 'list',
        summary:
          'stop writing for these harnesses, and remove the files they alone read that nobody ' +
          'edited',
      },
      {
        name: 'framework',
        value: 'name',
        summary:
          'the framework the texts and the card are for; omitted, the one written before, or the ' +
          'project’s',
      },
      {
        name: 'native',
        summary:
          'write the SwiftUI and Compose skill too, which a project with no iOS or Android app ' +
          'leaves out',
      },
      {
        name: 'no-claude-skills',
        summary:
          'write no `.claude/skills/`, for a project whose people have the Claude Code plugin, ' +
          'and remember that for every later run',
      },
      {
        name: 'force',
        summary: 'overwrite agent files you have edited, and files a newer release wrote',
      },
      { name: 'dry-run', summary: 'print what would be written and write nothing' },
    ],
    tools: [],
    needs: null,
  },
]

/**
 * The verb a command line names, or `undefined`. A verb of two words
 * (`theme propose`) is named by its first two positional words.
 */
export function verbNamed(command: string | undefined, next: string | undefined): Verb | undefined {
  if (command === undefined) return undefined
  return (
    VERBS.find((verb) => verb.name === `${command} ${next ?? ''}`.trimEnd()) ??
    VERBS.find((verb) => verb.name === command)
  )
}

/** The usage up to its first flag: `polymorph check [path...]`. */
export const synopsis = (verb: Verb): string => verb.usage.split(/ \[?--/)[0] as string

/** A verb's own help: its usage, what it does, its flags, and the tools of the same job. */
export function verbHelp(verb: Verb): string {
  const flags = verb.flags.map((flag) => ({
    written: `--${flag.name}${flag.value === undefined ? '' : ` <${flag.value}>`}`,
    summary: flag.summary,
  }))
  const width = Math.max(0, ...flags.map((flag) => flag.written.length))
  const lines = [`usage: ${verb.usage}`, '', verb.summary]
  if (flags.length > 0) {
    lines.push('', ...flags.map((flag) => `  ${flag.written.padEnd(width)}  ${flag.summary}`))
  }
  if (verb.tools.length > 0) {
    const tools = verb.tools.map((tool) => `\`${tool}\``)
    lines.push(
      '',
      tools.length === 1
        ? `The MCP tool ${tools[0]} does the same job and gives the same answer.`
        : `The MCP tools ${tools.join(' and ')} do the same job and give the same answers.`,
    )
  }
  return lines.join('\n')
}
