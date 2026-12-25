# @polymorph/tools

## 1.0.31

### Patch Changes

- 1f146a9: An agent that edits a design project's folder, the JSON files Studio keeps a project in, can check
  its own work.

  - `polymorph project check <folder>` and the MCP tool `check_project` read the folder as Studio
    reads it and print each fault as `<file> <JSON path>: <sentence>`, with the element's id where
    the file holds one. The command exits 1 on a fault, and `--json` prints the tool's answer. The
    answer also counts the parts that have no id, and `--previous <folder>` (`previous`), the folder
    of the version before, gives a screen or block whose ids were lost its ids back. A comment thread
    whose element is gone is a warning, and an older format, a screen in a file its name does not
    give and a screen `project.json` does not list are notes. Only the files the layout names are
    read.
  - `polymorph project new <folder> [--system <name>] [--name <name>]` and the MCP tool `new_project`
    write an empty project: `project.json`, one system and its palette, the folder's own or a house
    pairing (default `plain`), and no screens. A file the folder holds is kept, a folder that holds a
    `project.json` is refused, and nothing is written that the check would refuse. It writes into a
    git repository as well as into a project the other write tools take.
  - The `polymorph-screen` skill has a section on a design project's folder: its layout, editing it
    as code, keeping the ids it holds, and running `polymorph project check` after each edit. Run
    `polymorph agents` to update a project's copy.
  - `@polymorph/project` exports the layout's file names (`MANIFEST_FILE`, `CANVAS_FILE`,
    `COMMENTS_FILE`, `ASSETS_FILE`, `ASSET_FOLDERS`), the folders a project's files are in
    (`PROJECT_FOLDERS`) and `isProjectPath`, which says whether a path is one of its files.

- e1c5fcb: A new package, `@polymorph/project` (`@metamorph-labs/polymorph-project`), holds the core of a
  design project: `PROJECT_FORMAT`, the identifier a project's manifest carries, and the theme
  proposer, `proposeTheme(catalogue, { intent, pins, name, basedOn })` on the `./propose` subpath.
  The proposer takes the house systems and palettes as an argument (the registry's `theme` field)
  and reads no file, so it runs in a page, a worker and a server alike.

  `propose_theme` and `polymorph theme propose` call it and answer as before. Each answer also
  carries `words`: every piece of the intent in the order written, with where it stands and what
  the proposal made of it (`read`, `unread`, `unknown`, `ignored`, or `name` for the product's
  name), so a person sees which words it used and which it did not understand.

- 31ea7d4: `@polymorph/project` builds the operations for a screen's data as a designer gives it.

  - `addData`, `changeData` and `removeData` add an input or an action to a screen, rename it or
    give it another type wherever the screen reads it, and take out what nothing uses.
    `readDataKind` and `writeDataKind` turn a type into a kind a person picks (words, a number, one
    of a set, a list with fields) and back. `dataUses` says what uses each input.
  - `dataForProp`, `actionsForProp` and `typeForProp` say which data a prop takes where its element
    is, which actions an event can run, and the type new data for a prop is given.
  - `repeatElement`, `repeatFromWords` and `stopRepeating` draw an element for each item of a list,
    and `chooseElement`, `addCase`, `addCaseFrom` and `stopChoosing` draw one for a value of the
    screen's data. `removeDrawn` removes an element drawn either way.
  - A new operation, `element.setChildren`, writes an element's children whole, value forms included.
  - `@polymorph/spec/validate` exports `isTakenWord`, whether a language some screen is emitted in
    has taken a word, so no input is given it as a name.

- 234d245: A designer can let their coding agent work in the project they have open in Studio while they
  watch. Studio is the only writer: the agent reads the project and what the designer selects, and
  sends operations, which Studio checks as it checks the designer's own edits and applies as one
  step of its history under the agent's name, which the designer can undo.

  - The MCP server has four live tools, which a server over stdio offers with a project or without,
    `--read-only` and the plugin's server included, because they write no file. `connect_studio`
    starts a bridge on `127.0.0.1` and answers a code, such as `52814-K7QM-3XRP`, that the designer
    types into Studio's Connect an agent; Studio then opens a small window the bridge serves, which
    joins the two. `get_studio_selection` reads the screen on show and what is selected, by lasting
    id, and with `wait: true` waits for the designer's next selection. `get_studio_project` reads the
    project's files. `apply_in_studio` sends a group of operations and answers the step it made, or
    every fault and no change.
  - The bridge takes only Studio's window, from Studio's own origins, and only with the code it gave,
    compared in constant time. A code lasts ten minutes, works once, and five wrong tries spend it.
    The connection ends when the designer closes the window or disconnects, when the agent ends it
    with `connect_studio` and `end: true`, and when the server stops.
  - The tool list a client reads grows by about 2,700 characters on a server over stdio.
  - No CLI verb does the live tools' job, because a verb runs once and a connection lasts.
    `@polymorph/cli` exports their names as `LIVE_TOOLS`, and `@polymorph/mcp` exports the tools
    (`LIVE_TOOLS`, `LIVE_TOOL_NAMES`) and `closeLive`, which ends a server's connection.
  - The `polymorph-screen` skill tells an agent when to connect, and its new reference
    `references/studio-live.md` lists every operation with its fields. Run `polymorph agents` to
    update a project's copy.
  - `@polymorph/project` exports what the two sides say (`LIVE_PROTOCOL`, the message types and
    their guards), the origins Studio is served from (`STUDIO_ORIGINS`), the code's format
    (`connectionCode`, `readConnectionCode`, `newSecret`), `bridgeOrigin`, `agentName` and the
    connection's limits (`LIVE_LIMITS`).

- a3de044: An agent can hand a designer one screen as a link that opens it in Studio, in the theme it is
  drawn in.

  - The MCP tool `open_in_studio` takes `screen`: a screen spec, its JSON text, or its file's path.
    A screen of a design project brings the blocks it places and, when no pair is named, the
    pairing it wears there. Another spec names its blocks in `blocks` and wears the pair named, or
    the project's own. The answer is `https://polymorph.dev/studio#open=v1.screen.<payload>`, with
    `screen` and `blocks` beside the pair. The tool reads the screen back as Studio reads it before
    it answers, and refuses a screen Studio would refuse, one that names an image or an icon, an
    unlawful pair and a link over 32 KB.
  - `polymorph screen link <spec.json>` prints the same link. `--system` and `--palette` name the
    pair as `render` takes them, `--proposal <file>` takes what `theme propose --json` printed, and
    `--blocks <file>` names the blocks of a spec outside a design project.
  - A screen's link payload may carry `theme`, the system and palette the screen wears
    (`encodeLink`, `decodeLink`).
  - The `polymorph-screen` skill says how to hand a screen to a designer. Run `polymorph agents` to
    update a project's copy.

- eff73ef: An agent can hand a designer a theme as a link that opens it in Studio, polymorph's design tool.

  - The MCP tool `open_in_studio` takes a `propose_theme` answer as `proposal`, or `system` and
    `palette`, each a shipped one by name or a document, and answers with
    `https://polymorph.dev/studio#open=v1.theme.<payload>`. The theme engine admits the pair first.
    The theme is in the link's fragment, which a browser never sends to the site. An unlawful pair, a
    name the catalogue lacks and a payload over 32 KB are refused. A palette's more-contrast partner
    is left out, with a note, because Studio opens a linked palette without it.
  - `polymorph theme link <system> [<palette>]` prints the same link, each argument a shipped name or
    the path of a JSON document, and `--proposal <file>` takes what `theme propose --json` printed.
    `--json` prints the tool's answer.
  - The `polymorph-theme` skill says how to hand a theme to a designer. Run `polymorph agents` to
    update a project's copy.

- c5c5a81: `polymorph emit` and the MCP server's `emit_screen` lower a screen spec with a design project's
  additions before they write it: the doc comment names the pairing, and a web screen with states
  exports each state's data beside the component. A spec that places a block or an asset is
  refused at its place, as the tools hold no design project's blocks or assets. The screen skill's spec reference says what a
  design project adds and that an agent keeps those fields and adds none.

## 1.0.30

### Patch Changes

- 041d318: ChoiceCard takes three optional additions. Existing ChoiceCards draw as before.

  - `layout="inline"` draws an option's icon at the start of its label, centred on the label's
    first line, with the description under the label. The default, `stacked`, keeps the icon above
    the label. The layout never changes on its own: options without a description stay stacked
    until a screen asks for `inline`.
  - `minColumns` (1, 2 or 3) is the fewest columns the cards take however narrow the container,
    as Grid's `minColumns`. It is never more than `columns`: a larger floor is read as `columns`.
  - An option may take `brand` (`google`, `microsoft` or `github`) in place of `icon`. The option
    shows the provider's mark beside its name, in the provider's colours, at the icon's size and
    in either layout, decorative, so the option is still named by its label alone. A disabled
    option's mark is desaturated and faded, as on a disabled ProviderButton. `ChoiceCardOption` is
    now the union `ChoiceCardIconOption | ChoiceCardBrandOption`, both exported, so an option with
    both `icon` and `brand` does not type-check.

  The SwiftUI and Compose ChoiceCards take the same three: `minColumns`, `layout` and an option's
  `brand` (`PMBrandName`), drawn with ProviderButton's marks. A native option given both draws the
  brand.

## 1.0.29

### Patch Changes

- 3ef6f30: The layout measure reports `page-edge`: a member that draws a box, or a line of text, whose left
  or right edge lies against the window, or against the inside of the page's `main` region where that
  region paints, with no inset. AppShell's content region is such a region, so a screen composed
  straight from controls under `contentLayout="full"` is reported against the rail's edge and the
  window's. A bar across the region, an overlay and a region that pans are not reported.
  `render_screen` and `measureLayout` from `@polymorph/engine/testing` return it.

  In development, AppShell warns once when its `full` content region holds such a screen and no page
  archetype, and names `contentLayout="page"` as the fix (`watchContentInset`).

## 1.0.28

### Patch Changes

- 5a5b4cd: A product's own system and palette come first, before the first screen:

  - `polymorph init <dir> --brief "<words>"` writes a system and a palette of the product's own,
    proposed from the brief, to `src/theme/<name>.system.json` and `.palette.json`, names them in
    `vite.config.ts`, and adds the font packages the system names to the app's dependencies.
    `--name` names the pair, after the app's directory when it is left out; `--system` names the
    house system the proposal starts from.
    On a terminal, `init` with neither `--brief` nor `--system` asks for the brief, and an empty
    answer keeps the house system. Without a terminal it wears `plain` as before and prints how to
    write the product's own pair. A page with no build (`--framework elements`) takes no `--brief`.
  - The skills, the `AGENTS.md` block `polymorph agents` writes, the MCP server's instructions and
    the system card's opening make the brand step the first one: write the system and palette from
    the brief with `theme propose "<brief>" --name <product> --save` (`propose_theme`), because a
    house pairing makes every product look the same.

  In development, the theme runtime warns once in the console for each font family the system a
  page wears names and the page has not loaded, with the package to install and, for a page with no
  build, the stylesheet to link. The Vite plugin's theme module, the module `polymorph emit` vendors
  and the no-build files run it (`watchFonts`, `checkFonts` in `@polymorph/engine/runtime`); a
  production build leaves it out.

  The packages describe Polymorph as a UI library, and carry the `ui-library` keyword.

- 5a5b4cd: A system can separate with a heavy outline and hard shadows, and set its type in a rounded face:

  - `depth: "outlined"` draws every surface and control with a 2px outline, one step stronger in
    colour, and each shadow step as a hard copy of the surface, offset with no blur, in ink. The
    other depths keep their look.
  - The outline's width is a token, `--pm-border-width` (`border.width` in the token document):
    2px under `outlined` and 1px under every other depth. Every member's surface and control outline
    reads it, and a focus mark inside an invalid field's or a selected cell's border moves in by it.
    Dividers between rows and the focus mark keep their widths.
  - `typePersonality: "rounded"` is for a rounded face: titles at 700, display at 800, a looser
    tracking and a heavier icon stroke. Nunito and Baloo 2 are measured, so a system that names
    either gets a fallback face scaled to it.

  `PMTheme` gains `borderWidth` on iOS, Android and Dart. The Swift initializer defaults it to 1,
  and the iOS loader reads a token document written without it as 1; a Kotlin or Dart theme built by
  hand passes it. The SwiftUI and Compose members do not read it yet.

  `polymorph theme propose` (`propose_theme`) defines a product's own system from its brief:

  - It reads colours by name ("teal", "hot pink", "sunny yellow") or as CSS writes them (`#ff69b4`,
    `rgb()`, `hsl()`): the first seeds the accent's hue, the second the gradient's, and one before
    "background" or too pale for a fill seeds the neutrals.
  - It reads a font family the engine measures ("Nunito", "Fraunces headings") or a mood of type
    ("rounded type", "serif headings") into the font slots and the type personality.
  - It reads "sticker", "outlined" and "cartoon" as `depth: outlined`, and "bouncy" as expressive
    motion.
  - `--name` (the tool's `name`), or "for Classmates" in the brief, names the system and the palette
    after the product.
  - Without `--based-on`, it starts from the house system the words move least, and its answer's
    `basedOn.why` says why. It still reports every word it could not place.

## 1.0.27

### Patch Changes

- 950fc35: A system file decides six more things, each with the look every system had as its default:

  - `overrides.chip.on: "solid"` fills a ToggleGroup chip that is on, and a person's own reaction in
    Reactions, with the accent, as a solid Button is drawn. The check stays.
  - `overrides.type.labelWeight` (400 to 700) sets how heavy the labels of Buttons, chips, segments,
    tabs and navigation items are.
  - `overrides.type.overline: "none"` draws badges, table headers and group labels without capitals.
  - `overrides.type.titleWeight` and `overrides.type.displayWeight` may be 800 or 900.
  - `overrides.nav.current` fills a navigation's current item with the accent (`solid`) or a grey
    (`neutral`), in AppShell, SectionNav, SiteHeader and TableOfContents.
  - `overrides.shell.rail` draws AppShell's rail on the surface (`surface`) or in the other mode's
    colours (`inverse`): a dark sidebar on a light page.

  The SwiftUI and Compose members read `chip.on`, `labelWeight` and `overline` too: a ToggleGroup
  chip that is on and a person's own reaction are filled with the accent, the same controls' labels
  take the label weight, and overlines follow the case. An iPhone's AppShell bar is the system's tab
  bar and keeps the system's label weight, and a Compose Table's header keeps the case the app
  writes. `PMTheme` gains `labelWeight`, `overlineCase` and `chipOn` on iOS, Android and Dart. The
  Swift initializer gives each a default, and the iOS loader reads a token document written without
  them with the defaults; a Kotlin or Dart theme built by hand passes all three.

  On a phone, a Dialog's and a Drawer's footer actions stack and each fills the width, and a
  full-screen Dialog's footer sits at the bottom of the screen. PhoneInput gives the row's room to
  the number in a narrow container, and its country part keeps its least width. A ChoiceCard's corner
  follows `assign.radius.surface`, as a Card's does.

  The system card, the theme and screen skills and the theme tools name settings an agent looks for
  by its own words: a full-width Button, taller controls, heading and label weights, a bottom tab bar,
  a bottom sheet, card padding and shadows. `theme propose` reads "pill" as pill controls
  (`overrides.assign.radius.control`) and "bold headings" as a heavier `titleWeight`.

- 63fd8de: Copy the bounded-depth no-build loader into new and updated elements installations.
- a319300: A run-time screen can load only the members and the generated vocabulary fragments its host admits.
  A React host selects tree-shakeable definitions from `@polymorph/react-ui/screen` with
  `createScreenMembers` and draws them with `SelectiveScreenView`; that selection is the view's
  default allowlist. `ScreenView` is unchanged: it draws any member map against the complete
  vocabulary, and a map from `createScreenMembers` too. `<poly-screen members="…">` loads the same
  selective metadata, and the complete vocabulary with no `members`. Streaming text updates are
  coalesced to one render per animation frame, and the final update still flushes at once. React
  member handles enter the agent registry only while a bridge exists, and name tips share one
  delegated page controller instead of listeners on each control.

## 1.0.26

### Patch Changes

- bb6dfc9: Each package's README says that the rules keep code to the decisions the product's theme holds, and
  names the declared way to make a one-off: the exception ladder, from a variant to a `<Bespoke>` zone.
- 383366e: The README, and this package's own, have a section for a team, or an agent, weighing whether to depend on Polymorph: how young
  it is, which checks hold its quality and how to run them, what it stands on, what an app keeps if
  the project stops, and whom it suits.

## 1.0.25

### Patch Changes

- 62186f8: The system card gives a short union's values beside its prop (`size=sm|md|lg`, `level=2|3|4`,
  `gap=0–10`), where it gave the prop's name alone, and its opening names
  `polymorph component <Name>` (MCP `get_component`) for the types. It no longer lists each
  member's `agent:` segment: one sentence says the `agent` field of `polymorph component <Name>
--json` holds a member's contract, and the agent-bridge skill lists every member's segment in
  `references/members.md`. The card names no command or file of polymorph's own repository: when no
  member fits, it sends an app to the exception ladder, an issue for a new member and
  `polymorph add` for a copy of a member's source, where it named `pnpm new:member` and
  `CONTRIBUTING.md`. It states the `'use client'` rule as one that binds a member's source and a
  vendored copy. The React card is about 44,600 characters, about 11 thousand tokens, which the
  description of `get_system_card` now says.
- 041a332: `polymorph add` ends with the command that installs what it added: the packages it wrote into
  `package.json`, by name, and `pnpm install`, `npm install`, `yarn install` or `bun install`, as
  the project's lockfile or `packageManager` field names. With no `package.json` to add them to, it
  gives each package with its range. When it added no package, it says nothing to run.
- 041a332: `polymorph agents` writes the SwiftUI and Compose skill, `polymorph-native`, only into a project
  that holds an iOS or Android app at its top, or with the new flag `--native`, which the record
  keeps. A rerun in a web project removes the native skill an earlier release wrote, unless it was
  edited. When Claude Code has the polymorph plugin installed and enabled for the project and no
  earlier run wrote `.claude/skills/`, `agents` leaves that directory out, since the plugin gives
  Claude Code the same skills, and says so. Skills an earlier run wrote there stay and are updated,
  whoever runs it. The new flag `--no-claude-skills` removes them and is recorded in
  `polymorph/agents.json`, so no later run writes them. A web project set up for Claude Code, Codex
  and Cursor gets 54 files instead of 62, and 30 with the plugin or `--no-claude-skills`.
- 041a332: Every verb reads its flags from the list its `--help` prints. A flag the verb does not take is
  refused by name, with the nearest one it does (`polymorph init: it takes no flag "--frameowrk" —
did you mean \`--framework\`?`) and the usage, and exits 2; before, `init`, `add`, `update`,
`agents`, `check`, `theme`and`icons`read it as an argument.`--flag=value`is read as`--flag value`by every verb, and`--` ends the flags.
- b7f519d: The pre-paint module `polymorph add`, `init` and `update` write (`themes/prepaint`) also exports
  `PREPAINT_HASH`, the hash source (`'sha256-…'`) of `PREPAINT_SCRIPT`. A page whose Content
  Security Policy allows no inline script lists it in `script-src`. `polymorph update` rewrites the
  two together, so the hash follows a change of a system's default mode or of the release.
- c422f14: The tools say when the project holds another release of polymorph than they are. Every verb but
  `init`, `update`, `diff` and `mcp` prints one line on stderr naming both releases, where the
  project's was read (its vendoring manifest, `node_modules`, or a range in `package.json` that does
  not admit the tools' release), the command that moves the project, and the one that runs the tools
  at the project's release. The answer on stdout does not change, nothing is refused, and a
  directory with no polymorph in it gets no line. The MCP server started with `--project` adds the
  same line to its instructions. `@polymorph/cli` exports `projectRelease`, `releaseNote`,
  `releaseInstruction` and `newerRelease`.
- fc4004c: `polymorph add`, `update`, `init` and `agents`, and an elements install's copy, check where
  each path they write or delete resolves on disk before they write anything, as the MCP server's
  write tools already did, with the same function. A vendored directory that is a link to a
  directory outside the project, such as `src/polymorph`, is refused, and the refusal names the
  path: `"src/polymorph/controls/Button.tsx" resolves outside it`. Nothing is written or deleted
  there, or anywhere in the project, before the refusal. A file the project owns that is such a
  link, `package.json` or a lint config, is left as it is, and the output says so. A path given
  after `--out` (`theme emit`, `theme schema`, `icons`, `render`) is still written where it names,
  and `theme emit` and `theme schema` now create its directories, as the other two did.
- 1c0ba20: `polymorph component <Name>` prints a `Find it in a test` section: the Testing Library query that
  finds each part of the member, from its behaviour contract, such as
  `getByRole('dialog', { name: title })` for a Dialog's panel. The MCP tool `get_component` answers
  the same as `find`, each part with its `role`, the prop its `name` comes from, the state it is
  stated in and the `query`. Both read the rows the docs site's Testing page draws.
- 0b51c63: One rule decides which addresses content may hold, and the engine exports it as
  `contentAddress(raw)`, with `CONTENT_ADDRESS_SCHEMES`. An address is `http`, `https`, `mailto`
  or `tel`, or a path inside the app (`/x`, `./x`, `../x`, `?x`, `#x`), read after the spaces at its
  ends are stripped; anything else is refused. Markdown's links and pictures, a stored document's
  links (`richTextHref`) and a run-time screen's addresses now follow it, so some inputs answer
  differently:

  - Markdown refuses a bare name (`page.html`) and `//host/x`, which a browser reads as another
    host, and now allows `tel:`.
  - A stored document's link that holds a control character anywhere (`java\tscript:`, a newline
    at its end) is refused rather than cleaned.
  - A run-time screen refuses an empty address, a bare name, `//host/x`, `/\host/x` and an address
    that starts with a no-break space. The run-time card and the run-time skill say which paths
    pass.

- 7b2edff: The theme's stylesheet writes a fallback face for each web font a pairing names: an `@font-face`
  rule that draws Arial, Times New Roman or Courier New scaled to the web font's mean advance and set
  to its ascent, descent and line gap. Each font stack names it right after its web font, so text
  laid out before the web font arrives keeps its line breaks when it swaps in. A system document's
  font slot takes optional `metrics` (`{ unitsPerEm, ascent, descent, lineGap, xWidthAvg }`, as
  Capsize writes them) for a family the house catalogue does not measure; without them, the slot's
  stack is as it was. The token document and the native sources do not change. A sheet compiled by
  `polymorph add` or `polymorph init` gets the faces from `polymorph update`.
- 77ef67c: `measureLayout` from `@polymorph/engine/testing`, and the faults `render_screen` and
  `polymorph render` return, report two more faults:

  - `stretched-control`: a button or a link drawn as a button that a column stretches past 40rem
    and to more than three times its label's width. A control in a column no wider than 40rem, a
    phone form or a dialog's footer, fills it as before. A control another member draws, a row of
    an Accordion for one, is not measured. Put the control in a column that does not stretch it
    (a `Stack` with `align="start"`, an `Inline`), or in a `Grid` whose columns are its measure.
  - `blank-region`: a picture that did not load, a frame whose page has loaded and draws nothing,
    or a member, or an element named as a picture, at least 48px each way that draws no text,
    picture, control or painted box. A frame not yet given its page, and a member that holds a
    live region (an empty ChatThread), are not measured.

  `measureBlankRegions()` returns the second fault alone, for a check that reads a page for it
  without moving focus.

  An outline cut by the page's edge is no longer reported for a control inside a region that pans
  along that axis, a tab strip for one: the region scrolls to it, and its own edge is still
  measured.

- 76d7e00: `get_component` answers with the member as one framework reads it, and its default answer is about
  half the size it was. `framework` names the framework; omitted, it is the project's (the one its
  install manifest records, or whose vocabulary its `package.json` depends on), and React's in a
  server with no project. The answer holds that framework's entry in `frameworks` and its members and
  packages in `dependencies`, and leaves out what only this repository has: `files`, `spec`, the other
  frameworks' entries with their sources and file closures, and the recipe's `tokens`,
  `requiredSelectors` and `specOrder`. `full: true` answers with the registry's whole entry, as the
  tool did before. `names` reads several members in one answer, `{ components, types, unknown? }`,
  with each data type once; `name` works as before, and no field is renamed. `source: true` returns
  the framework's own files. `polymorph component` takes several names, passes `--framework` to the
  tool, and takes `--full`.
- 76d7e00: The MCP server costs a client less before its first call and answers in less text. Its
  instructions and tool list are about a third shorter: how each framework reads a prop, and how a
  tool that reads code tells its framework, are said once in the instructions instead of in each
  tool's description. Every answer is JSON with no indentation. The server answers `initialize` and
  `tools/list` without loading the red rules, TypeScript, Prettier, Playwright or a member's source,
  whether it is started read-only or for a project: each tool loads its modules the first time it is
  called, and the registry's install module loads TypeScript on its first parse. Once the package is
  on disk, the server answers `initialize` in about a tenth of a second, where it took about a third
  of a second. `@polymorph/mcp/stdio` and `@polymorph/mcp/oneshot` start the server and the one-shot
  caller without loading the tools. The plugin starts the server from the package's `polymorph-mcp`
  bin (`npx -y --package @metamorph-labs/polymorph@<version> polymorph-mcp --read-only`), which loads
  less than `polymorph mcp`, from the same copy of the package.
- 76d7e00: `validate`, `fix` and `fix_file` describe each rung of the exception ladder once per answer. A
  violation's `climb` lists its rungs as `{ rung, name }`, and the answer's new `ladder` holds each
  rung its reports name, `{ rung, name, summary, declaredAs }`, in the ladder's order. A reader of
  `climb[].rung` and `climb[].name` reads the answer as before; one that read `summary` or
  `declaredAs` from a violation's `climb` reads it from `ladder`. `@polymorph/mcp` exports `NamedRung`
  beside `Rung`.
- 0d7f4a2: Each package's page on npmjs.com now opens with the name it is published under, the
  `npm install` line with the `@polymorph/` alias the docs' imports use, a short example, the
  framework version it needs, and links to https://polymorph.dev and `docs/consuming.md`. What is
  about building and testing the package in the repository follows, under a heading that says so.
  Every package names https://polymorph.dev as its homepage. `@polymorph/react-ui`'s description
  says it ships compiled JavaScript, and `@polymorph/elements-ui`'s README says jsDelivr and unpkg
  serve its no-build files at each release. Nothing in the packages' code changed.
- ef51ccb: A page ships the icons and the recipes it uses, and nothing an application writes changes.

  - **A build keeps the drawings of the icon roles its code names.** A foundation holds a drawing
    for every house role, about 5 kB of every page that draws one icon. In an application built with
    Vite and the React, Vue, Svelte or Solid packages, `polymorphTheme` now reads each module that
    stays in the build for the roles it names as strings, keeps those drawings in the page's script
    and writes the others into a chunk. A role no module names, one that arrives as data while the
    page runs, fetches that chunk once and draws when it arrives; a fetch that fails is tried twice
    more, further apart, and reports no error. A page rendered on a server holds every glyph in its
    markup, and in React, Vue and Solid a hydration keeps the server's drawing of such a role, with
    no mismatch, until its own arrives. `houseIcons: 'all'` keeps every drawing in the script, for
    an application whose icons mostly arrive as data. A server's build, the dev server, a build
    that bundles the custom elements or the run-time screen, an Angular application and a Next.js
    application hold every drawing, as before. New from `@polymorph/engine`: `iconDrawing`,
    `leftOutIcons`, `iconsLeftOut` and `iconsAwaited`. The Vue and Svelte
    gateways now draw again when a brand set is registered after they drew, as Solid's does.
  - **A page with no build fetches the recipes of the members it draws.** `dist/cdn/` gains
    `polymorph-base.css` (the base layer, the host rule and the rules for an element that has not
    rendered, half a kilobyte) and a stylesheet beside each chunk that holds recipes, which the chunk
    loads and waits for before its elements render. A page that links `polymorph-base.css` in place
    of `polymorph.css` loads about 7 kB of CSS for one Button, theme included, where it loaded 61 kB.
    `polymorph.css` is unchanged apart from one custom property, and a page that links it fetches no
    other stylesheet. `polymorph init --framework elements` writes a page that links
    `polymorph-base.css`. A page that loads `polymorph-all.js`, or whose content policy refuses a
    stylesheet a script adds, links `polymorph.css`.

- 2a81c1a: The pre-paint script applies the device's scheme, and the worn system's default mode, where the
  browser blocks storage. It used to read storage and the device's scheme inside one `try`, so a
  browser that throws on `localStorage` (all cookies blocked, some private modes, a sandboxed
  frame) set no mode, and a reader with a dark device saw a light first paint. Each read of storage
  now has its own `try` and reads as nothing stored. `PREPAINT_SCRIPT`, `prepaintScript` and the
  elements' `prepaint.js` all change. An app that inlines a copy written by `polymorph add` or
  `polymorph init` (`prepaint.ts`, or the script in `index.html`) gets the new one from
  `polymorph update`.
- 2703777: A prerendered page that links `polymorph-base.css` paints its members styled before
  `polymorph.js` runs. `polymorph prerender` and `prerender()` write, after the base link, a
  `<link rel="stylesheet" data-polymorph="sheet">` for each stylesheet the page's prerendered members
  need, at an address beside the base link's, and a second run replaces them. A page that links
  `polymorph.css` gets none, and the warning is now for a page that links neither. A fragment gets no
  link: its report holds a `sheets` entry naming the stylesheets the page that holds it links. The
  no-build files gain `sheets.json`, each tag's stylesheets in the order they apply, and a chunk no
  longer fetches a stylesheet the page already links.
- ea9e1de: `polymorph prerender <page.html...> [--out <dir> | --write] [--dry-run]` renders each `poly-*`
  element of a page into the page, so it reads at its final layout before `polymorph.js` runs, and
  `prerender(html, options)` from `@metamorph-labs/polymorph/prerender` does the same for a server
  that writes each response; its `idPrefix` option starts the ids of a fragment the server places more
  than once in a page. When the script arrives, each element renders from the children the page wrote
  and replaces the server's markup in the same task, with no layout shift, keeping what a reader
  typed, checked, chose and focused in it; a morph that brings the server's markup again has the
  element render from what the page wrote. A prerendered page prerenders to itself. The verb reports
  each element it leaves as written (a closed overlay at the page's top level, `<poly-screen>`) and
  exits 1 only on a fault: a tag no element defines or an attribute its prop cannot read. `--dry-run`
  reports and writes no page, and a flag the verb does not take, or two pages `--out` would write to
  one file, is refused before anything is written. It warns when `<head>` links no `polymorph.css` or
  no theme sheet, or runs no pre-paint script, and inlines no CSS.
- 8442b60: `polymorph render --url http://localhost:5173/<path>` draws a page the project's dev server
  serves, at a phone and a desktop width, light and dark, and lists the layout faults measured in
  each beside the pictures, which go to `polymorph-render/<host>-<port>-<path>/`. The MCP tool
  `render_screen` takes the same address as `url`, in place of `spec`. Only an address on this
  machine is drawn (`localhost`, `127.0.0.1`, `[::1]`, a name under `.localhost`); the command line
  lets another host through with `--any-host`, and the MCP tool refuses one. A page that sends
  the window to another host, by a redirect or a script, is stopped there and not drawn. The page is drawn once
  its `load` event, the network falling quiet (up to 10 seconds), its fonts and two frames have
  passed, with `data-mode` set on `<html>` for each mode where the page has it.

  `render` and `render_screen` no longer need a system: left out, the screen is drawn in the
  project's own pairing, the first system and its palette in the Vite config's `polymorphTheme`
  call, or else the shipped pair `polymorph.json` records, and the answer's notes say which file
  named it.

- 4b27431: Every answer a red rule gives names a member, a prop and a value the vocabulary has, on the
  lowest rung that solves the need, and a law holds each one to the registry in every framework's
  spelling. Several reports answer differently:

  - A class or a style on `Stack`, `Inline` or `Grid` is answered with the member's own props at
    rung 1 (`<Stack p={5} align="center">`), not with its `patch` at rung 3. `Card` keeps its
    `patch` for its inset and radius.
  - A class or a style on another member names the props that set its look
    (`<Text size="…" tone="…" lines={…}>`, `<Heading level={…} size="…">`), or says that its own
    props do, where it used to name `variant` and `tone` on members that take neither.
  - `text-align` has no member prop: `<Stack align="center">` moves the block, and aligned lines go
    in a zone. A margin is the parent's gap, an `auto` margin the parent's `align="center"`, and a
    margin of 0 can go. A grid track is `Grid`'s `columns` where the tracks are equal and a zone
    where they are not; an offset is a zone; `line-height` and `letter-spacing` are the type step's.
  - A cut line is `<Text lines={…}>`, a scroll `<ScrollArea label="…">`, `flex: 1`
    `<Inline justify="between">`, a sticky box the member that stays in view, a readable width a
    page archetype or `<AppShell contentLayout="page">`, and a font weight `<strong>` inside `Text`.
    Each used to go to a zone or to a type size.
  - `align-items: baseline` is `<Inline align="baseline">`, and a grid's `align-items` is `Grid`'s
    `align`.
  - A length in a media or container query also names `<FilterBar fold="narrow">`.
  - In an Angular template a table part is written on its element, `<tr pmTableRow
[interactive]="true">`, and the `<option>` and `<textarea>` answers are in template syntax in
    Vue and Angular. Angular's `Textarea` `(change)` carries the value alone.
  - A `--pm-space-*` declared in application CSS is answered with one layout's own props (rung 1)
    before a density scope, and a control height with a control's `size`.

  The rules skill says the same for a margin and a card's inset.

- 76d7e00: `search_components` and `polymorph search` find a member by what other systems call it, from the
  alias table `design/aliases.json`, which now gives every member a few other names: `wizard` finds
  `Stepper`, `profile picture` finds `Avatar`, `key value` finds `DescriptionList`, `sidebar
navigation` finds `AppShell` and `SectionNav`, and `popup` finds `Dialog` and `Popover` before a
  date field. A word in a purpose counts where it starts a word, above a match inside one. Such a hit
  says what it matched (`` alias `wizard` ``). A query that matches nothing is answered with up to
  three members whose names are nearest it, each marked `nearest name`, and `polymorph search` says
  that nothing matched above them.
- ea9e1de: `polymorph init` reads the project it writes into. Inside an Astro, Next.js, Nuxt, SolidStart,
  Angular SSR or SvelteKit project it writes that project's framework when `--framework` is not
  given (on Astro, the first integration it finds), and refuses `--framework elements` with the
  package to use instead: such a host renders that framework's members on the server, and an
  element renders only once `polymorph.js` has loaded. `--force` writes the page with no build all
  the same, with a warning that points at `polymorph prerender`. The setup skill and the AGENTS.md
  block say which package each host uses and what shows before script runs, and the consumer guide
  has an Astro section: the server build bundles the `@polymorph` packages, so a member with no
  client directive brings its stylesheet.
- 364e9a2: A screen spec that writes an address whose scheme runs code or shows content the application did
  not write is refused when it is checked: `validate`, `emit` and `render` no longer accept
  `"href": "javascript:…"`, `data:`, `blob:`, `vbscript:` or any other scheme than `http:`,
  `https:`, `mailto:` and `tel:` in a link's target, a picture's or a recording's `src`, a poster or
  an avatar, nor an address that holds a control character. The fault names the prop and the lawful
  forms. Paths and bare names are left to the application, as before; the check of a screen drawn
  at run time (`@polymorph/screen`) keeps its stricter rule.
- 7d48e9f: A spec `validate` accepts is one `emit_screen` writes. `validate` with `spec` and `render_screen`
  now emit the screen for the framework, or for its native platform, and read it with the red rules,
  so a rule that reads the file as a whole, such as one opener on a page, refuses the spec there and
  not only at `emit`. Each report is given at the element of the spec it is about, or at its prop,
  and `emit_screen` returns the same placed `faults` when it refuses. `pnpm emit` prints the spec path
  beside the emitted file's line. `@polymorph/spec` exports the check as `checkSpec`.
- eed255b: The app `polymorph init --template app` writes, in every framework, tests each page with axe as
  well as the layout measure: `accessibilityFaults()` from `@polymorph/engine/testing` must answer
  with no fault, and `resetToasts` runs after each test. The app's dev dependencies gain
  `axe-core`.
- 7d48e9f: `validate`, `fix` and `fix_file` check code against the registry beside the red rules. A member the
  vocabulary does not have, a prop a member does not take, a literal value its type does not hold, a
  variant × tone cell the grid lacks and a required prop left out come back as violations of
  `registry/member`, `registry/prop`, `registry/value` and `registry/required`, each with its law,
  its rungs and the nearest lawful answer in the message and in `alternatives`
  (`` `Stack` has no prop `padding` — did you mean `p`? ``). They make `ok` false, and `fix` leaves
  them for the author. React and Solid TSX, Vue and Svelte components and Angular templates are read.
  A component the application owns or imports from another library, a spread, `aria-*`, `data-*`,
  `patch`, a computed value and an icon name a brand's declaration could add are left alone.
  `@polymorph/spec` exports the check as `checkCode`, and `@polymorph/rules/verify` exports
  `readElements`, which reads the members a file writes in any of those frameworks.

## 1.0.24

### Patch Changes

- 843a2c8: A palette can pin a brand's exact colours beyond the accent family. `pins.light` and `pins.dark`
  now also take the page and the surfaces (`bg.app`, `bg.subtle`, `bg.surface`, `bg.raised`,
  `bg.overlay`, `bg.inverse`), the neutral wash (`neutral.subtle`), the text roles (`text.primary`,
  `text.secondary`, `text.muted`, `text.disabled`, `text.inverse`), the link colour (`accent.text`)
  and the neutral borders (`border.subtle`, `border.default`, `border.strong`, `border.field`, each
  opaque or `rgb(r g b / a)`). A pin replaces the derived value exactly, in the stylesheet, the token
  document and the SwiftUI, Compose and Flutter sources. A role left derived follows it: a wash is
  placed past a pinned surface, derived text and edges are kept legible on it, and the link's
  underline is a pinned link colour. The contrast law holds a pin as it holds a derived value, and
  admission refuses a failing pair with its measured value and the pin named.

  `get_theme_axes` lists the roles as `pinRoles`, and the registry carries them. `propose_theme`
  takes `pins`, writes them into the palette as given, and reads the accent hue from the pinned fill
  and the neutral hue and tint from the pinned page; `polymorph theme propose` takes them as
  `--pins <file>`. The system card and the `polymorph-theme` skill say that a brand's existing
  palette is pinned, not approximated. `design/examples/damson/palette.json` is the worked example: a
  cream page and a deep-plum dark mode. The READMEs, the system card, the MCP server's texts, the
  skills, the `AGENTS.md` block and `init`'s output state that a brand's colours are pinned and its
  icons declared, and name the override that draws pill controls
  (`overrides.assign.radius.control`) and the exception that draws pill buttons alone.

- 843a2c8: An app brings its own icons on every web renderer without editing Polymorph. An icon declaration
  (`{ "roles": { "delete": "icons/trash.svg" }, "icons": { "damson": "icons/damson.svg" } }`)
  redraws house roles and adds names of the brand's own. The Vite plugin compiles it with
  `polymorphTheme({ icons: 'design/icons.json' })` and writes `icons.d.ts`, which makes each own name
  an `IconRole`. `polymorph icons <declaration> --out <file>` writes the same registration for an app
  without the plugin, or for a page with no build, whose `polymorph.js` now exports `defineIcons`.
  The compiler refuses a drawing off the 24 grid, painted with a colour, transformed, styled or
  scripted, and names the file and the fix. A shape is painted as its file paints it, by SVG's
  defaults: filled where the file names no `fill`, and stroked only where it gives a `stroke`, so an
  outline icon states `fill="none"` and `stroke="currentColor"`. New: `defineIcons`, `brandIcon`, `subscribeIcons`,
  `BrandIcons`, `IconDrawing`, `HouseIconRole` (`@polymorph/engine`), `resetIcons`
  (`@polymorph/engine/testing`) and `@polymorph/engine/icons`. `polymorph/no-external-icons` names the
  brand icon set as the answer for a meaning with no role, and allows `virtual:polymorph/*`. The
  system card and the theme skill say that a brand's icons are declared. An app that declares nothing
  draws what it drew before.
- 843a2c8: Admission warns about neutrals nobody chose. A palette that leaves `neutralHue` unset draws its
  page, surfaces, borders and text at the accent's hue, so a plum accent gives lilac greys.
  `admitTheme` now returns `warnings`, and gives one that names `neutralHue` and `neutralTint` where
  a reader sees the hue: at a `neutralTint` of 0.005 or more, or under a system that tints its
  surfaces. A warning never refuses a pairing. `polymorph theme validate` prints it, and
  `propose_theme` and `save_theme` return it as `warnings`. Stating `neutralHue`, the accent's own
  hue included, answers it.

  The shipped palettes `amethyst`, `carmine`, `ember`, `orchid`, `petrol` and `umber` now state
  `neutralHue` as their accent hue. Every colour they resolve is unchanged.

## 1.0.23

### Patch Changes

- 4d44413: `validate` and `polymorph validate` return `polymorph/bespoke-motion-tokens` as a warning with the
  motion token it names, and the `polymorph-rules` skill says that a zone's transition reads the
  motion tokens.

## 1.0.22

### Patch Changes

- 539a6e9: The base layer and the theme sheets are in the cascade layer `polymorph-base`, so an app's own
  stylesheets outweigh them.

  `base.css` (every vocabulary's copy, Angular's `@polymorph/angular-ui/base.css`, the copy
  `polymorph add` writes and the no-build `polymorph.css`) and every theme sheet (the Vite plugin's,
  `theme.css` and `pairings/` from `polymorph add`, `polymorph theme emit`, `installThemeCSS` and the
  no-build `themes/*.css`) put their rules in `@layer polymorph-base { … }`. A rule in no layer
  outweighs a rule in a layer, whatever its specificity and wherever it loads. Every member's
  stylesheet is in no layer, so members look as they did.

  - **An app moving to Polymorph one screen at a time** no longer needs a workaround such as
    `html body { … }` or leaving out the base layer: its own rules for `body`, headings, paragraphs,
    lists, `box-sizing`, `::selection` and `color-scheme` win over Polymorph's on the screens not yet
    moved. What those screens leave to the browser's defaults, the base layer still sets.
  - **An app whose stylesheets declare cascade layers**, Tailwind's among them, names
    `polymorph-base` before its own, so the base layer stays under all of them whatever loads first:
    `@layer polymorph-base;` above `@import "tailwindcss";`. Without the line, a layer named before
    Polymorph's sheets load loses to the base layer, as it lost to the unlayered base before.
  - **An app wholly on Polymorph** sees no change unless the page also loads a stylesheet with rules
    for those elements or for `color-scheme`, such as a library's reset or a page's own `<style>` on
    a page with no build. Such a rule used to lose to the base layer or the theme sheet where it
    loaded first or had a lower specificity, and now wins. Remove the rule, or put it in a layer of
    its own named before `polymorph-base`, to keep Polymorph's value.

  A member's title, description, error, hint, list and code block now set their own margin, as
  the base layer set them before, so an app's rule for a bare `p`, `h2`, `ul` or `pre` does not
  reach them. Each theme sheet is 26 bytes larger.

- d2992da: The lint fragments `add` and `init` write are `polymorph.eslint.mjs` and
  `polymorph.stylelint.mjs`, and each names its default export. In an app whose `package.json` sets
  no `"type"`, such as a Next.js app, Node no longer prints MODULE_TYPELESS_PACKAGE_JSON on every
  lint, and `eslint-config-next` no longer warns `import/no-anonymous-default-export` on them. An
  app with no ESLint or Stylelint config gets `eslint.config.mjs` and `stylelint.config.mjs`. `add`
  and `update` relink a config that imports `./polymorph.eslint.js` or extends
  `./polymorph.stylelint.js` to the `.mjs` file and delete the `.js` fragment where it is as
  installed; one the app has edited is kept and reported. An app that copied the fragments by hand
  copies the `.mjs` files and changes the two names in its configs.

  The theme skill and `docs/theming.md` say how a vendoring app makes its own theme the only one:
  `update` puts back every shipped system and palette `polymorph.json` lists, so the app deletes
  the shipped names from `systems` and `palettes` there and runs `update`, which deletes their
  documents as installed and compiles the theme without them.

  `polymorph add` links its ESLint rules into a config that exports a variable, the shape
  create-next-app writes (`const eslintConfig = defineConfig([…]); export default eslintConfig`),
  instead of stopping with the lines to paste.

- 0166d29: The system card and the screen skill say two things an app had to find out by hand.

  - A date or time prop takes `CalendarDate`, `CalendarDateTime` or `Time`, and every framework's
    foundation exports all three (`import { CalendarDate } from '@polymorph/react'`, or
    `@polymorph/vue` and so on). An app does not install `@internationalized/date` itself. An app
    that did can import the class from its foundation and remove the package, so only the copy the
    members use is installed. On a page with no build, a date or a time is an ISO 8601 attribute.
  - A member binds no listener or attribute it does not declare. The Vue card now says so for
    listeners as well as `class` and `style`: `@submit` on a `Stack` drawn as a form does nothing,
    and vue-tsc does not report it. Stack takes no submit handler in any framework. A form that is
    not a page is the app's own `<form>` with `noValidate` around the members, whose submit handler
    calls `preventDefault()`; a page's form is `FormPage`'s `onSubmit`. Stack's `as` documentation
    says the same.

- 3d48182: An app can move to polymorph a screen at a time. It lists the moved files in `moved` in its
  `polymorph.json`, as paths or globs from the root; on the packages route the file may hold only
  that list. Then:

  - `polymorph.eslint.js` and `polymorph.stylelint.js` hold only the listed files to the
    application rules, reading the list each time the lint runs. `no-ghost-tokens` still reads every
    stylesheet. Without the list every file is held, as before; an empty list holds none. Fragments
    written before this release hold every file until `add`, `update` or `init` writes them again.
  - `polymorph check` reads only the listed files and notes how many it left out. It also takes
    several paths now, each a directory or a file: `polymorph check src/views/Settings.vue
src/settings`. Its `--json` report adds `moved`, and `dir` joins the paths it was given.
  - `polymorph agents` writes an `AGENTS.md` block that says which files the red rules hold while the
    list exists, and stops saying so once it is removed.
  - `add` and `update` keep the list in `polymorph.json`. A `polymorph.json` that holds only the
    list records no install, so `diff` and `update` say nothing has been installed.
  - The `polymorph-setup` skill has a new reference, `references/moved.md`, with the procedure: the
    list, the old screens left as they are, the base stylesheet beside the old CSS, old element rules
    kept off moved pages, the old shell's padding around a page member, one light and dark choice
    through `setMode` and `watchMode`, and what to remove when the app has wholly moved. The packages
    reference says to install `stylelint` beside `eslint` even in an app that lints only with ESLint,
    because the ESLint fragment loads it.

  `polymorph agents` in an app with no polymorph package yet reads the app's own framework from its
  `package.json` (`vue`, `svelte`, `solid-js`, `@angular/core`, or `react` and `next`) before it
  falls back to React.

  On the vendoring route, a system or palette the app saves under its own name in
  `<dir>/themes/systems/` or `<dir>/themes/palettes/`, with its file named by its document's `name`,
  is compiled by `add` and `update` beside the catalogue's and recorded by name in `polymorph.json`.
  It comes first, so the pre-paint script opens in it and the lint fragments take its values. No
  command writes or removes it, and `update` no longer drops it as a name that stopped shipping. A
  font it names that `package.json` lacks is named in a note.

  On the packages route, `polymorph theme emit <system.json> <palette.json> --lint` writes the
  theme's token values into `polymorph.eslint.js` and `polymorph.stylelint.js`, so after a rebrand a
  report names the token nearest a raw value in the app's own theme.

  `polymorph render --system` and `--palette` take the path of the app's own system or palette
  document as well as a shipped name, and `render_screen` takes the documents themselves (with
  `moreContrast`, the partner an own palette names). A theme with an own half is admitted under the
  theme's laws and drawn in the sheet admission compiles; an unlawful one is not drawn, and the
  answer names the law. A font family no shipped system uses is drawn in its fallback stack, and
  the answer's `notes` say so.

- 04dd289: A native screen spec takes a Badge with no children (a dot), and an input typed `12 | 24` binds
  TimeInput's `hourCycle`: a union of number literals maps to the member package's enum of those
  raw values, `PMTimeInputHourCycle` on iOS and Android.
- 7dcb1e4: `polymorph update` keeps the base stylesheet in an install whose only themes are the project's own.
  Before, an install that dropped the shipped system and palette from `polymorph.json` lost
  `base.css`, and its theme module no longer imported it. The setup and theme skills now name the
  Next.js route under the packages route, read the mode with `useMode` in React, carry an old stored
  choice of mode into `pm-mode`, and give a title weight as a font weight such as 600.
- 284437b: The screen spec check refuses an Image with `width` and no `height`, or `height` and no `width`.
  Image reads the two together as the picture's ratio and ignores one alone, so such a screen drew
  the picture at a size its author did not ask for.
- 47cdd77: The screen spec check reads a prop typed by one of the vocabulary's named function types
  (TagInput's `countLabel` and `removedLabel`, Stat's `deltaLabel`, Stepper's and Command's
  `spoken`) as taking an action, as it reads TagInput's `removeLabel`. It used to read them as
  data and refuse the action a spec bound to them.

## 1.0.21

### Patch Changes

- 3e42c0e: The `AGENTS.md` block that `polymorph init` and `polymorph agents` write names the project's
  typecheck, lint and build as the checks a change passes, for the scripts its `package.json` has,
  and says that only the typecheck catches a prop a member does not take. `validate` and `check`
  run the red rules, which read no types, so an agent that ran only them could finish a screen
  whose member received a prop it does not take.

## 1.0.20

### Patch Changes

- e1cc465: AppShell and Skeleton state their roles and names in their behaviour contracts, so the registry's
  `behaviour`, the system card and the site's testing page list them: AppShell's skip link (a link
  named by its text), its navigation, banner and main landmarks and its polite status region;
  Skeleton hidden when decorative, and a `status` named by `label` when it has one. The conformance
  law runs each statement on every web renderer.
- 8c3f8da: A screen emitted for Vue, Svelte, Solid or Angular types an input that is a node (`ReactNode` or
  `ReactElement` from `react` in the spec) with the framework's own node type and imports it from
  there: `VNode` from `vue`, `Snippet` from `svelte`, `JSX.Element` from `solid-js`, and
  `NodeTemplate` from `@polymorph/angular-ui`. Each draws the node where the spec binds it: Vue as
  `<component :is>`, Svelte with `{@render}`, Angular through `NgTemplateOutlet`. These screens
  imported the type from `react`, which those apps do not install, and Vue and Svelte wrote the node
  out as text.

  An Angular screen whose member has a node-typed prop and text between its tags is emitted; the
  emitter threw on it.

  A SwiftUI screen writes a table's body as `PMTableBody`, the view the member package declares. It
  wrote `PMTable.Body`, which does not exist, because SwiftUI's `View` reserves the name `Body`.

- 5445807: `emit` formats a web screen it prints with the Prettier config that applies in the current
  directory, as it formats one it writes with its path's config. A printed screen was formatted with
  Prettier's defaults (double quotes, semicolons), so a project that redirected it formatted it again.
- 0fdef85: A screen spec's slot whose one value is a `$when` is now absent while no answer draws, on every
  emitter. Before, the slot was always passed and drew nothing, so the member ran its "slot given"
  branch: an AuthPage drew an empty description and a back row, a Card an empty media part. TSX
  writes `undefined` where it wrote `null`; Vue writes a `<template v-if>` for each answer; Svelte
  passes a snippet or `undefined`, the snippet declared at the top of the markup or, inside a
  `$each`, in the list's block; SwiftUI writes `test ? AnyView(…) : nil` and Compose
  `if (test) { { … } } else { null }`. Angular already read such a slot as empty. Emit a screen again
  to take the change; a slot whose value is anything else is written as before.
- 19b0014: `polymorph init <dir> --platform ios` and `--platform android` write a native app from the
  platform's starter, so a new app on every platform is one command. The app carries its own name
  (`--name`, by default the directory's name as `MyApp`), its bundle identifier or application id
  (`--id`, by default `com.example.<name>`, a placeholder no store accepts) and, on Android, its
  Kotlin package (`--package`, by default the application id) in place of the starter's, in the
  files and in their paths: the Xcode project, its targets, scheme and products, the library and the
  types on iOS; the Gradle project, label, theme, namespace, `package` lines and source directories
  on Android. Polymorph is named at the release the command line is: by URL, `from:` that release,
  in `Package.swift`, and by its JitPack coordinates in `app/build.gradle.kts`, with the starter's
  `includeBuild` block left out. An Android app also gets the Gradle wrapper. Each name is held to
  what the platform takes, and on iOS a name whose Swift module the Mac's SDKs or Polymorph ship is
  refused (`Home` would make `HomeKit`). `--platform web` is the default and writes what `init`
  wrote before; the web flags are refused with a native platform, and the native ones without it.
  The published tools carry both starters in one bundle, `starters.json`.

  The starters now read the same in the repository and in a written app: each README's last
  section describes the starter in this repository and is left out of an app, the iOS starter's
  `emit.sh` runs the command line at the release `Package.swift` names, as the Android one does, and
  the comments that told a person how to copy and rename the starter by hand say what `init` does.

- 6fa9499: `polymorph init <dir> --template app` writes a starter in place of the welcome screen, for React:
  an AppShell whose two destinations are a rail at frame widths and a bar along a phone's foot, a
  ListPage of four rows and a SettingsPage with the ModeSwitch, the app's own router (the History
  API, a few lines) given once to `PageTransitions`, and a test that measures each page with
  `measureLayout` at 375px and 1280px in Vitest's browser mode. The manifest adds a `test` script
  and `vitest`, `@vitest/browser-playwright` and `playwright` as dev dependencies, and nothing the app
  runs with. `--template` with a `--framework` other than React is refused, and an unknown template
  name is refused with the names there are. Without `--template`, `init` writes what it wrote before.
  The setup skill names the starter, and the screen skill says where a new page goes in one.
- fc2b872: `polymorph init <dir> --template app` writes the starter in Vue, Svelte, Solid and Angular as well
  as React: add `--framework vue`, `svelte`, `solid` or `angular`. Each is the React starter in the
  framework's idiom, with the same members, words and test: an AppShell with a ListPage and a
  SettingsPage, a small router of the app's own given once to the foundation's `PageTransitions`,
  and a layout test that runs `measureLayout` over each page at 375px and 1280px in Chromium
  (`npm test`). The files are `src/App.vue`, `src/App.svelte`, `src/App.tsx` or `src/app.ts`, a
  `src/router.ts`, two pages under `src/pages/`, the test and `vitest.config.ts`; the manifest adds
  the `test` script, `vitest`, `@vitest/browser-playwright` and `playwright`.

  Before, `--template app` with another framework was refused. With `--framework elements` it is
  still refused, with a message that a page with no build has no starter and the command that
  writes the example page. `init` now checks that the framework ships every member the starter
  uses before it writes anything, as it does for the welcome screen.

  The `polymorph-setup` and `polymorph-screen` skills say the starter is written in every framework
  with a build; run `polymorph agents` to take the new texts.

- fba7856: `@polymorph/engine/testing` exports `measureLayout`, the layout measure `pnpm layout` and
  `render_screen` run. A screen test in Vitest's browser mode calls it in the page it rendered
  into, at the window it set with `page.viewport`, and gets the page's layout faults: a page or
  region that scrolls sideways, text a box cuts, a control a box hides, a small control beside
  another, two members that touch, a focus mark that cannot be seen. `docs/consuming.md`, "Layout
  faults", has an example.

  The measure reports a new fault, `broken-figure`: a number, with its sign, currency or unit, laid
  over more than one line. `render_screen` reports it too. A screen that answered with no fault can
  now answer with one where a member breaks a figure too wide for it.

- fb2cea4: `measureLayout` (`@polymorph/engine/testing`, and the measure `render_screen` answers with) waits
  for the page's motion to end before it measures: every running animation that ends, up to three
  seconds. A page that is still fading in as it arrives is measured as it will stay, so its controls'
  focus marks are no longer reported as unseen. A loop, such as a spinner, is not waited for. A test
  that waited for the fade itself before calling the measure can drop that wait.
- a050ef7: `polymorph/no-raw-styles` answers two cases with the route that applies to them.

  - A length in a media or container query (`matchMedia('(width < 30rem)')`, an `@media` key) is a
    breakpoint, not a space step. Its report says members follow the width themselves, names
    `docs/layout.md`, and offers the layout members that adapt to their container, where it used to
    offer `gap={…}` and `p={…}`.
  - A `className`, `class` or `style` on a member says which rung answers it. One that sets a space
    or a radius step names the member's `patch` (`p-0` on a `Card` is
    `<Card patch={{ p: 0 }}>`, rung 3). Otherwise the report names the `patch` on a member that
    takes one, the member's own `variant` and `tone` on one that does not (rung 1), and a
    `<Bespoke>` zone for any other look (rung 4).

  The rule reports the same code as before, and only the messages change. A test that matches the
  old text of either message needs the new text.

- c8ed0d9: Selected rows, days, commands and navigation items are one step deeper in every light theme that
  has a hue. `selection.bg`, `selection.surface` and their hover steps are now the accent wash
  placed past `bg.subtle` as well as past the surfaces. A navigation rail is `bg.subtle`, and in
  light mode its current item had the rail's own lightness, so an accent with little chroma marked
  nothing: in pebble/umber the selected fill moves from `#f8f4f0` to `#f0eae3`.

  Dark themes do not change, and a system with no hue still selects with its ink. The wash law
  holds `selection.bg` and `selection.bgHover` at least ΔL 0.025 past `bg.subtle`. Text on a
  selected fill keeps its colour and still clears the contrast floors. The Swift, Kotlin and Dart
  token sources carry the new values.

  A guest pairing that pins a colour drawn on a selected fill is judged against the deeper fill and
  may need its pin moved.

- e0882ca: The agent skills name the forms a screen now has: a `ListPage` with `body="bare"` for a collection
  of cards, a card's and a detail page's `media`, the router given once to `PageTransitions`, AppShell's
  `compactNavigation="bar"` on a phone, and `measureLayout` and `focusAfter` from
  `@polymorph/engine/testing` for a screen's tests. The SwiftUI reference names `PMTableBody`, the
  Foundation date bridges of `PMCalendarDate` and the image loader Image and Avatar read. The native
  skill's example of a part a phone does not carry is AppShell's `NavGroup` and `UserCard`: Table's
  `Head`, `Body` and `Foot` are carried now, and `pnpm agents` refused to write the skills while the
  text said they were not.
- c07397d: A screen spec draws a list and a case from its inputs, and a native screen takes a view the app
  passes.

  - `{ "$each": "replies", "as": "reply", "key": "id", "element": { … } }` draws the element once
    for each item of a list input, in order; bindings inside it read the item (`reply.body`). Every
    web emitter writes its framework's loop (`map` with a key, `<For>`, `v-for`, `{#each}`,
    `@for`), SwiftUI a `ForEach`, and Compose `forEach` with `key`.
  - `{ "$when": "status", "cases": { "open": …, "solved": … } }` draws the case its value names: a
    boolean's `"true"` and `"false"`, or the literals of an input typed as a union of string
    literals. There is no operator: the store decides, the spec says what each answer draws.
  - `{ "$": "onOpen", "with": ["reply.id"] }` calls an action with the item of an enclosing
    `$each`, then with as many of the event's arguments as the action takes.
  - The check refuses each form where nothing is drawn, a list that is no list, a case the type
    never takes, an item read outside its list, and a main Button an `$each` repeats in one
    section. A binding with an index is refused with the route: `$each`, or an input of its own.
  - On iOS and Android an input typed `ReactNode` (from `react`) is a view the app passes: a
    parameter of the view after the model and the actions (`let composer: PMContent`), drawn where
    the spec binds it. Before, it passed the check and the emitter refused it.
  - The native type table maps `Readonly<T>`, `Record<string, V>` and a union of text and numbers
    the member package names (`string | number` is `PMChartValue`), so a chart's rows are an input
    on iOS (`[[String: PMChartValue?]]`).
  - A screen drawn at run time draws neither form: `checkScreen` and the walk report each as a
    fault and draw nothing in its place.

  Nothing an existing spec emits changes.

- 3b0ec5a: Every refusal of a screen spec says what to write instead.

  - The native emitter's refusals name the lawful form: an input bound to a prop of another type is
    told the prop's type and which vocabulary types to import for it (`ChoiceValue` from
    `@polymorph/react-ui`), a value no case holds lists the cases, an object lists its fields, and a
    variant and tone that name no one cell list the cells.
  - `ariaLabel` on a member is told that a spec names the prop as the web does, `aria-label`, which
    Swift and Kotlin write as `ariaLabel`.
  - A binding to an input the screen does not declare says to declare it; an exception at the wrong
    rung names the rung; an exception on a member that takes none says to remove it.
  - `docs/screen-spec.md` is the format's reference, written by `pnpm spec:reference` from the
    schema, the native type table and the check's own words, and held fresh by a law.

- c17f7ee: The component specs the tools hand an agent say what the members do: Input's and OTPInput's rest
  edge is `--pm-border-field`, the edge the contrast law holds at 3:1; Rating's two colours are held
  to WCAG's 4.5:1 as well as APCA; Button names the layout measure where it now lives
  (`measureLayout`, `@polymorph/engine/testing`).
- fd0f0b6: Every dark theme looks different: its washes are now lighter than the surfaces they sit on. A
  wash is the tinted fill of a soft badge, an avatar's initials, an alert, a banner, a soft button,
  a selected row and a selected list item (`accent.subtle`, `{tone}.subtle`, their hover and
  pressed steps, and `selection.bg` and `selection.surface` with their hover steps). In dark mode
  they were drawn at the ladder's steps 3 to 5, so the resting wash had the lightness of a card and
  was darker than a raised surface or a popover: a soft badge or an avatar on a card looked like a
  hole in it.

  A wash's lightness is now derived from the surfaces it is drawn on (`bg.app`, `bg.surface`,
  `bg.raised` and `bg.overlay`). In dark mode the resting wash is 0.03 lighter in OKLCH than the
  lightest of them, and the hover and pressed steps are 0.015 and 0.03 lighter again. In light mode
  the wash is the same distance darker than the deepest of them. Its hue and chroma are the ramp's
  at that lightness. A law holds every pairing to it: each wash stands at least 0.025 past each of
  those surfaces, darker in light mode and lighter in dark.

  |                                                                                                      | Before                                                | After                                                                                                  |
  | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
  | Dark washes, rest / hover / pressed                                                                  | L 0.205 / 0.245 / 0.285                               | L 0.315 / 0.33 / 0.345 in a quiet system, 0.36 / 0.375 / 0.39 in a stark one (harbor, press, terminal) |
  | Light washes in a tinted or stark system (flint, glassmorphic, pastel, pop, harbor, press, terminal) | L 0.97 / 0.955 / 0.94                                 | one ladder step deeper, so they stand clear of the tinted page                                         |
  | Light washes in any other system                                                                     | unchanged                                             | unchanged                                                                                              |
  | `border.field` in dark mode                                                                          | white at 42%                                          | white at 43.5%, so a field still clears 3:1 on the lighter pressed wash                                |
  | `border.focusSolid` in dark mode with petrol or verdigris                                            | the palette's step that cleared 3:1 on the old washes | a lighter step, the first that clears 3:1 on the new ones                                              |

  Text on a wash keeps its colour and still clears the contrast floors.

  **A new colour role, `neutral.subtle` (`--pm-neutral-subtle`), is the neutral wash**, derived by
  the same rule and held by the same law. The members that draw a neutral mark on a surface read it
  instead of `bg.subtle`: a neutral soft `Badge`, an `Avatar` with no tone and an avatar group's
  surplus chip, `Kbd`, inline `Code` (and inline code in `Markdown` and `RichTextContent`), the chips
  of `TagInput` and `MultiSelect`, `EmptyState`'s icon well and a neutral icon mark in `Timeline`, on
  the web, in SwiftUI and in Compose. In light mode `neutral.subtle` is `bg.subtle`'s colour in every
  pairing, so these members look the same. In dark mode they stand lighter than the card under them.
  `bg.subtle` itself does not move: it stays the rail, the wells, a track and the hover fill of a row
  or a ghost button. `PMColors` has a `neutralSubtle` field in Swift, Kotlin and Dart: code that
  builds a `PMColors` by hand passes it. `PMTheme(tokenDocument:)` reads a document from a server
  that has not upgraded, which has no `neutral.subtle`, with its `bg.subtle` as the neutral wash.

  **A guest pairing derived from the engine moves with it** when it upgrades, with no change to its
  file. **A palette that pins `border.focusSolid` may now be refused** by admission (`admitTheme`,
  the Vite plugin, `polymorph theme validate`): a mid-grey ring that cleared 3:1 on the old dark
  washes can miss it on the lighter ones. The report names the wash and the ratio. Pin a lighter
  ring for dark mode and a deeper one for light, or remove the pin.

  The native token sources (Swift, Kotlin, Dart) carry the new values. An app takes the release and
  regenerates nothing.

- d784a78: Text and tonal colours have moved. The contrast law now holds every pairing to WCAG 2.x AA as
  well as APCA, with no role allowed to fall between them, so the colours the platforms' own audits
  measure (axe, Apple's accessibility audit, Android's Accessibility Test Framework) pass them.

  - **Every text role clears 4.5:1** on every surface it is drawn on, in both modes, at both stops
    of a gradient and on a glass pane: primary, secondary and muted text (placeholders are muted
    text), links, each tone's text on its wash and on the page, and the label on every solid fill.
    `text.disabled` stays exempt, as WCAG exempts inactive components.
  - **A control's edge clears 3:1** where it is the only thing that shows the control:
    `border.field` (a field, a checkbox, a radio, a switch's track), `border.strong` (the same edge
    under the pointer, a slider's thumb) and each tone's border (an invalid field's edge).

  What moved most. Light mode moved most, because there WCAG's floor is the higher of the two.
  Dark-mode text already cleared 4.5:1 and keeps its steps; in dark mode the shared fills, the
  edges and the focus ring move.

  | Role                                                                        | Before                                                                       | After                                                                                                                                                       |
  | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | solid fills (`accent.bg`, `{tone}.solid`) and their hover and pressed steps | L 0.62 / 0.588 / 0.556; a white label at 3.4:1 and up                        | L 0.55 / 0.51 / 0.47; a white label at 4.5:1 and up on every hue. The fills are the same in dark mode, so dark-mode buttons and solid badges are darker too |
  | `text.secondary`                                                            | L 0.556; 3.8 to 4.7:1 on `bg.subtle`                                         | L 0.47; 5.9 to 6.3:1                                                                                                                                        |
  | `text.muted`                                                                | L 0.588 (0.62 in a soft system); 3.2 to 3.8:1 on `bg.subtle`                 | L 0.51; 5.0 to 5.3:1                                                                                                                                        |
  | `accent.text`, `{tone}.text`, `selection.text`                              | L 0.556; from 3.9:1 on the pressed wash                                      | L 0.47; from 5.6:1                                                                                                                                          |
  | `border.field`                                                              | 1.0 to 1.3:1 on `bg.subtle` in light, 1.3 to 2.0:1 in dark                   | the neutral ladder's step 9 in light (about 4.9:1 on white), white at 42% in dark (4.1:1)                                                                   |
  | `border.strong`                                                             | a hairline step, 1.2 to 2.0:1                                                | step 11 in light, the dark ladder's step 9 in dark                                                                                                          |
  | `{tone}.border`                                                             | a pale hairline step at the tone's hue, 1.2 to 2.9:1                         | step 9 of the tone's ramp, 4.8:1 and up                                                                                                                     |
  | `border.focusSolid`                                                         | one colour in both modes in most hued systems; mid-grey in an achromatic one | the solid in light mode and a lighter step in dark mode in every hued system; the ink fill (near-black, near-white) in an achromatic one                    |

  A soft contrast temperament no longer draws lighter secondary and muted text: no lighter step
  clears 4.5:1, so every temperament shares the text steps and a soft system stays soft in its
  hairlines and surfaces. Amber and yellow fills read as ochre at the new lightness.

  The law states the new floors (`TEXT_MIN_RATIO`, `NON_TEXT_MIN_RATIO`, `BOUNDARY_ROLES`) and holds
  three more groups of pairings members draw: each tone's text on every surface, body copy and links
  on each tone's wash, and the control edges above. A report names the floor a pairing missed:
  `accent.contrast on accent.bg reached 3.44:1, floor is 4.5:1.`

  **A guest pairing derived from the engine moves with it**: a palette in another repository gets
  the new colours when it upgrades, with no change to its file. **A palette that pins a colour is
  held to the new floors too.** A pinned `accent.bg` whose label cleared Lc 60 and not 4.5:1 is now
  refused by admission (`admitTheme`, the Vite plugin, `polymorph theme validate`): darken the pinned
  fill until white reaches 4.5:1 on it, and pin its hover and pressed steps darker still.

  The native token sources (Swift, Kotlin, Dart) carry the new values. An app takes the release and
  regenerates nothing.

## 1.0.19

### Patch Changes

- f51f471: The skills that `polymorph agents` writes, and that the plugin carries, cover more of the system.
  Three skills are new: `polymorph-runtime-screen` (a screen a model writes while the product runs),
  `polymorph-agent-bridge` (an agent on the page that reads and operates the members) and
  `polymorph-native` (a SwiftUI or Compose screen). `polymorph-screen` gains references for a screen
  written in code and its container, a conversation with a model, charts and formatted text.
  `polymorph-setup` holds the packages route step by step, and `polymorph-theme` covers the theme
  documents, pins, a partner palette and `theme emit`. The block in `AGENTS.md` lists each skill with
  the job it is for. Run `polymorph agents` again to take the new files.

  `polymorph component <Name>` prints, under `## Types`, the fields of each data type the member's
  props name, and the tool `get_component` answers them as `types`: a prop typed `PromptTrigger[]`
  can be written from that one reading. `polymorph check` over a directory with no file the red
  rules read ends by saying that no file was read. It used to end "No violations.".

  `polymorph update` compiles the theme sheets again when a vendored system or palette was edited,
  as the generated theme module says it does. It used to answer "nothing to update" while no file
  had changed upstream. `polymorph update --force` compiles the sheets from the shipped documents it
  puts back. It used to leave the sheet compiled from the edited copy.

- 92cccc2: The date and time fields and `ArtifactPane` take the words they said to a screen reader in English
  whatever the page's language. Each is optional; left out, every member says what it said before.

  - `DatePicker`'s and `DateRangePicker`'s `messages` take `empty`, what an unfilled segment says as
    its value, and `DateRangePicker`'s also take `start` and `end`, the names of its two halves.
    `TimeInput` takes `messages` (`TimeInputMessages`, exported, `{ empty }`), as `MonthInput` does.
    On React the defaults stay React Aria's words ("Empty", "Start Date", "End Date"), which React
    Aria says in the page's locale; in Vue, Svelte, Solid, Angular and the elements they are
    "Empty", "Start date" and "End date". A host that already passes `messages` to the pickers needs
    nothing more for the words it passes; add `empty`, `start` and `end` to its catalogue to say
    those in its language too.
  - `ArtifactPane` takes `streamingLabel`, what its spinner says while the artifact is being
    written, "{title}: still being written" by default, on every web renderer and on SwiftUI and
    Compose, which say the string catalogue's sentence when it is left out, as before.

  The SwiftUI and Compose contracts carry the new `messages` fields and `TimeInput`'s `messages`.
  The native date and time fields say no value while empty, so they do not draw `empty`, and the
  SwiftUI range field names each of its two dates with `start` or `end`. `ArtifactPane`'s purpose
  on the cards is "A side pane for one artifact a turn produced", and `DateRangePicker`'s "A date
  range _field_: two segmented dates and a calendar popup".

- d017458: `Command` takes `spoken`, the words its status region says while the commands load and once some
  are shown, as a function of `{ loading, count }` (its type is exported as `CommandSpoken`). Every
  web framework and `<poly-command>` said "Loading commands…" and "4 commands" in English whatever
  the page's language. Pass `spoken` to say both in the app's words and number grammar; left out,
  the words are the same as before, and with nothing shown the region still says `emptyMessage`.
  `<poly-command>` takes it as a property. Command has no SwiftUI or Compose rendering, so nothing
  changes there.

  `CodeBlock` takes `copiedLabel`, what a screen reader hears after a copy, as `CopyButton` does.
  Every web framework and `<poly-code-block>` said "Copied" in English. Left out, it is "Copied" as
  before. The SwiftUI and Compose CodeBlocks take it too, and announce the string catalogue's
  "Copied" when it is left out, as before. In Kotlin, `PMCodeBlock` and `PMCodeBlockProps` take
  `copiedLabel` second, after `children`, so a call that passed `copyable`, `copyLabel` or `label`
  by position names them.

  The screen skill's reference names `spoken` and `copiedLabel` among the words a member takes; run
  `polymorph agents` again to take it.

- de9bd89: **A system's `defaultMode` now decides the mode of a reader who has not chosen one.** A guest
  system whose document says `"defaultMode": "light"` or `"dark"` opens a first visit in that mode,
  where it followed the device before. To keep following the device, write
  `"defaultMode": "system"` in the system document. A reader's own choice (`setMode`, a
  `ModeSwitch`) is stored and wins, as before.

  - Every house system that said `light` now says `system`, so it follows the device on a first
    visit, as it did. `terminal` says `dark`, and a first visit to a page wearing it opens dark.
  - `hydrateTheme(fallbackSystem, installed)` applies the worn system's default when no mode is
    stored, and no longer stores a mode on the first hydration. `InstalledCatalogue` takes an
    optional `modes`, each system's `defaultMode`; without it every system follows the device. A
    reader for whom an earlier release stored `system` on the first hydration keeps following the
    device. `setSystem` moves an unchosen mode to the new system's default. `getModePreference`,
    `readMode`, `useMode` and `ModeSwitch` show the default as the current preference.
  - `prepaintScript({ modes, system })` in `@polymorph/engine/runtime` builds the pre-paint script
    for a page that knows its systems' default modes, so a system that opens dark does not paint
    light first. `PREPAINT_SCRIPT` stays the script that follows the device. The Vite plugin
    (`@polymorph/engine/vite`) inlines the built script, and `virtual:polymorph/theme`'s `catalogue`
    carries `modes`.
  - `polymorph add theme:<system>` and `polymorph update` build the script from the installed
    systems' documents, patch it into `index.html`, and write it as `themes/prepaint.ts`, which a
    Next.js root layout imports in place of `PREPAINT_SCRIPT`. The theme module's catalogue carries
    `modes`. Run `polymorph update` to take both.
  - `prepaint.js` for a page with no build, and the page `polymorph init --framework elements`
    writes, carry the house systems' default modes.
  - On iOS and Android, `theme.preferredColorScheme` and `theme.preferredDark` read the same field,
    so they are `nil` and null for every house pairing but `terminal_petrol`. An app that passes the
    preferred mode for one of them follows the device where it was held light.

- 2ddbed9: A page names a member for its agent policy with a key that stays the same in every language and
  on every mount. The page writes `data-agent-key` on an element around the member, or on a
  `poly-*` element itself, and the policy reads `keys`: the key of that element and of each element
  around it, the nearest first. `policy.hide`, `policy.deny`, `confirm`'s request and the change
  event's detail carry `keys`; no snapshot, query, step result or tool output does. No member takes
  a new prop, so every renderer reads keys alike. `AGENT_KEY_ATTRIBUTE` from
  `@polymorph/engine/agent` names the attribute.

  `registerWebMCPOnCall({ bridge })` runs the WebMCP tools on a bridge the page already has, such as
  its assistant's, or on the one a function returns when the first tool call arrives, so the page
  can load that bridge on its first use. Unregistering removes the tools and leaves that bridge as it
  is. `registerWebMCPOnCall(load, options)` creates and disposes of its own bridge as before.

  `@polymorph/engine/webmcp` exports `AGENT_TOOL_DEFINITIONS`, the three tools' names, titles,
  descriptions, input schemas and hints, so a page's assistant can send its model the tools before
  it loads the bridge.

  The `polymorph-agent-bridge` skill uses all three: a policy that names a member by its key, one
  bridge shared by the assistant and WebMCP with no stand-in module, and the definitions sent before
  the bridge loads.

- d67d9c6: Four additions to run-time screens, a screen a model writes and a host draws while it runs.

  - **`checkAnswer(text, options)`** (`@polymorph/screen/check`, and bound to the elements in
    `@polymorph/elements-ui/screen` and `loadScreen()`) checks a model's whole answer as text. An
    answer that ended before its document did, most often at the model's output limit, is a fault
    at `$` whose words ask for the whole document again. Calling `parsePartial` and then
    `checkScreen` passed such an answer when what had arrived was lawful as far as it went, so a
    host that checked that way should call `checkAnswer` once the answer has ended. `checkScreen`
    is unchanged for a host that holds a parsed document. `<poly-screen>`'s `check()` gives
    `checkAnswer`'s faults for its `text` once `streaming` is off.
  - **`parsePartial` returns the model's prose**: `prose`, the text outside the block that holds the
    document, found by the same reading, and `fence`, `open` or `closed`. A host that copied a
    helper to take the prose can use the field. A last line that begins with code (`` `name` is … ``)
    no longer holds back a document written with no fence.
  - **`addresses: 'refused'`** refuses every address and keeps the members that do without one. The
    card (`runtimeCard`), the checks (`checkScreen`, `checkAnswer`) and the walk (`createScreen`)
    take it as an option, `ScreenView` as its `addresses` prop and `<poly-screen>` as its
    `addresses` attribute or property. The card lists no prop that takes an address, the check
    reports each one a document writes or binds, and the renderers pass none. A member that cannot
    be drawn without an address (`Link`, `Image`, `AudioPlayer`, `Lightbox`, `SectionNav`,
    `Citation`, `SourceList`) and `Markdown`, which draws the links its text writes, are left out.
    The default, `allowed`, is unchanged.
  - **`polymorph card --runtime`** prints the run-time card for `--framework` (`react` or
    `elements`), `--members` and `--addresses`, the text `runtimeCard` returns, and its length in
    characters on stderr. The MCP tool `get_system_card` gives it with `runtime: true`.

- 9a7d54b: `polymorph emit` and the MCP tool `emit_screen` write a native screen into a native repository. A
  directory with no `package.json` or `polymorph.json` that holds a `Package.swift`, a `.xcodeproj`
  or `.xcworkspace` bundle, or `settings.gradle(.kts)` or `build.gradle(.kts)` is a project for that
  platform's screens: an iOS project takes a `.swift` emit and an Android project a `.kt` one. A web
  screen, the other platform's screen, an install, a theme and a fix are refused there, each with a
  sentence that says where it belongs. Such a repository used to refuse every write, so a native app
  could emit its screens only from a checkout with `pnpm emit`. The `polymorph-native` skill now
  gives the emit command first, and keeps writing a view by hand for what a spec cannot say.

  `polymorph theme propose` and `propose_theme` read `<axis>=<value>`, such as `geometry=crisp`, and
  set the axis to that value, from the axes and values `polymorph axes` lists. It combines with
  ordinary words, and the later of two that name one axis wins. An axis or a value the catalogue
  does not have moves nothing and is reported with the lawful ones. A word of degree (slightly,
  somewhat, bit, little, very, much, less) is reported as not read instead of being skipped without
  a trace: "slightly rounded" still sets the roundest geometry, and the answer now says that
  "slightly" moved nothing. The answer gains `unread`, each word in `unmapped` that the table read
  and could not apply with why; `unmapped` now holds those words too.

  `polymorph theme hue <colour>` prints a colour written as a palette writes one (`#rrggbb`, or
  `rgb(r g b / a)`) in OKLCH, and the `accentHue` a palette takes from it in whole degrees; `--json`
  prints `{ color, l, c, h, accentHue }`. A grey has no hue, and the answer says so. The engine
  exports the reading it uses, `oklchOf`, from `@polymorph/engine` and `@polymorph/theme`.

- 6ed8546: `FONT_ROLES` lists a fourth role, `heading`, and `FontRole` includes it. Code that reads a slot
  for every role, such as `FONT_ROLES.map((role) => system.fonts[role].family)`, no longer
  type-checks, because `fonts.heading` is optional: read the slot with `fontSlot(fonts, role)`,
  which gives the body slot for a heading the system leaves out. A `Record<FontRole, …>` of your
  own needs a `heading` entry.

  A system file may state `fonts.heading`, which takes what the other slots take
  (`{ family, fallback?, style? }`). It is the face of the heading steps, `text.lg` to `text.3xl`:
  every Heading level, the page, dialog and drawer titles, EmptyState's title and Stat's value.
  `HEADING_TEXT_STEPS` lists those steps. `text.xs` to `text.md` stay in the body slot and the
  display steps in the display slot. A system without it draws its headings in the body slot, so
  every system file written before resolves to the same type, and no house system states one.
  `fonts.heading` with an unknown field is refused, and so is a slot the schema does not name.

  - The stylesheet declares `--pm-font-heading` in every pairing, written as
    `var(--pm-font-body)` when the heading stack is the body stack, and the four heading steps'
    `--pm-text-<step>-family` reference it. Each pairing's sheet grows by about 50 bytes, the
    no-build theme sheets of the elements included.
  - Heading's level 4, ArtifactPane's title and RichTextInput's level 3 heading draw at `text.md`
    in `text.xl`'s weight and now also its family, so every heading level is in one face. Hero's
    lede and Avatar's `lg` initials are at `text.lg` and are not headings: they take `text.md`'s
    family, the body slot. In a system without a heading slot nothing is drawn differently.
  - `typePersonality` gives a heading slot that names no `fallback` the class it gives body and
    display: serif under `editorial`, sans under the others.
  - A heading weight (`overrides.type.titleWeight`) is drawn in the heading family, so
    `pnpm registry` checks it against that family once a system states one.
  - `admitTheme` lists the heading role with the family that draws it, the body family when the
    system has no heading slot, and `polymorph theme validate` prints it. The registry's system
    entries do the same, and `propose_theme` carries a heading face of its own into its proposal.
  - The token document has `fonts.heading`, the body slot's values in a system that states none,
    and the heading steps' `family` names `font.heading`. On iOS `PMFonts.heading` is new, and
    `PMFonts(body:display:mono:)` without it takes the body slot. `PMTheme(tokenDocument:)` reads a
    document written before this release, which has no `fonts.heading`, with the body slot as its
    heading slot. In Kotlin `PMFonts.heading` defaults to `body`, and a step's `slot` is
    `"heading"` for the heading steps. In Dart `PMFonts` takes a required `heading`, so a Dart
    program that builds its own `PMFonts` passes one.
  - A native app that bundles font files bundles `theme.fonts.heading.family` too when it differs
    from the body family. The SwiftUI and Compose Heading at level 4, ArtifactPane's title, Hero's
    lede and Avatar's `lg` initials follow the web.

- 3ce4bef: `Stat` takes `deltaLabel`, the sentence a screen reader hears for its delta, as a function of the
  delta's `value`, its `direction` and its resolved `positive` (its type is exported as
  `StatDeltaLabel`). Every web framework and `<poly-stat>`
  said "up 12% — positive" in English whatever the page's language. Pass `deltaLabel` to say it in
  the app's words and word order; left out, the sentence is the same as before. A
  Dashboard's `stats` entries pass it through in every framework, and `<poly-stat>` takes it as a
  property. The SwiftUI and Compose Stats take it too, as a closure of `PMStatDeltaFacts`, and say
  the string catalogue's sentence when it is left out, as before. Stat's states fixture gains the
  spark entries its spec lists (a spark trending down beside a down-positive delta, a spark with the
  trend chip, a spark alone), and its native fixtures gain the up-negative delta. The screen skill's
  reference names `deltaLabel` among the words a member takes; run `polymorph agents` again to take
  it.
- c808441: `Stat` takes `loading`, for a number that has not arrived. The label row stays as it is, and the
  value and each part the stat is passed that states the number (the trend chip, the spark, the
  delta or the description, the footer) draw a Skeleton of that part's size, so the card keeps its
  height when the number arrives. `value` stays required: pass `''` on the first load, or the last
  value on a reload, and it is not drawn. Pass the parts the loaded card will have, so their
  placeholders hold its height; a part that is not passed draws nothing. While loading, the stat's
  root carries `aria-busy="true"` and `data-loading`, the value's Skeleton is named by the new
  `loadingLabel` ("Loading" by default), and no value, delta, sentiment, chip label or sparkline
  name is drawn or read. `<poly-stat>` takes the `loading` and `loading-label` attributes, a
  Dashboard's `stats` entries pass both through in every framework, and the SwiftUI and Compose
  Stats draw the same state from `loading` and `loadingLabel`. The screen skill's reference says
  what a dashboard passes while its numbers load; run `polymorph agents` again to take it.
- 862fd43: `TagInput` takes `countLabel`, the count sentence in the field's description, as a
  `TagInputCountLabel`: a function of the number of tags (`count`), `max`, and `atMax`, which the
  member resolves. Every web framework and `<poly-tag-input>` said "2 added" and "Maximum of 3
  added" in English whatever the page's language. Pass `countLabel` to say the count in the app's
  words, plural and word order; left out, the sentence is the same as before. `<poly-tag-input>`
  takes it as a property. The SwiftUI and Compose TagInputs take it too, as a closure of
  `PMTagInputCountFacts`, and say the string catalogue's sentence when it is left out, as before.

  `TagInput` also takes `removedLabel`, a `TagInputRemovedLabel`: `(tag, count) => string`, the
  sentence its live region announces when a tag is removed, given the tag and how many tags remain.
  It said "billing removed, 2 remain" in English on every web framework. Left out, the sentence is
  the same as before. `<poly-tag-input>` takes it as a property, and the SwiftUI and Compose
  TagInputs take it as a closure and announce the string catalogue's sentence when it is left out.

  TagInput's purpose on the cards is now "Free-text tags". The screen skill's reference names
  `countLabel` among the words a member takes; run `polymorph agents` again to take it.

## 1.0.18

### Patch Changes

- 5a4e457: **`polymorph agents` writes the files a coding agent reads in a project, and `init` writes the
  same ones.** A marked block in `AGENTS.md` (created when absent, and the rest of an existing file
  kept), a `CLAUDE.md` that includes it, the polymorph skills in the Agent Skills format
  (`polymorph-screen`, `polymorph-rules`, `polymorph-setup`, `polymorph-theme`) in
  `.claude/skills/` and `.agents/skills/`, the MCP server's entry for Claude Code (`.mcp.json`,
  merged with the servers already there), Cursor (`.cursor/mcp.json`) and Codex
  (`.codex/config.toml`, which Codex reads in a trusted project; the output prints the
  `codex mcp add` command for every other project), and the system card. `--harness` takes
  `claude`, `codex`, `cursor`, `generic` or `all`; with none it writes for the three most projects use,
  or the ones it wrote before.

  `polymorph/agents.json` records what it wrote. Run it again after an upgrade: a file nobody edited
  is brought up to the new release, an edited one is kept and named, `--force` replaces it, and
  `--dry-run` writes nothing. `--remove <harness>` stops writing for a harness and removes the files
  only it reads. A file with CRLF line endings compares as the text it holds, and an older release
  refuses to write over files a newer one wrote. The texts say the project's lint runs the red
  rules only when its ESLint config loads them, and give `check src` either way. Every command the texts name is the tools' own, at the release that
  wrote them: `npx -y @metamorph-labs/polymorph@^<version> <verb>` from the published tools, the
  checkout's bin from a checkout.

  An app `init` writes now holds the skills, the Cursor and Codex entries and the record too, and
  its `AGENTS.md` is the short block, which names the app's own package manager's lint command. An
  app written by an earlier `init` keeps its `AGENTS.md` text above the new block; its card and
  `.mcp.json` were not written by `agents`, so `polymorph agents --force` once replaces them.

  For a caller of the functions: `InitPrograms` takes an optional `polymorph`, the CLI as the
  texts name it, and `planInit` an optional `manager`. `FrameworkApp` no longer has `agents`.

- 2186c5c: **The CLI and the MCP server as one package, with no checkout: `@metamorph-labs/polymorph`.** It
  carries both, the registry of its release and every file an install copies, so
  `npx -y @metamorph-labs/polymorph@<range> <verb>` runs `init`, `add`, `diff`, `update`, `theme`
  and `check` in any repository, and `polymorph mcp` (or the `polymorph-mcp` bin) starts the MCP
  server there. `render_screen` draws in the page the package ships and builds nothing. Playwright is
  an optional dependency, and the tool names the command that downloads its browser when it is
  missing. Run it by this scoped name: the unscoped `polymorph` on npm is another package.
