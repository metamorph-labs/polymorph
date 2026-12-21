import {
  DEFAULT_PATHS,
  errorsOf,
  fix as applyFixes,
  verify,
  warningsOf,
  type Diagnostic,
  type Surface,
} from '@polymorph/rules/verify'
import type { Framework, Registry } from '@polymorph/registry'
import { checkSpec, readNativePackage, type SpecFault } from '@polymorph/spec'

import { codeFrameworkIn, vocabularyFor } from './project'
import type { BrowserSetup } from './render'
import { submittedDocument, type SubmittedSpec } from './submitted'
import {
  ladderOf,
  withClimb,
  withMembers,
  type NamedRung,
  type Rung,
  type Violation,
} from './violations'

export * from './lookups'

/**
 * The tools as functions: the tools that read are here or re-exported here,
 * and the tools that write are in `write.ts`.
 *
 * None of them is a method on a server. The MCP wiring in `server.ts` is a
 * transport binding (names, schemas and a stdio pipe). Everything an agent can
 * *learn* is here, in ordinary functions that take a registry and an argument
 * object. There are three reasons, most important first:
 *
 *  1. The architecture rule is one canonical registry and three thin fronts. A
 *     front whose knowledge lives in its protocol handlers will accumulate
 *     knowledge there, because there is nowhere else to put it.
 *  2. They are testable without a subprocess, a transport or a client.
 *  3. A hosted HTTP variant, if one is ever built, binds these same functions.
 *     Nothing about them depends on stdio.
 *
 * **Nothing here computes.** Every answer is a field of the registry, a
 * projection of one, or the contents of a file the registry named. The last
 * case needs care: `get_component` reads source from disk. It is not a second
 * source of truth, because the registry decided *which* file. The tool follows
 * a pointer it was given, just as `polymorph add` copies a list it was given.
 * `thin-front.test.ts` enforces this for the package.
 */

export interface ToolContext {
  registry: Registry
  /**
   * The checkout the vocabulary lives in, and what every tool reads. Written to
   * only when it is also the project.
   */
  root: string
  /**
   * The repository being worked on, and the only place a write tool writes.
   * When absent, the server is read-only and the write tools are not registered.
   */
  project?: string
  /**
   * The program that builds the page `render_screen` draws in (`render.ts`). The
   * entry point names it, as it names the two roots. When absent, that tool says
   * so and the others are unaffected.
   */
  screenBuilder?: string
  /**
   * The page `render_screen` draws in, already built: a directory of its files.
   * The published tools ship it, so their server builds nothing. When given, it
   * is used instead of `screenBuilder`.
   */
  screenPage?: string
  /**
   * What `render_screen` tells a person to do when its browser is missing. The
   * entry point names it, because a checkout and an installed package install
   * the browser differently. When absent, the advice is the checkout's
   * (`checkoutBrowserSetup`).
   */
  browserSetup?: BrowserSetup
  /**
   * Whether `render_screen` may draw a page at `url` on a host other than this machine. The
   * server never sets it, so its tool draws local pages only. The CLI's one-shot caller sets it
   * for a call the person who typed `polymorph render --url … --any-host` asked for.
   */
  anyHost?: boolean
  /**
   * The origins of Studio the live connection's window takes messages from (`live.ts`). The
   * server never sets it, so the window takes Studio's own (`STUDIO_ORIGINS`); a test sets it to
   * the page it drives.
   */
  studioOrigins?: readonly string[]
}

/* -------------------------------------------------------------------------- */
/* emit_screen, install, save_theme, fix_file                                 */
/* -------------------------------------------------------------------------- */

/**
 * The write tools are in their own module because they are the only tools that
 * write to a filesystem. `thin-front.test.ts` requires every write this package
 * makes to happen in that one file. They are re-exported here so the server
 * imports every tool from one place.
 */
export {
  DEFAULT_THEME_DIR,
  emitScreen,
  EscapingDirError,
  fixFile,
  install,
  newProject,
  RefusedWriteError,
  saveTheme,
  UnfinishedInstallError,
} from './write'
export type {
  EmitScreenAnswer,
  EmitScreenArgs,
  FixFileAnswer,
  FixFileArgs,
  InstallAnswer,
  InstallArgs,
  NewProjectAnswer,
  NewProjectArgs,
  SaveThemeAnswer,
  SaveThemeArgs,
} from './write'

/* -------------------------------------------------------------------------- */
/* propose_theme                                                              */
/* -------------------------------------------------------------------------- */

/**
 * `propose_theme` is in its own module because it is the one tool with a
 * *table*: the intent vocabulary, and what each word changes. It is
 * re-exported here so the server imports every tool from one place.
 *
 * It is also the one tool that runs the theme engine. That is not a front
 * computing what the registry already knows. The registry publishes the
 * systems and palettes that *exist*, and a proposal is a pair that does not.
 * Only the laws can say whether a new pair is lawful, so the tool runs them
 * instead of guessing. That verdict is what makes the answer useful.
 */
export {
  DEGREES,
  IGNORED,
  PHRASES,
  phraseHead,
  PROJECTIONS,
  proposeTheme,
  vocabulary,
} from './propose'
export type {
  Move,
  Phrase,
  Projection,
  ProposeAnswer,
  ProposeArgs,
  RationaleEntry,
  ReadWord,
  UnreadEntry,
  WordReading,
} from './propose'
export type { SubmittedSpec } from './submitted'

/* -------------------------------------------------------------------------- */
/* render_screen                                                              */
/* -------------------------------------------------------------------------- */

/**
 * `render_screen` is in its own module because it is the one tool that runs a
 * browser. The browser is an optional dependency, loaded there when the tool
 * is called, so no other tool depends on it being installed. It is re-exported
 * here so the server imports every tool from one place.
 */
export {
  browserAdvice,
  checkoutBrowserSetup,
  renderScreen,
  ScreenUnavailableError,
  VIEWPORTS,
} from './render'
export type {
  BrowserSetup,
  InputFill,
  LayoutFault,
  RenderedScreen,
  RenderScreenAnswer,
  RenderScreenArgs,
  ScreenState,
  ScreenStateName,
  ScreenView,
  Viewport,
} from './render'

/* -------------------------------------------------------------------------- */
/* check_project                                                              */
/* -------------------------------------------------------------------------- */

/**
 * `check_project` is in its own module because it is the one tool that reads a folder: a design
 * project's, through the project core. It is re-exported here so the server imports every tool
 * from one place.
 */
export { checkProjectFolder, ProjectFolderError } from './design-project'
export type { CheckProjectAnswer, CheckProjectArgs, GivenIds } from './design-project'
export { openInStudio, STUDIO_URL, StudioLinkError } from './studio-link'
export type { OpenInStudioAnswer, OpenInStudioArgs } from './studio-link'

/* -------------------------------------------------------------------------- */
/* validate                                                                   */
/* -------------------------------------------------------------------------- */

export interface ValidateArgs {
  /** TSX or CSS. Omitted when a `spec` is submitted instead. */
  code?: string
  /**
   * A screen spec: the document, or its JSON text. The tool checks submitted
   * code **or** a spec. A spec is checked against `@polymorph/spec`'s format.
   */
  spec?: SubmittedSpec
  /**
   * The path to lint the code as. Several rules depend on location, so a
   * fragment linted without a path would escape them. A `.css` name also routes
   * to Stylelint instead of ESLint.
   */
  filename?: string
  surface?: Surface
  /**
   * The web framework. A spec is checked against that framework's vocabulary.
   * For `vue`, code with no `filename` that is markup with no block is linted
   * as a component's template. For `svelte`, code with no `filename` that
   * opens with markup is linted as a component, which needs no block. For
   * `solid`, TSX is linted as Solid's (`class`, its handlers, the Solid
   * fixes). For `angular`, TypeScript with no `filename` is linted as a
   * component module, its inline template included, and markup as a
   * component's template. For `elements`, markup with no `filename` is a page,
   * which the red rules do not read, and the answer's `fatal` says so.
   * Otherwise TypeScript and CSS are linted as they are for React. Omitted, it is the project's, as for `fix`
   * (`codeFrameworkOf`): Solid in a project whose package uses
   * `@polymorph/solid-ui` and not `@polymorph/react-ui`, and React otherwise.
   * A spec for `ios` or `android` is checked with no web framework.
   */
  framework?: Framework
}

export type { NamedRung, Rung, Violation }

export interface ValidateAnswer {
  ok: boolean
  /** Which question was asked. A spec is checked against the registry, not linted. */
  kind: 'code' | 'spec'
  surface?: Surface
  filename?: string
  violations?: Violation[]
  /**
   * Reports of rules the groups report as warnings (the usage rules,
   * `docs/rules.md`). They do not make `ok` false.
   */
  warnings?: Violation[]
  /**
   * Every rung the reports' `climb` names, described once: its summary and the
   * code that declares it.
   */
  ladder?: Rung[]
  /** Spec faults, each with the path in the document that produced it. */
  faults?: SpecFault[]
  /** Set when the submission could not be parsed, in which case nothing ran. */
  fatal: string | null
}

/**
 * Lints submitted code and returns red-rule violations with the rung to climb.
 *
 * Two properties make this worth exposing.
 *
 * **It gives the same answer as the local toolchain.** Not an equivalent
 * answer, the same one, because `@polymorph/rules/verify` is the one path both
 * use, and the repository's own fixture suite calls it too. An agent that
 * fixes what this reports has fixed what CI will report.
 *
 * **It never runs what it is given.** `verify` uses ESLint's `Linter`, which
 * parses and walks an AST, not the `ESLint` class, which discovers and
 * *executes* a config file. Submitted code is only parsed as text, which makes
 * an open `validate` endpoint safe to offer.
 *
 * The rung turns a refusal into an instruction. A rule that only says no gets
 * worked around, with `eslint-disable`, a wrapper div or a copy of the
 * component. Each of those is an invisible deviation, which the system exists
 * to prevent. So every violation carries the ladder entries that answer it, in
 * order, from the registry.
 */
export async function validate(context: ToolContext, args: ValidateArgs): Promise<ValidateAnswer> {
  if (args.spec !== undefined) return validateSubmittedSpec(context, args.spec, args.framework)

  const code = args.code
  if (code === undefined) {
    return { ok: false, kind: 'code', fatal: 'submit either `code` or `spec`' }
  }

  const { surface, filename, framework, vocabulary, wrapped, source } = readingOf(context, {
    ...args,
    code,
  })
  const result = await verify(source, { surface, filename, framework, vocabulary })
  const diagnostics = withMembers(context.registry, result, source, {
    surface,
    filename,
    framework,
    vocabulary,
  })
  const reports = withClimb(context.registry, wrapped ? diagnostics.map(unwrapped) : diagnostics)
  const violations = errorsOf(reports)

  return {
    ok: result.fatal === null && violations.length === 0,
    kind: 'code',
    surface,
    filename,
    violations,
    warnings: warningsOf(reports),
    ladder: ladderOf(context.registry, reports),
    fatal: result.fatal,
  }
}

/**
 * A screen spec, checked against the registry.
 *
 * This is a different question from linting, answered differently, so the
 * result says which one it was. Code is judged by rules that read an AST. A
 * spec is judged by whether the components exist, the props exist, the
 * variant × tone cell is in the grid, and a declared exception sits at its
 * real rung. Both return "what is wrong and where", which is the part an agent
 * needs to be the same.
 *
 * In the agent loop, the registry tells an agent what the system is, and
 * `validate` on code checks what it has already written. A spec gives the
 * agent something to *produce* that the system can judge before any code
 * exists. A spec for `ios` or `android` is checked against that platform's
 * member package too, so a member it does not draw yet is a fault here, not
 * a surprise at `emit_screen`.
 */
async function validateSubmittedSpec(
  context: ToolContext,
  submitted: SubmittedSpec,
  asked: Framework | undefined,
): Promise<ValidateAnswer> {
  const read = submittedDocument(submitted)
  if ('fatal' in read) return { ok: false, kind: 'spec', fatal: read.fatal }
  const { document } = read

  const platform = (document as { platform?: unknown } | null)?.platform
  const native =
    platform === 'ios' || platform === 'android'
      ? readNativePackage(context.root, platform)
      : undefined
  // A web spec is checked in the framework `emit_screen` writes TSX in for
  // this project. A native spec is checked in no web framework, and the check
  // refuses one the caller names other than React.
  const framework = native === undefined ? codeFrameworkIn(context, asked) : asked
  const result = await checkSpec(context.registry, document, {
    ...(framework === undefined ? {} : { framework }),
    ...(native === undefined ? {} : { native }),
  })
  return { ok: result.ok, kind: 'spec', faults: result.faults, fatal: null }
}

/**
 * How `validate` and `fix` read submitted code: the surface, the framework,
 * the path it is linted as, the module a rewritten `<button>` imports from,
 * and the source the rules are given. One function, so the two tools read one
 * fragment the same way.
 *
 * Without `framework`, the project answers (`codeFrameworkOf`), as it does for
 * `fix_file` and `emit_screen`. A fragment has no package to say where its
 * members come from, so the module is the framework's vocabulary unless the
 * project is recorded as vendoring (`vocabularyFor`). A template fragment for
 * Vue, given without a filename, is linted inside a `<template>` block, and
 * its reports keep the lines it was given.
 */
function readingOf(
  context: ToolContext,
  args: { code: string; filename?: string; surface?: Surface; framework?: Framework },
) {
  const surface = args.surface ?? 'application'
  const framework = codeFrameworkIn(context, args.framework)
  const filename = args.filename ?? defaultPath(surface, args.code, framework)
  const wrapped = args.filename === undefined && isTemplateFragment(args.code, framework)
  return {
    surface,
    filename,
    framework,
    vocabulary: vocabularyFor(context, framework),
    wrapped,
    source: wrapped ? `${TEMPLATE_OPEN}${args.code}${TEMPLATE_CLOSE}` : args.code,
  }
}

/**
 * `{` on a line that is not a statement: a selector opening a block.
 *
 * Deliberately narrow. It only has to separate CSS from TSX well enough to pick
 * a default. A caller who cares passes `filename`, and a caller who does not
 * gets an answer that says which one it assumed.
 */
const LOOKS_LIKE_CSS = /^\s*[.#@:*[a-zA-Z][^\n{;()=]*\{/m

/**
 * A filename, when the caller gave none.
 *
 * Guessed from the source instead of defaulting to `.tsx`, because passing CSS
 * to a TypeScript parser produces a parse error when a correct answer was
 * possible. The paths come from `@polymorph/rules`, which decides the rules'
 * notion that "application code lives under `apps/`".
 */
function defaultPath(surface: Surface, code: string, framework?: Framework): string {
  const paths = DEFAULT_PATHS[surface]
  // An Angular component is a TypeScript module, and its template markup.
  if (framework === 'angular' && !looksLikeCss(code)) {
    return paths.code.replace(/\.tsx$/, LOOKS_LIKE_MARKUP.test(code) ? '.html' : '.ts')
  }
  // An elements page is HTML, which the verifier names as unread.
  if (framework === 'elements' && LOOKS_LIKE_MARKUP.test(code)) {
    return paths.code.replace(/\.tsx$/, '.html')
  }
  // A Svelte component is markup at its top level, its scripts included.
  if (framework === 'svelte' && LOOKS_LIKE_MARKUP.test(code)) {
    return paths.code.replace(/\.tsx$/, '.svelte')
  }
  // `.vue` only for code a Vue parser reads as a component: TypeScript or CSS
  // in a `.vue` file has no block, so nothing would be linted and every rule
  // would pass it.
  if (LOOKS_LIKE_VUE.test(code) || isTemplateFragment(code, framework)) {
    return paths.code.replace(/\.tsx$/, '.vue')
  }
  return looksLikeCss(code) ? paths.css : paths.code
}

/** CSS and nothing else: a selector opening a block, with no import, arrow or closing tag. */
const looksLikeCss = (code: string): boolean =>
  LOOKS_LIKE_CSS.test(code) && !/\bimport\b|=>|<\//.test(code)

/** A single-file component: it opens with a `<template>` or `<script>` block. */
const LOOKS_LIKE_VUE = /^\s*(<!--[\s\S]*?-->\s*)*<(template|script)\b/

/** Code that opens with a tag or a comment, after any leading comments. */
const LOOKS_LIKE_MARKUP = /^\s*(<!--[\s\S]*?-->\s*)*</

/**
 * Markup with no block, submitted for Vue: a template fragment such as
 * `<Button class="wide" />`. It is linted inside a `<template>` block.
 */
function isTemplateFragment(code: string, framework?: Framework): boolean {
  return framework === 'vue' && !LOOKS_LIKE_VUE.test(code) && /^\s*</.test(code)
}

/**
 * The block a template fragment is linted in. The opening tag shares the
 * fragment's first line, so every report keeps its line.
 */
const TEMPLATE_OPEN = '<template>'
const TEMPLATE_CLOSE = '\n</template>\n'

/** A report on a wrapped fragment, placed in the fragment as it was given. */
function unwrapped(diagnostic: Diagnostic): Diagnostic {
  const width = TEMPLATE_OPEN.length
  const back = (line: number | null, column: number | null) =>
    line === 1 && column !== null ? Math.max(1, column - width) : column
  const at = (offset: number) => Math.max(0, offset - width)
  return {
    ...diagnostic,
    column: back(diagnostic.line, diagnostic.column) ?? diagnostic.column,
    endColumn: back(diagnostic.endLine, diagnostic.endColumn),
    fix:
      diagnostic.fix === null
        ? null
        : { ...diagnostic.fix, range: [at(diagnostic.fix.range[0]), at(diagnostic.fix.range[1])] },
  }
}

/* -------------------------------------------------------------------------- */
/* fix                                                                        */
/* -------------------------------------------------------------------------- */

export interface FixArgs {
  /**
   * TSX, a Vue or Svelte single-file component, an Angular component module
   * or template, or CSS. A fragment is fine.
   */
  code: string
  /** The path to lint the code as, as for `validate`. A `.css` name routes to Stylelint. */
  filename?: string
  surface?: Surface
  /**
   * The web framework, read as `validate` reads it. Omitted, it is Solid in a
   * project whose package uses `@polymorph/solid-ui` and not
   * `@polymorph/react-ui`, so a rewritten `<button>` imports from there, and
   * React otherwise, for both tools.
   */
  framework?: Framework
}

export interface FixAnswer {
  /** Whether anything is left to report once the fixes are applied. */
  ok: boolean
  /** Whether any fix was applied. */
  changed: boolean
  /** The code with every fix applied, or the code as submitted when none was. */
  code: string
  /** Rule -> how many of its reports the fixes answered. */
  fixed: Record<string, number>
  surface: Surface
  filename: string
  /** What no fix could answer: these are decisions, each with its rungs. */
  violations: Violation[]
  /** Reports of rules the groups report as warnings, which do not make `ok` false. */
  warnings: Violation[]
  /** Every rung the reports' `climb` names, described once. */
  ladder: Rung[]
  /** Set when the submission could not be parsed, in which case nothing changed. */
  fatal: string | null
}

/**
 * `validate`, with the mechanical part of the answer applied.
 *
 * Some violations have exactly one lawful rewrite: a `className` on a member
 * that ignores it, a glyph import the role map already names, a `<button>`
 * whose whole content is its label. An agent told about those fixes them by
 * hand, one lookup at a time, and can get the lookup wrong. This tool applies
 * them instead, using the rules' own fixes through the same
 * `@polymorph/rules/verify` path `validate` reports through. The result is what
 * `eslint --fix` writes in a config that has the `<button>` fix turned on.
 *
 * It leaves the other kind of violation, where the lawful answer is a choice:
 * which variant, which layout primitive, whether this is a zone. Those come
 * back as `validate` reports them, with the rungs. The rules decide the split,
 * not this tool: `packages/rules/src/rules/fix.ts` states the criterion.
 *
 * The code is read in the framework `validate` reads it in, so a Vue
 * template fragment is fixed inside a `<template>` block and returned without
 * it, and an Angular module's inline template is read with `framework:
 * "angular"`.
 *
 * It writes nothing. `fix_file` applies the same fix to a file in the project.
 */
export async function fix(context: ToolContext, args: FixArgs): Promise<FixAnswer> {
  const { surface, filename, framework, vocabulary, wrapped, source } = readingOf(context, args)

  const result = await applyFixes(source, { surface, filename, framework, vocabulary })
  const code = wrapped ? unwrappedCode(result.output, args.code) : result.output
  // What the code gets wrong against the registry has no one rewrite, so it is
  // reported about the fixed code as `validate` reports it.
  const diagnostics = withMembers(context.registry, result, result.output, {
    surface,
    filename,
    framework,
    vocabulary,
  })
  const reports = withClimb(context.registry, wrapped ? diagnostics.map(unwrapped) : diagnostics)
  const violations = errorsOf(reports)

  return {
    ok: result.fatal === null && violations.length === 0,
    changed: code !== args.code,
    code,
    fixed: result.fixed,
    surface,
    filename,
    violations,
    warnings: warningsOf(reports),
    ladder: ladderOf(context.registry, reports),
    fatal: result.fatal,
  }
}

/**
 * A fixed template fragment without the block it was fixed in. A fix changes
 * only what is inside the block, so the block's tags are where they were put;
 * if they are not, the fragment is returned as it was submitted.
 */
function unwrappedCode(output: string, submitted: string): string {
  if (!output.startsWith(TEMPLATE_OPEN) || !output.endsWith(TEMPLATE_CLOSE)) return submitted
  return output.slice(TEMPLATE_OPEN.length, output.length - TEMPLATE_CLOSE.length)
}
