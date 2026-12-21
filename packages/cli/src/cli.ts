import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { FRAMEWORKS, type Framework, type Registry } from '@polymorph/registry'
import { movedFiles } from '@polymorph/rules/moved'

import {
  AGENT_RECORD,
  agentLines,
  AgentRecordError,
  applyAgents,
  DEFAULT_HARNESSES,
  harnessNames,
  HarnessError,
  orderHarnesses,
  claudePlugin,
  claudeSkillsOf,
  planAgents,
  projectFramework,
  projectChecks,
  projectLint,
  projectManager,
  projectNative,
  readAgentRecord,
  readHarnesses,
} from './agents'
import { applyPlan } from './apply'
import { check, CheckError, checkLines, type Verify } from './check'
import { addElements, NoBuildFilesError, updateElements, type ElementsResult } from './elements'
import { FlagError, readFlags, verbIn } from './flags'
import { iconsCommand } from './icons'
import {
  checkoutHolding,
  initAsking,
  initCommand,
  InitError,
  packageManagerOf,
  TOOLS_NAME,
  toolsOf,
  type InitPrograms,
  type Origin,
} from './init'
import { readManifest } from './manifest'
import { OwnThemeError, ownThemes } from './own-themes'
import { planInstall, EscapingDirError, UnknownItemError, type InstallPlan } from './plan'
import { PatchError } from './patch'
import { newerRelease, releaseNote } from './project-release'
import {
  loadPrerenderer,
  planPages,
  PrerenderCollisionError,
  PrerendererMissingError,
  prerenderPages,
  type Prerender,
  type PrerenderTarget,
} from './prerender'
import {
  FrameworkMismatchError,
  installFramework,
  KNOWN_FRAMEWORKS,
  UnknownFrameworkError,
  UnshippedMemberError,
} from './vue'
import { planHeadLines, planLines, row, writesNothing } from './readings'
import { diffInstall, updateInstall, type FileState } from './status'
import { themeCommand } from './theme'
import { runToolVerb } from './tool-verbs'
import {
  synopsis,
  VERB_GROUPS,
  verbHelp,
  verbNamed,
  VERBS,
  type ServerStarter,
  type ToolCaller,
  type Verb,
} from './verbs'

/**
 * `polymorph`, the command surface.
 *
 * A thin front over the registry. It turns what the registry says into files
 * on disk and lines on a terminal, and computes nothing the registry does not
 * already know. `thin-front.test.ts` enforces this: the package may not open
 * the vocabulary, read `design/`, or link the TypeScript compiler.
 *
 * Arguments are parsed by hand on purpose. The grammar is a few verbs and a
 * few flags. A parser library would be more code than the grammar it parses, and
 * every new dependency has to justify itself.
 *
 * The verbs that ask the MCP tools (`card`, `validate`, `render` and the
 * rest) are in `tool-verbs.ts`, and every verb is listed as data in
 * `verbs.ts`. This package cannot load the tools: `@polymorph/mcp` depends on
 * it. So the entry point supplies them (`tools`), and the server for `mcp`
 * (`serve`), as it supplies the registry.
 */

export interface Cli {
  /** Where the consumer's repository is. */
  root: string
  /** Where this repository is. It is the source an install copies from. */
  source: string
  registry: Registry
  out: (line: string) => void
  /**
   * The MCP server and the screen emitter `init` wires a new app to, as
   * commands. The entry point names them, as it resolves `source`: a checkout's
   * by their paths, the published tools' by `npx`. Only `init` reads them.
   */
  programs?: InitPrograms
  /**
   * Where this CLI runs from: a checkout (the default) or the published tools.
   * What `init` writes for an agent, and where it installs from by default,
   * depend on it.
   */
  origin?: Origin
  /**
   * Calls one MCP tool by name in this process, with the project at `root`:
   * `toolCaller` from `@polymorph/mcp`. Every verb that asks a tool calls it,
   * and refuses with one line when the entry point did not supply it.
   */
  tools?: ToolCaller
  /** Starts the MCP server over stdio, for `polymorph mcp`: `serveStdio` from `@polymorph/mcp`. */
  serve?: ServerStarter
  /**
   * Where a verb writes what is not its answer when its answer is the whole of
   * stdout: the report of `fix --dry-run`, whose stdout is the fixed code, and
   * a refusal of `mcp`, whose stdout is the protocol. The entry point passes
   * stderr. Without it, those lines go to `out`.
   */
  err?: (line: string) => void
  /** Reads all of stdin, for a verb given `-`. Without it, this process's stdin is read. */
  input?: () => Promise<string>
  /**
   * Asks the person at the terminal one question and resolves to the line they type. The entry
   * point passes it only when stdin and stdout are a terminal, so without it the command asks
   * nothing: `init` with no brief keeps a house pairing and says how to write the product's own.
   */
  prompt?: (question: string) => Promise<string>
  /**
   * The user's home directory, where Claude Code keeps the plugins it has installed. `agents`
   * reads it to leave out the skills the plugin already gives. The entry point passes it; without
   * it, nothing outside the project is read.
   */
  home?: string
}

export interface Outcome {
  code: number
}

/**
 * The verbs, each group under its name, with the usage up to the first flag.
 * A usage wider than the column puts its summary on the next line.
 */
function verbList(): string {
  const column = 34
  const line = (usage: string, summary: string) =>
    usage.length > column
      ? `  ${usage}\n  ${''.padEnd(column)}  ${summary}`
      : `  ${usage.padEnd(column)}  ${summary}`
  return VERB_GROUPS.map((group) =>
    [
      `${group.charAt(0).toUpperCase()}${group.slice(1)}`,
      ...VERBS.filter((verb) => verb.group === group).map((verb) =>
        line(synopsis(verb), verb.summary),
      ),
    ].join('\n'),
  ).join('\n\n')
}

const USAGE = `polymorph — the vocabulary, its red rules and its agent tools, in your repository

${verbList()}

\`polymorph <verb> --help\` prints a verb's flags. A verb that asks the MCP
tools gives the answer the tool of the same job gives: \`--json\` prints that
answer as JSON and nothing else, and without it the verb prints a plain
reading. Exit codes: 0 when the answer is clean, 1 when it reports violations,
faults or a refusal, 2 when the command line cannot be read.

Items are component names (\`button\`, \`date-picker\`), the exception
ladder's primitives (\`bespoke\`, \`third-party\`, \`density-scope\`,
\`tone-scope\`), themes (\`theme:pastel\` — a system, the palette it declares,
and its fonts) or a palette on its own (\`palette:orchid\`), which any
installed system can wear.

\`polymorph theme\` takes your own two JSON documents by path instead — the
same engine, the same laws, no catalogue: \`validate\` is the report,
\`emit\` the sheet (--out file.css), \`schema\` the editor contract. \`hue\`
reads a colour such as "#1F4FD8" in OKLCH, for a palette's accentHue. A
brand's exact colours are the palette's \`pins\`, per mode: the page, the
surfaces, the text, the borders and the accent (\`theme propose --pins\`).

\`polymorph icons\` checks a brand's icon declaration, the JSON document that
names an SVG file for each house role it draws and each icon of its own, and
with \`--out\` writes the module that registers them: TypeScript for an app
the Vite plugin does not build, or JavaScript (\`--format js\`) for a page with
no build, which imports \`defineIcons\` from its \`polymorph.js\`.

\`polymorph project\` reads and starts a design project: the folder of JSON
Studio opens, with \`project.json\`, \`systems/\`, \`palettes/\`, \`screens/\`,
\`blocks/\`, \`assets/\`, \`canvas.json\` and \`comments.json\`. \`check\` prints
each fault as \`<file> <JSON path>: <sentence>\` and exits 1 on one; \`new\`
writes an empty project with one system and its palette.

\`polymorph screen link\` prints a link that opens one screen in Studio, with
the blocks it places, in the system and palette named, else the pairing it
wears in its design project, else the project's own.

\`polymorph check\` reads each .ts, .tsx, .vue, .svelte, .html and .css file it
is named, and every one below each directory it is named (default: here), as
application code, outside the vendored directory, and prints each violation
with the rungs that answer it. Where polymorph.json has a \`moved\` list, the
files of an app that moves to polymorph a screen at a time, it reads only
those. It exits 1 on any violation and writes nothing.

\`polymorph prerender\` writes the rendering of each poly-* element a page
holds into the page, so it reads at its final layout before polymorph.js
runs; each element renders in place once it does. One page is printed, with
the report on stderr; \`--write\` writes each page over itself and \`--out\`
into a directory, and \`--dry-run\` reports each page and writes none. It
refuses two pages \`--out\` would write to one file. It reports each element
it leaves as written, and exits 1 on a tag no element defines or an attribute
its prop cannot read.

\`polymorph init\` writes a new app into an empty directory: the packages as
npm aliases, the Vite theme plugin with a catalogue system, the red rules, an
MCP config, a system card and a first screen (\`--template app\`: a starter with
an AppShell, two pages, a router and a layout test). Then it installs them with
the package manager that ran it. From npmjs.com that needs nothing more; from
GitHub Packages (\`--registry github\`) it writes an \`.npmrc\` and installs
with a token from NODE_AUTH_TOKEN or \`gh auth token\`.
With \`--framework elements\` it writes a page with no build instead: the
files the page loads the elements from, copied into its static directory, a
theme sheet, an example page, an MCP config and a system card. \`add\`
installs no element by name, because the page loads every one;
\`add theme:<system>\` writes the theme sheet again, and \`update\` copies
the files again. Inside a project a server renders (Astro, Next.js, Nuxt,
SolidStart, Angular SSR, SvelteKit) it is refused, because the elements
render only in the browser: such a project uses the members of the framework
its host renders, which \`init\` picks when no \`--framework\` is named.
\`--force\` writes the page all the same.
With \`--platform ios\` or \`--platform android\` it writes a native app from
the platform's starter, with the app's name (\`--name\`), identifier (\`--id\`)
and, on Android, Kotlin package (\`--package\`), and Polymorph named at this
release: by URL in \`Package.swift\`, or by its JitPack coordinates.
`

/** Whether a command line asks for help. A verb's own `--help` prints its usage and flags. */
const HELP = new Set(['--help', '-h'])

/**
 * The verbs that say nothing of the project's release: `init` writes a new app at the tools'
 * release, `update` moves the project to it and `diff` names both releases itself, and `mcp`'s
 * server says it in its instructions.
 */
const UNNOTED = new Set(['init', 'update', 'diff', 'mcp'])

/**
 * The entry point: every command. `check` and the verbs that ask the tools are
 * asynchronous, because Stylelint's API and the tools are, so they are
 * answered here; every other command is `run`'s.
 *
 * `verify` is `@polymorph/rules/verify`'s, loaded only when `check` runs, so
 * the other commands never load ESLint or Stylelint. A caller may pass its own.
 */
export async function main(cli: Cli, argv: string[], verify?: Verify): Promise<Outcome> {
  const verb = verbIn(argv)
  if (verb !== undefined && argv.some((argument) => HELP.has(argument))) {
    cli.out(verbHelp(verb))
    return { code: 0 }
  }
  // A project on another release than these tools is told so on stderr, beside the answer and
  // never in it, so an entry point that gives no stderr gets no line.
  if (verb !== undefined && cli.err !== undefined && !UNNOTED.has(verb.name)) {
    const note = releaseNote(cli.root, cli.registry.version, argv)
    if (note !== null) cli.err(note)
  }
  if (verb !== undefined && verb.needs !== null) return runToolVerb(cli, verb, argv)
  // `init` may ask the tools for a theme proposed from a brief, and the person for the brief.
  if (verb?.name === 'init') {
    const parsed = parse(argv)
    if (!('flags' in parsed)) return refuse(cli, parsed)
    const [, ...items] = parsed.rest
    try {
      return await initAsking(cli, items, parsed.flags)
    } catch (error) {
      if (!reported(error)) throw error
      cli.out(error.message)
      return { code: 1 }
    }
  }
  if (verb?.name !== 'check' && verb?.name !== 'prerender') return run(cli, argv)

  const parsed = parse(argv)
  if (!('flags' in parsed)) return refuse(cli, parsed)
  const [, ...items] = parsed.rest
  const { flags } = parsed
  if (verb.name === 'prerender') return prerenderCommand(cli, verb, items, flags)
  try {
    return await checkCommand(cli, items, flags, verify)
  } catch (error) {
    if (
      error instanceof CheckError ||
      error instanceof EscapingDirError ||
      error instanceof UnknownFrameworkError
    ) {
      cli.out(error.message)
      return { code: 1 }
    }
    throw error
  }
}

export function run(cli: Cli, argv: string[]): Outcome {
  const verb = verbIn(argv)
  if (verb !== undefined && argv.some((argument) => HELP.has(argument))) {
    cli.out(verbHelp(verb))
    return { code: 0 }
  }
  const parsed = parse(argv)
  if (!('flags' in parsed)) return refuse(cli, parsed)
  const { flags, rest } = parsed
  const [command, ...items] = rest

  try {
    switch (command) {
      case 'init':
        return initCommand(cli, items, flags)
      case 'add':
        return add(cli, items, flags)
      case 'diff':
        return diff(cli)
      case 'update':
        return update(cli, flags)
      case 'theme':
        return themeCommand(cli, items, flags)
      case 'icons':
        return iconsCommand(cli, items, flags)
      case 'agents':
        return agents(cli, items, flags)
      case 'check':
        // Linting is asynchronous and this function is not; `main` runs it.
        cli.out('polymorph check runs through `main`, which waits for the linters')
        return { code: 1 }
      case 'prerender':
        cli.out('polymorph prerender runs through `main`, which waits for the prerenderer')
        return { code: 1 }
      case 'card':
      case 'search':
      case 'component':
      case 'axes':
      case 'plan':
      case 'validate':
      case 'fix':
      case 'emit':
      case 'render':
      case 'mcp':
        // The tools answer asynchronously and this function is not; `main` runs them.
        cli.out(`polymorph ${command} runs through \`main\`, which waits for the tools`)
        return { code: 1 }
      case 'project':
        return wordsCommand(cli, 'project', items, 'a design project’s folder, as Studio reads it')
      case 'screen':
        return wordsCommand(cli, 'screen', items, 'a screen, handed to a designer in Studio')
      case undefined:
      case 'help':
      case '--help':
      case '-h':
        cli.out(USAGE)
        return { code: command === undefined ? 1 : 0 }
      default:
        cli.out(`polymorph: no such command "${command}"\n\n${USAGE}`)
        return { code: 2 }
    }
  } catch (error) {
    if (!reported(error)) throw error
    cli.out(error.message)
    return { code: 1 }
  }
}

/**
 * `polymorph project` or `polymorph screen` with no verb, or one it does not have: the command's
 * verbs, which ask the tools and so run through `main`.
 */
function wordsCommand(cli: Cli, command: string, items: string[], title: string): Outcome {
  const [word] = items
  const verbs = VERBS.filter((verb) => verb.name.startsWith(`${command} `))
  if (word !== undefined && verbs.some((verb) => verb.name === `${command} ${word}`)) {
    cli.out(`polymorph ${command} ${word} runs through \`main\`, which waits for the tools`)
    return { code: 1 }
  }
  cli.out(
    [
      ...(word === undefined ? [] : [`polymorph ${command}: no such verb "${word}"`, '']),
      `polymorph ${command} — ${title}`,
      '',
      ...verbs.map((verb) => `  ${verb.usage}`),
    ].join('\n'),
  )
  return { code: 2 }
}

/** An error a command reports as its message and exit code 1, rather than as a crash. */
function reported(error: unknown): error is Error {
  return (
    error instanceof UnknownItemError ||
    error instanceof EscapingDirError ||
    error instanceof PatchError ||
    error instanceof InitError ||
    error instanceof UnshippedMemberError ||
    error instanceof FrameworkMismatchError ||
    error instanceof UnknownFrameworkError ||
    error instanceof NoBuildFilesError ||
    error instanceof AgentRecordError ||
    error instanceof OwnThemeError
  )
}

interface Flags {
  platform?: string
  brief?: string
  name?: string
  id?: string
  package?: string
  dir?: string
  out?: string
  format?: string
  from?: string
  system?: string
  template?: string
  framework?: string
  registry?: string
  harness?: string
  remove?: string
  install: boolean
  force: boolean
  dryRun: boolean
  json: boolean
  lint: boolean
  native: boolean
  write: boolean
  noClaudeSkills: boolean
}

/** The flags `Flags` holds a value for, by the name a command line gives them. */
const VALUE_FLAGS = {
  platform: 'platform',
  brief: 'brief',
  name: 'name',
  id: 'id',
  package: 'package',
  dir: 'dir',
  out: 'out',
  format: 'format',
  from: 'from',
  system: 'system',
  template: 'template',
  framework: 'framework',
  registry: 'registry',
  harness: 'harness',
  remove: 'remove',
} as const satisfies Record<string, keyof Flags>

/** The flags that take no value, by the name a command line gives them, and what each sets. */
const SWITCH_FLAGS = {
  force: (flags) => (flags.force = true),
  json: (flags) => (flags.json = true),
  'dry-run': (flags) => (flags.dryRun = true),
  lint: (flags) => (flags.lint = true),
  native: (flags) => (flags.native = true),
  write: (flags) => (flags.write = true),
  'no-claude-skills': (flags) => (flags.noClaudeSkills = true),
  'no-install': (flags) => (flags.install = false),
} as const satisfies Record<string, (flags: Flags) => void>

/**
 * Every flag this module reads, so the table test (`flags.test.ts`) can hold
 * each flag a verb `run` answers declares to one it reads.
 */
export const READ_FLAGS: readonly string[] = [
  ...Object.keys(VALUE_FLAGS),
  ...Object.keys(SWITCH_FLAGS),
]

/** A command line that cannot be read: the verb, and why. */
interface Unreadable {
  verb: Verb
  message: string
}

/**
 * The command line as its verb's flags read it (`flags.ts`). A command line
 * that names no verb, such as `help` or a command that does not exist, has its
 * words taken as they are, and the command answers for itself.
 */
function parse(argv: string[]): { flags: Flags; rest: string[] } | Unreadable {
  const flags: Flags = {
    install: true,
    force: false,
    dryRun: false,
    json: false,
    lint: false,
    native: false,
    write: false,
    noClaudeSkills: false,
  }
  const verb = verbIn(argv)
  if (verb === undefined) return { flags, rest: [...argv] }

  let read
  try {
    read = readFlags(verb, argv)
  } catch (error) {
    if (error instanceof FlagError) return { verb: error.verb, message: error.message }
    throw error
  }
  for (const [name, value] of read.values) {
    if (Object.hasOwn(VALUE_FLAGS, name))
      flags[VALUE_FLAGS[name as keyof typeof VALUE_FLAGS]] = value
  }
  for (const name of read.switches) {
    if (Object.hasOwn(SWITCH_FLAGS, name)) SWITCH_FLAGS[name as keyof typeof SWITCH_FLAGS](flags)
  }
  return { flags, rest: read.positionals }
}

/** Prints why a command line cannot be read, with the verb's usage. Exit code 2. */
function refuse(cli: Cli, unreadable: Unreadable): Outcome {
  cli.out(
    `polymorph ${unreadable.verb.name}: ${unreadable.message}\n\nusage: ${unreadable.verb.usage}`,
  )
  return { code: 2 }
}

/* -------------------------------------------------------------------------- */
/* Where an install may be written                                            */
/* -------------------------------------------------------------------------- */

/**
 * Why `add` or `update` may not write into the directory it runs in, or `null`.
 *
 * Both install into the current directory. In a checkout of polymorph, or a
 * directory inside one such as `apps/workbench`, they would vendor the
 * vocabulary into its own source and splice the consumer's lint config into
 * the repository's own. A checkout is recognised by `checkoutHolding`, as
 * `init` and the MCP tool `install` recognise one.
 */
function refuseCheckout(cli: Cli, command: 'add' | 'update'): string | null {
  const checkout = checkoutHolding(cli.root, cli.source, cli.registry)
  if (checkout === null) return null
  const elsewhere =
    (cli.origin ?? 'checkout') === 'checkout'
      ? `pointing at this checkout: node ../polymorph/packages/cli/bin/polymorph.js ${command} …`
      : `with the published tools: npx -y ${TOOLS_NAME}@^${cli.registry.version} ${command} …`
  return (
    `polymorph ${command}: ${cli.root} is in a checkout of polymorph (${checkout}), and ` +
    `${command} would vendor the vocabulary into its own source — run it in the repository ` +
    `that consumes polymorph, ${elsewhere}`
  )
}

/* -------------------------------------------------------------------------- */
/* add                                                                        */
/* -------------------------------------------------------------------------- */

function add(cli: Cli, items: string[], flags: Flags): Outcome {
  if (items.length === 0) {
    cli.out('polymorph add: name at least one component, primitive, theme or palette\n\n' + USAGE)
    return { code: 1 }
  }
  // A dry run writes nothing, so it may show a plan anywhere, this checkout included.
  const refusal = flags.dryRun ? null : refuseCheckout(cli, 'add')
  if (refusal !== null) {
    cli.out(refusal)
    return { code: 1 }
  }

  // An install stays in the framework its manifest records: a theme added to a
  // Vue install keeps the Vue lint config, and a member added to it is a Vue one.
  // The same holds for Svelte, Solid and Angular.
  const manifest = readManifest(cli.root)
  const framework = installFramework(manifest === null ? null : manifest.framework, flags.framework)
  if (framework === 'elements') return addToPage(cli, items, flags)
  const plan = planInstall(cli.registry, items, {
    ...(flags.dir ? { dir: flags.dir } : {}),
    ...(framework === 'react' ? {} : { framework }),
  })

  // A dry run prints what `polymorph plan` prints for the same items.
  if (flags.dryRun || writesNothing(plan)) {
    for (const line of planLines(plan)) cli.out(line)
    return { code: 0 }
  }
  for (const line of planHeadLines(plan)) cli.out(line)

  const result = applyPlan(cli.root, cli.source, cli.registry, plan, { force: flags.force })

  cli.out('')
  cli.out(row('wrote', `${result.written.length} files`))
  if (result.patched.length > 0) cli.out(row('extended', result.patched.join(', ')))
  for (const path of result.skipped) cli.out(row('kept yours', path))
  for (const note of result.notes) cli.out(`  · ${note}`)

  const next = installLine(cli, plan, result.added)
  if (next !== null) {
    cli.out('')
    cli.out(next)
  }

  return { code: 0 }
}

/**
 * What `add` tells the project to run next: the command that installs the
 * packages it added to `package.json`, in the project's package manager, with
 * the packages named. With no `package.json` to add them to, the command
 * names each with its range. `null` when there is nothing to install.
 */
function installLine(cli: Cli, plan: InstallPlan, added: readonly string[]): string | null {
  const manager = projectManager(cli.root, packageManagerOf(process.env, cli.origin ?? 'checkout'))
  if (added.length > 0) {
    return `Next: install ${added.join(', ')}, which it added to package.json: \`${manager} install\``
  }
  if (existsSync(resolve(cli.root, 'package.json'))) return null
  const named = (ranges: Record<string, string>) =>
    Object.entries(ranges).map(([name, range]) => `${name}@${range}`)
  const verb = manager === 'npm' ? 'install' : 'add'
  const commands = [
    ...(Object.keys(plan.packages).length === 0
      ? []
      : [[manager, verb, ...named(plan.packages)].join(' ')]),
    ...(Object.keys(plan.devPackages).length === 0
      ? []
      : [[manager, verb, '-D', ...named(plan.devPackages)].join(' ')]),
  ]
  if (commands.length === 0) return null
  return `Next: there is no package.json here to add the packages to — install them: ${commands
    .map((command) => `\`${command}\``)
    .join(' and ')}`
}

/**
 * `add` in an elements install. A member is in the files the page loads, so
 * nothing is written for one, and the notes say why; a system or palette joins
 * the theme sheet, which is written again.
 */
function addToPage(cli: Cli, items: string[], flags: Flags): Outcome {
  if (flags.dryRun) {
    const plan = planInstall(cli.registry, items, {
      framework: 'elements',
      ...(flags.dir ? { dir: flags.dir } : {}),
    })
    for (const line of planLines(plan)) cli.out(line)
    return { code: 0 }
  }
  const result = addElements(cli.root, cli.source, cli.registry, items, {
    force: flags.force,
    ...(flags.dir ? { dir: flags.dir } : {}),
  })
  report(cli, result)
  return { code: 0 }
}

/** What an elements `add` or `update` did, in the rows the other commands print. */
function report(cli: Cli, result: ElementsResult): void {
  if (result.written.length > 0) cli.out(row('wrote', `${result.written.length} files`))
  for (const path of result.removed) cli.out(row('dropped', path))
  for (const path of result.skipped) cli.out(row('kept yours', path))
  for (const note of result.notes) cli.out(`  · ${note}`)
}

/* -------------------------------------------------------------------------- */
/* diff                                                                       */
/* -------------------------------------------------------------------------- */

const LABELS: Record<FileState, string> = {
  clean: 'unchanged',
  edited: 'yours',
  upstream: 'ours',
  diverged: 'both',
  missing: 'gone',
  removed: 'dropped',
  generated: 'generated',
}

function diff(cli: Cli): Outcome {
  const report = diffInstall(cli.root, cli.source, cli.registry)
  const interesting = report.files.filter(
    (file) => file.state !== 'clean' && file.state !== 'generated',
  )

  cli.out(
    report.installed === report.available
      ? `polymorph ${report.installed} — up to date`
      : `polymorph ${report.installed} installed, ${report.available} available`,
  )

  if (interesting.length === 0) {
    cli.out('  every vendored file is exactly as it was installed')
    return { code: 0 }
  }

  for (const file of interesting) cli.out(row(LABELS[file.state], file.path))

  const diverged = interesting.filter((file) => file.state === 'diverged')
  if (diverged.length > 0) {
    cli.out('')
    cli.out(`  ${diverged.length} file(s) changed on both sides — update will not touch them.`)
  }

  // Not an error. A diff only reports, and the consumer decides what to do.
  return { code: 0 }
}

/* -------------------------------------------------------------------------- */
/* check                                                                      */
/* -------------------------------------------------------------------------- */

async function checkCommand(
  cli: Cli,
  items: string[],
  flags: Flags,
  verify?: Verify,
): Promise<Outcome> {
  const lint = verify ?? (await import('@polymorph/rules/verify')).verify
  const report = await check(cli.root, cli.registry, lint, {
    ...(items.length === 0 ? {} : { paths: items }),
    ...(flags.framework === undefined ? {} : { framework: flags.framework }),
  })
  if (flags.json) cli.out(JSON.stringify(report, null, 2))
  else for (const line of checkLines(cli.registry, report)) cli.out(line)
  return { code: report.ok ? 0 : 1 }
}

/* -------------------------------------------------------------------------- */
/* prerender                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * `polymorph prerender`: each page named, with its elements' renderings
 * written into it (`prerender.ts`). One page with neither `--out` nor
 * `--write` is printed, with the report on `err`; `--dry-run` reports each
 * page and writes and prints none. It exits 1 on a fault: an element the page
 * wrote that no element reads. Its flags are read against the ones it declares
 * in `VERBS` (`parse`), which refuses any other before it runs.
 */
async function prerenderCommand(
  cli: Cli,
  verb: Verb,
  items: string[],
  flags: Flags,
): Promise<Outcome> {
  // A command line the verb cannot run is refused as a flag is, with the usage.
  const refused = (message: string): Outcome => refuse(cli, { verb, message })
  if (items.length === 0) return refused('name at least one page')
  if (flags.write && flags.out !== undefined) {
    return refused('--out and --write each say where the pages go; name one')
  }
  if (!flags.write && flags.out === undefined && items.length > 1) {
    return refused('name --out <dir> or --write for more than one page')
  }
  const missing = items.filter((page) => !existsSync(resolve(cli.root, page)))
  if (missing.length > 0) {
    cli.out(`polymorph prerender: no such page: ${missing.join(', ')}`)
    return { code: 2 }
  }
  const target: PrerenderTarget = flags.write
    ? { kind: 'write' }
    : flags.out !== undefined
      ? { kind: 'out', dir: flags.out }
      : { kind: 'stdout' }
  try {
    planPages(cli.root, items, target)
  } catch (error) {
    if (!(error instanceof PrerenderCollisionError)) throw error
    cli.out(error.message)
    return { code: 2 }
  }
  let prerender: Prerender
  try {
    prerender = await loadPrerenderer(cli.registry, cli.source)
  } catch (error) {
    if (!(error instanceof PrerendererMissingError)) throw error
    cli.out(error.message)
    return { code: 1 }
  }
  // A printed page is the only text on stdout; a dry run prints no page, and reports there.
  const printed = target.kind === 'stdout' && !flags.dryRun
  const faults = await prerenderPages({
    root: cli.root,
    pages: items,
    target,
    prerender,
    out: cli.out,
    report: printed ? (cli.err ?? cli.out) : cli.out,
    dryRun: flags.dryRun,
  })
  return { code: faults > 0 ? 1 : 0 }
}

/* -------------------------------------------------------------------------- */
/* agents                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * `polymorph agents`: the files a coding agent reads, merged into the project
 * (`agents.ts`). The harnesses are the ones named, added to the ones written
 * before, so a rerun never drops a harness's files; with none named and none
 * written, the default three. The framework is the one named, else the one
 * written before, else the project's.
 */
function agents(cli: Cli, items: string[], flags: Flags): Outcome {
  if (items.length > 0) {
    cli.out(`polymorph agents: it takes no argument "${items[0]}" — ${AGENTS_USAGE}`)
    return { code: 2 }
  }
  if (!cli.programs) {
    cli.out(
      'polymorph agents: needs the MCP server the files name — run it through `bin/polymorph.js` ' +
        `or \`npx -y ${TOOLS_NAME}\``,
    )
    return { code: 1 }
  }
  if (
    flags.framework !== undefined &&
    !(FRAMEWORKS as readonly string[]).includes(flags.framework)
  ) {
    cli.out(
      `polymorph agents: there is no framework called "${flags.framework}" — ${KNOWN_FRAMEWORKS}`,
    )
    return { code: 2 }
  }
  let asked
  let removed
  try {
    asked = flags.harness === undefined ? [] : readHarnesses(flags.harness)
    removed = flags.remove === undefined ? [] : readHarnesses(flags.remove)
  } catch (error) {
    if (error instanceof HarnessError) {
      cli.out(error.message)
      return { code: 2 }
    }
    throw error
  }
  const both = asked.filter((harness) => removed.includes(harness))
  if (both.length > 0) {
    cli.out(`polymorph agents: ${both.join(', ')} is both added and removed — ${AGENTS_USAGE}`)
    return { code: 2 }
  }
  // A dry run writes nothing, so it may show a plan anywhere, this checkout included.
  if (!flags.dryRun) {
    const checkout = checkoutHolding(cli.root, cli.source, cli.registry)
    if (checkout !== null) {
      cli.out(
        `polymorph agents: ${cli.root} is in a checkout of polymorph (${checkout}), whose own ` +
          'agent files are its own — run it in the repository that uses polymorph',
      )
      return { code: 1 }
    }
  }

  const origin = cli.origin ?? 'checkout'
  const previous = readAgentRecord(cli.root)
  // An older release would replace a newer one's files with older text.
  if (previous !== null && newerRelease(previous.version, cli.registry.version) && !flags.force) {
    cli.out(
      `polymorph agents: polymorph ${previous.version} wrote these agent files, and this is ` +
        `polymorph ${cli.registry.version}, an older release. Run ${previous.version} or later, ` +
        `or \`--force\` to write ${cli.registry.version}'s files over them.`,
    )
    return { code: 1 }
  }
  const harnesses = orderHarnesses([
    ...(previous?.harnesses ?? []),
    ...asked,
    ...(asked.length === 0 && (previous?.harnesses.length ?? 0) === 0 ? DEFAULT_HARNESSES : []),
  ]).filter((harness) => !removed.includes(harness))
  if (harnesses.length === 0) {
    cli.out(
      'polymorph agents: `--remove` leaves no harness to write for. Name the ones to keep, or ' +
        `delete the agent files and ${AGENT_RECORD} by hand.`,
    )
    return { code: 2 }
  }
  const framework =
    (flags.framework as Framework | undefined) ?? previous?.framework ?? projectFramework(cli.root)
  const native =
    flags.native || previous?.native === true
      ? ('asked' as const)
      : projectNative(cli.root)
        ? ('project' as const)
        : undefined
  const claudeSkills = claudeSkillsOf(previous, flags.noClaudeSkills)
  const plan = planAgents(cli.registry, {
    harnesses,
    framework,
    origin,
    tools: toolsOf(cli.programs, cli.registry),
    mcp: cli.programs.mcp,
    ...(native === undefined ? {} : { native }),
    plugin: claudePlugin(cli.root, cli.home),
    ...(claudeSkills === undefined ? {} : { claudeSkills }),
    lint: projectLint(cli.root, packageManagerOf(process.env, origin)),
    checks: projectChecks(cli.root, packageManagerOf(process.env, origin)),
    moving: movesScreenByScreen(cli.root),
  })
  const result = applyAgents(cli.root, cli.registry, plan, previous, {
    force: flags.force,
    dryRun: flags.dryRun,
  })

  cli.out(
    `polymorph ${cli.registry.version} → agent files for ${harnessNames(plan.harnesses)} ` +
      `(${framework})${flags.dryRun ? ', a dry run that writes nothing' : ''}`,
  )
  for (const line of agentLines(result, plan, flags.dryRun)) cli.out(line)
  // A part kept because it can no longer be written, or because its file cannot take it, is
  // not one `--force` replaces, so the line is said only for the parts it does.
  if (result.outcomes.some((outcome) => outcome.replaceable)) {
    cli.out('')
    cli.out('  The parts kept as yours are replaced with polymorph’s by `--force`.')
  }
  return { code: result.outcomes.some((outcome) => outcome.action === 'refused') ? 1 : 0 }
}

/**
 * Whether the project has a moved list. A list that cannot be read still says the project is
 * moving; the lint and `check` name what is wrong with it.
 */
function movesScreenByScreen(root: string): boolean {
  try {
    return movedFiles(root) !== null
  } catch {
    return true
  }
}

const AGENTS_USAGE = `\`${verbNamed('agents', undefined)?.usage ?? 'polymorph agents'}\``

export { newerRelease }

/* -------------------------------------------------------------------------- */
/* update                                                                     */
/* -------------------------------------------------------------------------- */

function update(cli: Cli, flags: Flags): Outcome {
  const refusal = refuseCheckout(cli, 'update')
  if (refusal !== null) {
    cli.out(refusal)
    return { code: 1 }
  }
  const before = diffInstall(cli.root, cli.source, cli.registry)
  // An elements install copies the files its page loads again, and its theme sheet.
  if (before.manifest.framework === 'elements') {
    const result = updateElements(cli.root, cli.source, cli.registry, before.manifest, flags.force)
    cli.out(`polymorph ${before.installed} → ${cli.registry.version}`)
    report(cli, result)
    if (result.written.length === 0 && result.removed.length === 0) {
      cli.out('  nothing changed upstream')
    }
    return { code: 0 }
  }
  const stale = before.files.filter(
    (file) => file.state === 'upstream' || file.state === 'missing' || file.state === 'removed',
  )
  const held = before.files.filter((file) => file.state === 'edited' || file.state === 'diverged')

  // An edited system or palette is the one edit `update` acts on: the sheets
  // are compiled from the app's copies, so they are compiled again. So is a
  // system or palette the project wrote under its own name, which has no record
  // to compare with.
  const themes = `${before.manifest.dir}/themes/`
  const own = ownThemes(cli.root, before.manifest.dir, cli.registry, before.manifest.files)
  const retheme =
    own.systems.length + own.palettes.length > 0 ||
    held.some((file) => file.path.startsWith(themes) && file.path.endsWith('.json'))

  if (stale.length === 0 && before.installed === before.available && !flags.force && !retheme) {
    cli.out(`polymorph ${before.installed} — nothing to update`)
    for (const file of held) cli.out(row('kept yours', file.path))
    return { code: 0 }
  }

  const result = updateInstall(cli.root, cli.source, cli.registry, { force: flags.force })

  cli.out(`polymorph ${before.installed} → ${result.manifest.version}`)
  cli.out(row('updated', `${result.written.length} files`))
  if (retheme) cli.out(row('compiled', 'the theme sheets, from your systems and palettes'))
  for (const path of result.removed) cli.out(row('dropped', path))
  for (const path of result.skipped) cli.out(row('kept yours', path))
  for (const note of result.notes) cli.out(`  · ${note}`)

  if (result.skipped.length > 0 && !flags.force) {
    cli.out('')
    cli.out('  Those are files you have edited. `polymorph diff` shows which side moved;')
    cli.out('  `--force` takes ours and discards yours.')
  }

  return { code: 0 }
}
