/**
 * `@polymorph/mcp`: the system as tools for an agent.
 *
 * One of the registry's three thin fronts. The CLI puts the vocabulary in
 * another repository. This server answers questions about it while the
 * consumer writes code. It also reports when the code is unlawful, and which
 * rung of the exception ladder to use if the deviation is intended.
 *
 * The tools that read answer over `@polymorph/registry`. Nothing here is a
 * source of truth. `thin-front.test.ts` checks that this package never opens the
 * vocabulary, and `transcript.test.ts` runs the real server over a real
 * transport and checks that `validate` agrees with the local toolchain.
 *
 * `fix` is `validate` with the mechanical part of the answer applied: the
 * rules' own fixes, for the violations that have exactly one lawful rewrite.
 *
 * `propose_theme` gives an agent access to the theme axes. It takes an intent
 * and returns a complete candidate pair, with the coherence and contrast
 * verdict from running the real engine over it. It writes nothing.
 *
 * `render_screen` shows an agent the screen it specified. It draws a lawful
 * spec in a browser at a phone width and a desktop width, and returns the
 * pictures and the layout faults measured in the page. It writes nothing.
 *
 * `check_project` reads a design project's folder as Studio reads it, through
 * the project core (`@polymorph/project`), and names each fault by its file
 * and JSON path. It writes nothing.
 *
 * `open_in_studio` turns a system and a palette the theme engine admits, or a
 * screen in them, into a link that opens them in Studio, with what it opens in
 * the link's fragment. It writes nothing.
 *
 * The tools that write each write what a read tool answered: `emit_screen`
 * compiles a validated spec to a TSX file, `install` applies an install plan,
 * `save_theme` saves an admitted pair, `fix_file` applies the fixes to a
 * file, and `new_project` writes an empty design project `check_project`
 * passes. They write into the project the server was started for and nowhere
 * else. A server with no project has none of them.
 *
 * The live tools join the agent to a designer's Studio, where Studio is the only
 * writer. `connect_studio` opens a bridge on the loopback address and answers a
 * code the designer types into Studio; Studio's window joins the bridge with it.
 * `get_studio_selection` and `get_studio_project` read what Studio shows and
 * holds, and `apply_in_studio` sends operations Studio checks and applies as
 * one step of its history. They write no file, and a server over stdio offers
 * them with a project or without (`LIVE_TOOLS`).
 *
 * Stdio only: a local package a consumer runs against their own repository. No
 * hosting, no auth, and it works with every MCP client. Nothing in these tools
 * assumes a transport, so a hosted HTTP variant would need no change to them.
 */

export {
  closeLive,
  createServer,
  instructionsFor,
  LIVE_TOOL_NAMES,
  LIVE_TOOLS,
  READ_TOOL_NAMES,
  TOOL_NAMES,
  TOOLS,
  WRITE_TOOL_NAMES,
} from './server'
export type { ToolEntry } from './server'

/**
 * The same tools outside the protocol: `toolCaller` calls one by name in this
 * process, for the CLI's verbs, and `serveStdio` runs the server over stdio
 * until the client has gone, for `polymorph mcp` and `bin/polymorph-mcp.js`.
 * An entry point builds both from the context it builds the server from, and
 * reads the server's command line with `serverFlags`. Each is also its own
 * entry (`@polymorph/mcp/oneshot`, `@polymorph/mcp/stdio`), which loads the
 * table and none of the tools: this module loads every tool, the red rules
 * and the emitter with them.
 */
export { toolCaller } from './oneshot'
export { serveStdio } from './stdio'
export { SERVER_FLAGS, serverFlags, ServerFlagsError } from '@polymorph/cli'
export type { ServerFlags, ToolAnswer, ToolCaller, ToolImage } from '@polymorph/cli'

export {
  browserAdvice,
  checkoutBrowserSetup,
  checkProjectFolder,
  DEFAULT_THEME_DIR,
  DEGREES,
  emitScreen,
  EscapingDirError,
  fix,
  fixFile,
  getComponent,
  getInstallPlan,
  getSystemCard,
  getThemeAxes,
  IGNORED,
  install,
  newProject,
  NoComponentNamedError,
  openInStudio,
  ProjectFolderError,
  PROJECTIONS,
  proposeTheme,
  RefusedWriteError,
  renderScreen,
  saveTheme,
  ScreenUnavailableError,
  searchComponents,
  STUDIO_URL,
  StudioLinkError,
  SystemCardError,
  UnfinishedInstallError,
  UnknownComponentError,
  UnknownItemError,
  validate,
  vocabulary,
} from './tools'

export type {
  BrowserSetup,
  CheckProjectAnswer,
  CheckProjectArgs,
  ComponentAnswer,
  ComponentArgs,
  ComponentsAnswer,
  EmitScreenAnswer,
  EmitScreenArgs,
  FixAnswer,
  FixArgs,
  FixFileAnswer,
  FixFileArgs,
  GivenIds,
  InstallAnswer,
  InstallArgs,
  InstallPlanArgs,
  LayoutFault,
  MemberReading,
  Move,
  NamedRung,
  NewProjectAnswer,
  NewProjectArgs,
  OpenInStudioAnswer,
  OpenInStudioArgs,
  Projection,
  ProposeAnswer,
  ProposeArgs,
  RationaleEntry,
  RenderedScreen,
  RenderScreenAnswer,
  RenderScreenArgs,
  Rung,
  SaveThemeAnswer,
  SaveThemeArgs,
  ScreenState,
  ScreenView,
  SearchArgs,
  SearchHit,
  SubmittedSpec,
  SystemCardArgs,
  ThemeAnswer,
  ThemeArgs,
  ToolContext,
  UnreadEntry,
  ValidateAnswer,
  ValidateArgs,
  Violation,
} from './tools'

/**
 * The parts of a violation that carry its answer: the rule's own rewrite and
 * the lawful alternatives its message names (`./violations`).
 */
export type { Alternative, DiagnosticFix } from './violations'
