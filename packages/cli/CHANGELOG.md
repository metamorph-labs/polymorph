# @polymorph/cli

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

- Updated dependencies [305f2d5]
  - @polymorph/engine@1.0.31
  - @polymorph/rules@1.0.31
  - @polymorph/registry@1.0.31
  - @polymorph/theme@1.0.31

## 1.0.30

### Patch Changes

- @polymorph/engine@1.0.30
- @polymorph/registry@1.0.30
- @polymorph/rules@1.0.30
- @polymorph/theme@1.0.30

## 1.0.29

### Patch Changes

- Updated dependencies [3ef6f30]
  - @polymorph/engine@1.0.29
  - @polymorph/rules@1.0.29
  - @polymorph/registry@1.0.29
  - @polymorph/theme@1.0.29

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

- Updated dependencies [5a5b4cd]
- Updated dependencies [5a5b4cd]
- Updated dependencies [11eeb96]
  - @polymorph/engine@1.0.28
  - @polymorph/rules@1.0.28
  - @polymorph/registry@1.0.28
  - @polymorph/theme@1.0.28

## 1.0.27

### Patch Changes

- a319300: A run-time screen can load only the members and the generated vocabulary fragments its host admits.
  A React host selects tree-shakeable definitions from `@polymorph/react-ui/screen` with
  `createScreenMembers` and draws them with `SelectiveScreenView`; that selection is the view's
  default allowlist. `ScreenView` is unchanged: it draws any member map against the complete
  vocabulary, and a map from `createScreenMembers` too. `<poly-screen members="…">` loads the same
  selective metadata, and the complete vocabulary with no `members`. Streaming text updates are
  coalesced to one render per animation frame, and the final update still flushes at once. React
  member handles enter the agent registry only while a bridge exists, and name tips share one
  delegated page controller instead of listeners on each control.
- Updated dependencies [950fc35]
- Updated dependencies [b9251ad]
- Updated dependencies [a319300]
  - @polymorph/engine@1.0.27
  - @polymorph/rules@1.0.27
  - @polymorph/registry@1.0.27
  - @polymorph/theme@1.0.27

## 1.0.26

### Patch Changes

- Updated dependencies [bb6dfc9]
- Updated dependencies [9ef4704]
  - @polymorph/rules@1.0.26
  - @polymorph/engine@1.0.26
  - @polymorph/registry@1.0.26
  - @polymorph/theme@1.0.26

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
- Updated dependencies [bfca0ca]
- Updated dependencies [f902a71]
- Updated dependencies [62186f8]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [a14f47f]
- Updated dependencies [c5145ef]
- Updated dependencies [a8950ae]
- Updated dependencies [66f18ac]
- Updated dependencies [7b2edff]
- Updated dependencies [3832ed8]
- Updated dependencies [3302ae7]
- Updated dependencies [77ef67c]
- Updated dependencies [c5145ef]
- Updated dependencies [2694e60]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [76d7e00]
- Updated dependencies [0d7f4a2]
- Updated dependencies [ef51ccb]
- Updated dependencies [2a81c1a]
- Updated dependencies [ea9e1de]
- Updated dependencies [3c83bb4]
- Updated dependencies [2e1f556]
- Updated dependencies [4b27431]
- Updated dependencies [c5145ef]
- Updated dependencies [dcbb3ae]
- Updated dependencies [c5145ef]
- Updated dependencies [4e00601]
- Updated dependencies [7d48e9f]
  - @polymorph/engine@1.0.25
  - @polymorph/registry@1.0.25
  - @polymorph/theme@1.0.25
  - @polymorph/rules@1.0.25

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

- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
- Updated dependencies [947fdf5]
  - @polymorph/engine@1.0.24
  - @polymorph/theme@1.0.24
  - @polymorph/registry@1.0.24
  - @polymorph/rules@1.0.24

## 1.0.23

### Patch Changes

- Updated dependencies [cc20dc6]
- Updated dependencies [4d44413]
  - @polymorph/rules@1.0.23
  - @polymorph/registry@1.0.23
  - @polymorph/theme@1.0.23

## 1.0.22

### Patch Changes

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

- 7dcb1e4: `polymorph update` keeps the base stylesheet in an install whose only themes are the project's own.
  Before, an install that dropped the shipped system and palette from `polymorph.json` lost
  `base.css`, and its theme module no longer imported it. The setup and theme skills now name the
  Next.js route under the packages route, read the mode with `useMode` in React, carry an old stored
  choice of mode into `pm-mode`, and give a title weight as a font weight such as 600.
- Updated dependencies [539a6e9]
- Updated dependencies [0166d29]
- Updated dependencies [3d48182]
  - @polymorph/theme@1.0.22
  - @polymorph/registry@1.0.22
  - @polymorph/rules@1.0.22

## 1.0.21

### Patch Changes

- @polymorph/rules@1.0.21
- @polymorph/registry@1.0.21
- @polymorph/theme@1.0.21

## 1.0.20

### Patch Changes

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

- Updated dependencies [a9904b4]
- Updated dependencies [a1135e7]
- Updated dependencies [914864d]
- Updated dependencies [e3b1237]
- Updated dependencies [73c129a]
- Updated dependencies [97dd176]
- Updated dependencies [3abe699]
- Updated dependencies [9fb9eb1]
- Updated dependencies [a050ef7]
- Updated dependencies [c8ed0d9]
- Updated dependencies [fd0f0b6]
- Updated dependencies [d784a78]
  - @polymorph/registry@1.0.20
  - @polymorph/theme@1.0.20
  - @polymorph/rules@1.0.20

## 1.0.19

### Patch Changes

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

- Updated dependencies [d67d9c6]
- Updated dependencies [9a7d54b]
- Updated dependencies [6ed8546]
  - @polymorph/registry@1.0.19
  - @polymorph/theme@1.0.19
  - @polymorph/rules@1.0.19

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

- f5c3a2b: Every MCP tool is now a CLI verb, so an agent with a shell and no MCP client can do all an agent
  with the server can. `card`, `search`, `component`, `axes` and `plan` look things up;
  `validate <file...|->` checks code, or a `.json` screen spec, and prints each violation as
  `file:line:column  rule  message` with the lawful answer and the ladder's rungs under it;
  `render <spec.json> --system <name>` draws a spec and writes its pictures into `<spec>.render/`;
  `fix <file>` rewrites what has one lawful rewrite (`--dry-run`, or `-` for stdin, prints the fixed
  code); `emit <spec.json> <out>` compiles a spec into the project; `theme propose "<intent>"`
  proposes a theme and `--save` writes it; `mcp` starts the MCP server, with the flags
  `polymorph-mcp` takes. Each verb is the tool of the same job and gives the same answer: `--json`
  prints exactly the tool's answer, and the exit code is 0 when the answer is clean, 1 when it
  reports violations, faults or a refusal, and 2 when the command line cannot be read.
  `polymorph <verb> --help` prints a verb's flags, and the help lists every verb in groups.

  An entry point that calls `main` supplies the tools as `cli.tools` (`toolCaller` from
  `@polymorph/mcp`) and the server as `cli.serve` (`serveStdio`); without them those verbs refuse
  with one line. `VERBS` exports the verb list as data. An unknown command now exits 2.

- 2186c5c: **`polymorph init` writes an app that works on any machine when it runs from the published
  tools.** Its `.mcp.json` runs `npx -y @metamorph-labs/polymorph@^<version> mcp --project .`, the app
  lists the tools as a dev dependency at the release, and its `AGENTS.md` names no path of the
  machine that ran `init`. From a checkout both stay as they were.

  `--registry npmjs|github` chooses where the app installs the packages from. From the published
  tools the default is npmjs.com, which needs no `.npmrc` and no token. From a checkout it stays
  GitHub Packages, the registry a release reaches first. The install runs with the package manager
  that ran the command (read from `npm_config_user_agent`), or pnpm from a checkout and npm from the
  published tools when none can be told; pnpm still installs with `--ignore-workspace`.

  For a caller of the functions: `InitPrograms` holds two commands (`{ command, args }`) where it
  held two paths, `Cli` takes an `origin` (`'checkout'`, the default, or `'published'`), and
  `installApp` takes the registry and the package manager as options. The outcome `no-pnpm` is now
  `no-package-manager`.

- 49eed56: A search of several words finds members. `search_components`, `polymorph search` and the
  workbench's Components page read `date picker` or `date-picker` as the name `DatePicker`, then as
  a phrase, then word by word: a member is found when one of the words is in its name or when every
  word is in its name or its purpose, and one that answers some of the words ranks below one that answers all
  of them. Before, a query of several words matched only where a purpose or a
  prop's doc held the phrase exactly, so `date picker` found nothing.
- ddbd1d4: **Three usage rules for Button, and a destructive Button never takes focus first.**

  - `@polymorph/rules` gains three red rules, in `stageTwoRules` and so in `allRules`, which
    `polymorph add` applies. An app that upgrades may see new reports from them:
    - `polymorph/one-main-button`: a second main Button (`solid`/`accent`, the defaults) in one
      Dialog, Drawer, Popover, Card or `Dashboard.Panel`.
    - `polymorph/danger-last`: within one group of Buttons placed together, a danger Button
      before another Button.
    - `polymorph/trailing-icon`: a `trailingIcon` that is not a direction or a disclosure. The fix
      moves the role to `icon` when the Button has none.

    The groups report them as warnings, so a build that passed still passes. Spread the new
    `usageRulesAsErrors` after the groups to make them errors. The rules read TSX, Vue, Svelte,
    Solid and Angular. `@polymorph/rules/usage` holds what they count.

  - A warning stays a warning past ESLint. `verify`'s `Diagnostic` gains an optional `severity`
    (`error` or `warning`), which `verify` always writes from the linter's result, with
    `isWarning`, `errorsOf` and `warningsOf` beside it. `polymorph check` marks a warning, counts it
    apart and exits 1 on errors only. The MCP server's `validate`, `fix` and `fix_file` return
    warnings in `warnings`, apart from `violations`, and `ok` reads the violations alone.
    `emitCheckedScreen` returns `warnings` beside `violations`, and `emit_screen`, `pnpm emit` and
    the screen scripts write a screen whose code has only warnings. Every existing rule is an
    error, so nothing else changes.
  - `danger-last` reads the Buttons one element holds side by side, up to a `Separator`, as one
    group. A destructive action in a group of its own, apart from the group that holds the main
    Button, may come first.
  - `design/icons.json` marks the roles a trailing icon may take `trailing`: `collapse`, `down`,
    `expand`, `forward`, `next` and `open-external`. The registry publishes it as `icons.trailing`.
  - The validation of a screen spec (`@polymorph/spec/validate`, and `checkScreen` in
    `@polymorph/screen`) reports the same three as faults.
  - `@polymorph/engine`: `modalFocusTarget` never puts focus on a destructive Button when a
    Dialog or a Drawer opens, in any framework. A footer whose rightmost action is destructive
    starts on its leftmost safe action. A footer whose every action is destructive starts in the
    body, else on close. A Dialog with a `tone="danger"` primary used to start on it.
  - `@polymorph/recipes`: a disabled control fades its glyph with its label where it did not:
    Accordion's chevron at rest, a checked and disabled entry's check in Menu, ContextMenu,
    Menubar, SplitButton, Select, Combobox and MultiSelect, a disabled submenu row's chevron, and
    the text of ImageEditor's and FileUpload's drop zones. A danger row's icon in Menu,
    ContextMenu, Menubar and SplitButton takes the row's danger colour, as its spec says.

- f5661ea: `polymorph validate` refuses a `.json` file that is some other document than a screen spec (one
  with neither a `spec` field nor a `root`), with exit code 2, where it answered a `package.json`
  with the faults of a spec. `polymorph component <name> --framework <unknown>` is a refusal with
  exit code 1, as `card` answers an unknown framework. The published tools' refusal to vendor into a
  checkout names the release in the command it suggests.
- Updated dependencies [b40ece2]
- Updated dependencies [786c025]
- Updated dependencies [5b73195]
- Updated dependencies [41606c8]
- Updated dependencies [2186c5c]
- Updated dependencies [49eed56]
- Updated dependencies [ddbd1d4]
  - @polymorph/theme@1.0.18
  - @polymorph/registry@1.0.18
  - @polymorph/rules@1.0.18

## 1.0.17

### Patch Changes

- Updated dependencies [b33e18c]
- Updated dependencies [a749193]
  - @polymorph/rules@1.0.17
  - @polymorph/registry@1.0.17
  - @polymorph/theme@1.0.17

## 1.0.16

### Patch Changes

- Updated dependencies [2f0ddd2]
- Updated dependencies [3ce48d6]
- Updated dependencies [eadf74f]
- Updated dependencies [860e60b]
  - @polymorph/theme@1.0.16
  - @polymorph/rules@1.0.16
  - @polymorph/registry@1.0.16

## 1.0.15

### Patch Changes

- @polymorph/registry@1.0.15
- @polymorph/rules@1.0.15
- @polymorph/theme@1.0.15

## 1.0.14

### Patch Changes

- Updated dependencies [9b60a94]
  - @polymorph/registry@1.0.14
  - @polymorph/rules@1.0.14
  - @polymorph/theme@1.0.14

## 1.0.13

### Patch Changes

- d84171d: An agent on a running page can read and operate the mounted members through an API, instead of
  clicking or reading screenshots. A member's spec declares what an agent may read and do in an
  `## Agent` section, and nothing else grants access. The bridge is opt-in: a page that does not
  import `@polymorph/engine/agent` does not ship it. `docs/agents.md` describes the bridge for an
  application and the section for a member's author.

  **The bridge.**

  `@polymorph/engine/agent` is a new entry point. `createAgentBridge({ confirm, policy, settleMs })`
  returns a bridge with `snapshot()`, `query({ name, text, member })`, `act(steps)`,
  `subscribe(listener)`, `acting` and `dispose()`.

  - An action the spec does not declare is refused, and the error lists the actions that are
    allowed.
  - A secret value is reported as `{ secret: true }`, and so is any value that holds the text of a
    password field.
  - An action of a destructive instance runs only after `confirm` resolves true. Without a
    `confirm`, it is refused.
  - A policy can hide a member or deny an action. It cannot add either.
  - A member is listed only while its element is in the document, so a closed Dialog, Drawer,
    Popover or ConfirmDialog is not listed, and a step on it answers `unknown-member`. A member in
    content marked `hidden` is not listed either, so a closed panel a renderer keeps in the
    document gives an agent what a removed one does. A step that removes its member's element
    still reports what changed.
  - Each member carries `description`, the text of the elements its control names with
    `aria-describedby`, such as a field's hint and error, when there is any. `query`'s `text`
    matches it. A member that holds a secret, or a password field, gives none.
  - A step that succeeds dispatches `polymorph:agentchange`, bubbling, on the element its member
    names after the step, else on the one it named before if that is still in the document, else
    on the document, with `detail: { id, member, action, changed, source: 'agent' }`, and
    `bridge.acting` is true while its action runs, so a handler can tell an agent's change from a
    person's.
  - `agentTools(bridge)` returns the bridge as three tools, `polymorph_snapshot`,
    `polymorph_query` and `polymorph_act`, for an application's own agent.
    `registerWebMCP(bridge)` registers them with the browser's WebMCP API on
    `document.modelContext` or `navigator.modelContext` and returns the function that unregisters
    them. Where the API is absent it does nothing.

  **Registration.**

  `agentMember(handle)`, `agentFill(element, text)` and `agentPress(element)` are new exports of
  `@polymorph/engine` and of every foundation, with the types `AgentHandle`, `AgentAction`,
  `AgentArgumentType` and `AgentArgumentValues`. A member registers a handle while it is mounted.
  `useAgentMember(handle)` in `@polymorph/react` registers a React member on mount, removes it on
  unmount and calls the latest render's closures; `useAgentMember(handle, { unless })` registers
  nothing while `unless` is true. The engine and every foundation also export
  what several renderers share: `menuChoices`, `chooseMenuEntry`, `menubarChoices` and
  `chooseMenubarEntry`; `railDestinations`, `currentRailDestination` and `goToRailDestination`,
  which read an AppShell's destinations from its navigation in the document and press one, with
  the types `RailClasses` and `RailDestination`; `listItems`, `currentListItem` and
  `chooseListItem`, which read a List's items from its list in the document and press one, with
  the type `ListItemChoice`; `jsonTreeBranches`, `jsonTreeExpanded` and `setJsonTreeBranch`, which
  read a JsonTree's branches from its toggles by their JSON Pointer and press one, with the type
  `JsonTreeBranch`; `chartMarks`, `chartPosition`, `readChartPosition` and `chooseChartMark`,
  which read a window of at most `CHART_MARK_CAP` of a chart's marks through its reading, read and
  move the reading's position, and pick a mark as Enter does, with the types `ChartMarkChoice`,
  `ChartMarkReading` and `ChartMarkSource`; a
  Table's sortable headers and its sort
  (`tableSortColumns`, `tableSort`, `pressTableSort`); the notices of the toast store and an answer to
  one (`toastNotices`, `toastDetails`, `dismissToastNotice`, `actOnToastNotice`); and the readers of
  the text an agent sets on a date or duration field (`agentDate`, `agentDateTime`, `agentTime`,
  `agentMonth`, `agentDateRange`, `agentDuration`).

  A handle may give `withholds`, the element or elements whose registered members are not an
  agent's. The bridge lists, matches and runs none of them, the policy cannot list them, and the
  member is listed in their place. A member that holds a secret withholds its own element.

  A custom element of `@polymorph/elements-ui` renders its Solid member, so the member inside it
  registers too, and a page that builds the elements with a bundler creates a bridge as any
  application does. A page with no build loads the bridge with `loadAgentBridge`, which
  `polymorph.js` and `polymorph-all.js` export: it resolves to `@polymorph/engine/agent`, built with
  the elements so it reads the registry they write to, and `polymorph.js` fetches it as a chunk of
  its own on the first call.

  **Registering before the bridge loads.**

  `@polymorph/engine/webmcp` is a new entry point, an addition that changes no existing one, and
  holds none of the bridge. `registerWebMCPOnCall(load, options)` registers the three tools with the
  browser's WebMCP API at once, and on the first call of any of them calls `load`, a dynamic import
  of `@polymorph/engine/agent`, once, and creates the bridge with `options`. A load that fails
  resolves the call to `{ error: { code: 'failed', message } }`, and the next call loads again.
  `applyAgentSetting(value)` and `AGENT_ATTRIBUTE` (`data-agent`) do what a page's agent setting
  says: nothing without one, `on-call` as `registerWebMCPOnCall`, and `eager`, which loads the
  bridge at once; another value warns, and without a WebMCP API neither registers nor loads
  anything. `agentTools` and the new registration read one list of the tools' names, titles,
  descriptions, schemas and hints.

  One registration of the tools stands on a page at a time. While one does, a second
  `registerWebMCP`, a `registerWebMCPOnCall` or a page's setting registers nothing and warns in the
  console, where before the browser refused the second registration's names without a word.

  A page with no build states `<html data-agent="on-call">` or `data-agent="eager"` and writes no
  script: `polymorph.js` and `polymorph-all.js` read it as they load. `polymorph init --framework
elements` names the setting in the app's `AGENTS.md`, and its example page states none.

  **The members.**

  These members register, in every web vocabulary. Their props, markup and defaults are
  unchanged. The system card lists each one's actions and states.

  - Controls: Button, AvatarButton, ProviderButton, RecordButton, SplitButton, Link, Input,
    Textarea, SearchInput, NumberInput, PhoneInput, PasswordInput, OTPInput, TagInput, InlineEdit,
    ColorInput, Select, Combobox, MultiSelect, TreeSelect, Checkbox, CheckboxGroup, RadioGroup,
    ChoiceCard, SegmentedControl, ModeSwitch, Switch, Slider, Rating, Calendar, DatePicker,
    DateRangePicker, MonthInput, TimeInput, DurationInput, FileUpload and ImageEditor. A Button
    reads `pressed` as `aria-pressed` says it, and as `null` on a Button that is not a toggle, and
    `expanded` as `aria-expanded` says it, and as `null` on a Button that discloses nothing.
  - Overlays: Dialog, ConfirmDialog, Drawer, Popover, Lightbox, Tour, Menu, ContextMenu, Menubar,
    Command, Tabs and Toast. Toast registers on its viewport, which reads the notices on screen
    and dismisses one or runs its action through the toast store.
  - Structure: Accordion, Collapsible, Alert, Banner, Pagination, CursorPagination, Table,
    DataTable, Tree, Stepper, Carousel, FilterBar, SectionNav, TableOfContents, Breadcrumbs, List
    and AudioPlayer. A Table reads its own sortable headers, and its `sort` presses a header's
    control once, so its caller decides the order; the Table a DataTable draws registers nothing. A
    List reads the items that navigate or are picked from its list, with the current one, and its
    `choose` presses an item's link or button, so `onSelect`, `onNavigate` or the browser takes it
    as a person's press; an item that is only read is not a choice.
    A Card with `href` registers its stretched link, which an agent presses as a person clicks
    it, and ErrorSummary lists its errors and follows one to its field with `choose`, reading its
    links with List's `listItems`. A JsonTree reads its open branches and the branches a reader can
    see, each by the JSON Pointer of its value, and its `expand` and `collapse` press a branch's
    toggle.
  - Layout: SplitPane reads its divider's position in percent, as `aria-valuenow` reports it, and
    its `set` moves the divider within the bounds its floors give and commits, as a key press does.
  - Charts: AreaChart, BarChart, DonutChart, FunnelChart, Heatmap, Histogram, LineChart,
    RadarChart, ScatterChart and Treemap, while they have `onSelect`. `items` lists the marks the
    keys reach, labelled with what the live region says there, at most `CHART_MARK_CAP` of them:
    the whole positions around the reading position. `position`, which the figure shows as
    `data-position`, and `count` say where the reading is and how many positions the chart has,
    `read` moves the reading as Left and Right do, and `choose` moves it to a listed mark and
    activates it as Enter does, so `onSelect` receives a person's payload. A chart without
    `onSelect` registers nothing, and Sparkline, which takes none, never does.
  - Conversation: PromptInput, ChatThread, ToolCall, ReasoningDisclosure, AttachmentChip,
    ArtifactPane and ApprovalCard. AppShell registers too: an agent collapses and expands its rail,
    opens and closes its drawer below the breakpoint, reads the application's destinations from
    its navigation, with the current one, and goes to one by pressing its NavItem, so `onNavigate`
    or the browser takes it as a person's press.

  What an agent is not given:

  - A password and a one-time code are secret, and no action writes them. PasswordInput's reveal
    toggle is not an agent's.
  - No action confirms for a person. ConfirmDialog declares `cancel` only and withholds its
    confirm Button, its phrase field and the Dialog it draws. ApprovalCard declares no action and
    withholds its Buttons.
  - A Button with `tone="danger"`, and a `danger`-toned entry of a Menu, ContextMenu, Menubar or
    SplitButton, asks a person to confirm.
  - RecordButton lets an agent stop a recording and never start one. FileUpload lets an agent
    remove or retry a file and never add one. AudioPlayer and ImageEditor are read only.
  - CopyButton, Tooltip, HoverCard and FormField give an agent nothing, and each spec says why.
    Plan and ChatMessage are not registered, so they stay server components.
    Citation and SourceList are not registered either: each of their links opens a new tab,
    which an agent's press cannot open, and their words are on the page.
  - The Popover ColorInput draws for its picker registers nothing, and ColorInput withholds its
    panel, so an agent sees one ColorInput.

  A React member that passed `value` or `defaultValue` straight to its substrate now holds the
  value itself and keeps the substrate controlled, controlled when the prop is given, so an
  agent's action and a person's reach the same handler in both forms: Checkbox, Switch,
  RadioGroup, SegmentedControl, ChoiceCard, Select, Slider, Tabs, ReasoningDisclosure and
  ToolCall. A native `form.reset()` now resets a Checkbox row's state attribute too.

  **The tooling.**

  - `@polymorph/registry`: each member carries an `agent` field, the statements of its spec's
    `agent` fence, or `null` for a member agents cannot see. `@polymorph/registry/agent` exports
    the grammar, in which a `number` state reads `null` while the member holds none, as an `id`
    state does, and an action may say `presses <part>`, the part whose element it presses with the
    element's own click. The coverage law fails on a control or an overlay whose spec has no decided
    `## Agent` section, and the staleness law on a fence the code does not match.
  - `@polymorph/shells`: a description takes an `agent` block (`on` or `element`, `state`,
    `actions`, `secret`, `destructive`, `withholds`), which each renderer writes as a mount effect
    that registers the instance. A compound part may give the block instead, which registers under
    its member's name (Toast's viewport). A member that lends its identity reads the element the member it
    lends to hands back, as `borrowed`; the Solid foundation exports `BORROWED` and
    `BorrowedHolder`, and the Angular foundation `BORROWED`, `BorrowedHolder`, `handBack`,
    `borrowedHolder`, `lenderHolder` and `KEEPS_HOLDER`.
  - `@polymorph/conformance`: the runner executes every statement of an agent fence against every
    renderer, with a bridge installed; `agentConformanceLaw` holds a shell's fences, and
    `conformanceLaw` calls it. `WINDOW_SIZES` lists the fixture entries the runner mounts at a
    window size other than the default, through the harness's new `viewport`, so an action that
    exists only below a breakpoint is checked there.
  - `@polymorph/engine/testing` exports `agentRegistrations()`, every registered member's id, name
    and elements, withheld ones included.
  - `pnpm new:member` writes the `## Agent` section with a placeholder the coverage law refuses.

- 56e7665: The tools know the elements. The registry lists `elements` among the `frameworks`, publishes each
  member's entry in `design/frameworks/elements.json` with a shell that copies nothing, and names in
  `vendor.frameworks.elements.noBuild` the files a page with no build loads and the command that
  builds them. `get_system_card` with `framework: "elements"` returns the elements card, which says
  how a prop reads as an element. A `.html` file is an elements page in a project that uses the
  elements and not Angular, read from `polymorph.json` where there is no `package.json`.

  `polymorph init <dir> --framework elements` writes a page with no build: the files the page loads
  copied into `public/polymorph/` (`--dir` names the static directory), `theme.css` compiled there,
  an example page, the card, the MCP config and `polymorph.json`. A checkout that has not built the
  files is told to run `pnpm build:packages`. `polymorph add <member>` installs nothing in an elements
  install and says why; `add theme:<system>` writes the theme sheet again with the system added, and
  `update` copies the files again where the build changed them and keeps a file you edited.
  `polymorph check` leaves an elements page unread and says so, because the red rules do not read
  HTML. `pnpm emit`, the emitter and the MCP tool `emit_screen` refuse the elements with the reason:
  HTML has no way to bind a screen's callbacks and node renderers. Every read tool takes
  `framework: "elements"`, and the MCP tools that write accept a project with a `polymorph.json` and
  no `package.json`.

- Updated dependencies [d84171d]
- Updated dependencies [73837b5]
- Updated dependencies [56e7665]
- Updated dependencies [2da1598]
- Updated dependencies [56e7665]
  - @polymorph/registry@1.0.13
  - @polymorph/rules@1.0.13
  - @polymorph/theme@1.0.13

## 1.0.12

### Patch Changes

- 4186a6b: `polymorph add` links the red rules into the flat config the application has: `eslint.config.mjs`, which `create-next-app` writes, `eslint.config.ts` or `eslint.config.mts`, as well as `eslint.config.js`. Before, it wrote a new `eslint.config.js` beside any other, and ESLint read the new file in place of the application's.

  Three smaller fixes to the same edit. A config whose comment mentions `polymorph.eslint.js` is linked, where it was taken for linked already and the rules were not installed. The import is added after an import written over several lines, where it was added inside it. Where the config already binds the name `polymorph`, as the config in the consumer guide does, the fragment is imported as `polymorphInstall`.

- 61b694c: The MCP server has a new read tool, `render_screen`, which lets an agent see a screen it specified.

  - It takes a web screen spec (the JSON text `validate` accepts) and a `system`, with an optional `palette` and `mode`, and draws the spec in a real browser at a phone width (375px) and a desktop width (1440px). The answer is JSON followed by one PNG for each view.
  - The JSON lists the layout faults measured in the page: `sideways-scroll`, `clipped-text`, `small-target` (a control under the 24px touch-target floor with another control beside it) and `cut-off`. Each names its element and gives the numbers.
  - `data` fills the spec's inputs for a populated screen, and `empty` lays values over it for a second drawing of the empty screen. With neither, each input is sampled from its type and the answer says how every input was filled. Callbacks are always stubs.
  - An unlawful spec is answered with its faults and not drawn. The tool writes nothing.
  - The tool needs a browser. Playwright is an optional dependency of the server, and its Chromium is downloaded once with `pnpm exec playwright install chromium` in the polymorph checkout. Without it, `render_screen` answers with that command and every other tool works as before.

  `polymorph init` writes one more line in the app's `AGENTS.md`, for every framework: it names `render_screen` and the command that downloads its browser.

- Updated dependencies [9f8c97f]
- Updated dependencies [96daa65]
- Updated dependencies [6119b46]
  - @polymorph/rules@1.0.12
  - @polymorph/registry@1.0.12
  - @polymorph/theme@1.0.12

## 1.0.10

### Patch Changes

- @polymorph/rules@1.0.10
- @polymorph/registry@1.0.10
- @polymorph/theme@1.0.10

## 1.0.9

### Patch Changes

- @polymorph/registry@1.0.9
- @polymorph/rules@1.0.9
- @polymorph/theme@1.0.9

## 1.0.8

### Patch Changes

- 820c836: Every package now carries the release's version, and the release tag is `v` and that version.
  Until this release each package kept its own number, so one release installed the engine at one
  version, the foundations at another and the tag named a third. From this release on, pin every
  `@polymorph/*` package you install at the same version, and check the native packages out at the
  tag of that version.

  This package's version jumps to the release's number. The jump carries no change of its own: the
  versions it skips were never published.

- Updated dependencies [820c836]
  - @polymorph/rules@1.0.8
  - @polymorph/theme@1.0.8
  - @polymorph/registry@1.0.8

## 1.0.4

### Patch Changes

- Updated dependencies [22f607b]
  - @polymorph/theme@1.0.1
  - @polymorph/rules@1.0.3
  - @polymorph/registry@1.0.4

## 1.0.3

### Patch Changes

- 1b900d8: Application CSS can no longer re-make the theme's decisions, and `polymorph check` runs the red rules with no lint config.

  **Breaking: four Stylelint rules for application CSS.** A stylesheet that passed before can fail here. `token-values-only` does not read custom properties, and the vocabulary's selector rules do not run on application CSS, so an application stylesheet could override the theme without one raw value the rules saw. These rules close that:

  - `polymorph/no-token-declarations`: a `--pm-*` custom property declared in application CSS. Reading a token stays lawful. Set a colour in your palette and every other value in your system ([docs/theming.md](../docs/theming.md)); a local need is a member's `tone` or `variant`, `<DensityScope>` or `<ToneScope>`, or a `patch`.
  - `polymorph/no-app-theme-selectors`: a selector on `data-system`, `data-palette`, `data-mode`, `data-density`, `data-tone` or `data-motion`. Every token already follows the pairing, the mode and the density; a value one theme needs goes in that theme's document.
  - `polymorph/no-app-member-selectors`: a selector on `data-member`, which restyles a member from outside. Use the member's props, a per-member exception in the system file (`overrides.exceptions`), or ask for a variant.
  - `polymorph/no-root-font-size`: a `font-size`, or a `font` shorthand with a size, on `:root` or `html`, which rescales every rem token and the 16px text-entry floor. Type size is the system's; a denser screen takes `<DensityScope value="compact">`.

  Each report names the theme document that owns the decision and the rung of the exception ladder that answers a local need. `@polymorph/rules/stylelint` exports them, with `no-motion-outside-vocabulary`, as `applicationRules`, to spread into the rules for your own stylesheets. **To upgrade**, run `polymorph update` (or `polymorph add`) so `polymorph.stylelint.js` applies them to your stylesheets and lifts them for the vendored directory, where the compiled theme declares every token under pairing selectors. A hand-written config adds `...applicationRules` to its application block. `@polymorph/rules/verify` applies them to application CSS, so the MCP server's `validate` reports them too, and it now holds a vocabulary stylesheet to `no-member-selectors` as this repository's Stylelint config does.

  **`polymorph check [dir]`** runs `verify` over every `.ts`, `.tsx`, `.vue`, `.svelte`, `.html` and `.css` file below a directory as application code, with no ESLint or Stylelint config, and prints each violation by file and rule with the rungs that answer it. It leaves out dot-directories, `node_modules`, `dist`, `build`, `coverage`, `out` and the vendored directory `polymorph.json` records, and reads a `.html` file only in a project that uses the Angular vocabulary. Each file's framework is inferred as the MCP server's `fix_file` infers it, and `--framework` sets it for every file. `--json` prints the report as data. It exits 1 on any violation. Run it from your app's root: `node ../polymorph/packages/cli/bin/polymorph.js check src`.

  The registry's law catalogue lists the four rules with their rungs, so the system card and `validate` name them.

- 1b900d8: A palette can state its brand's exact accent and focus colours, a system can choose how a focused field and an unfilled Button look, and a palette can name the palette a reader who asks for more contrast gets. Each was a stylesheet an application wrote by hand; each is now a field in the system or palette document, held by the laws that hold a derived value.

  **Pins.** A palette document takes `pins`: exact colours per mode for `accent.bg`, `accent.bgHover`, `accent.bgActive`, `accent.contrast`, `border.focus` and `border.focusSolid`. Each is an opaque `#rrggbb`; `border.focus` may also be `rgb(r g b / a)`. The stylesheet carries a pin as stated, an unpinned `accent.contrast` is chosen against a pinned fill, and the contrast law never moves a pin. Admission refuses a pin that fails its floor, with the measured value and the pin named: a label under Lc 60 on a pinned fill, or a pinned focus colour that does not stand out. Move an application's `--pm-accent-*` and `--pm-border-focus*` declarations into the palette's `pins` and delete them.

  **A focus floor.** `border.focus` (composited) and `border.focusSolid` must now separate from every text-bearing background by ΔL 0.08 (`FOCUS_MIN_DELTA_L`), in every pairing. Every house pairing already does. A guest palette whose derived focus colours fall short is repaired like any other role; a pinned one is refused.

  **Two system choices.** `overrides.focus.field: "border"` draws a focused field's focus inside its edge, at the system's focus width, in `border.focusSolid`, over the field's seat shadow, instead of the ring around it; an invalid field keeps the ring. `overrides.hover.unfilled: "none"` gives `outline` and `ghost` Buttons no wash under the pointer; the press and a toggle's on state keep theirs. Both are emitted as flags (`--pm-focus-field`, `--pm-hover-unfilled`) that `@polymorph/recipes`' focus convention and Button recipe read, so every web framework's members follow them with no member change. Delete application CSS that replaced field focus rings or removed outline and ghost hover backgrounds, and set the choice in the system file. The SwiftUI and Compose members do not read either choice, because no native theme has a field for them.

  **More contrast.** A palette document takes `moreContrast`, the name of another palette. Admitted with it (`admitTheme({ system, palette, moreContrast })`, or by listing both palettes in `polymorphTheme`), the pairing's stylesheet carries the partner's colours under `@media (prefers-contrast: more), (forced-colors: active)`, so the switch follows the reader's setting before first paint with no script. `polymorphTheme` fails the build when a palette names a partner that is not in `palettes`, and `admitTheme` refuses a palette that names a partner it is not given, with a `schema` fault. `polymorph theme validate|emit` reads the partner from a third path or from the file named for it beside the palette; a vendored install installs the partner with the palette, and the registry's palette entry names it; the MCP's `save_theme` reads it from the `palettes` directory it saves into, so save the partner first. An app that emits its own catalogue passes `moreContrastOf(system, palette, palettes)` to `emitThemeCSS`. A second system and a hand-mapped palette for high contrast can be replaced by one partner palette. The partner reaches the web only: the token document a native app reads names no partner, and no SwiftUI or Compose member reads the platform's contrast setting. An iOS app that wants it loads a second token document, admitted with the partner palette, and installs it while `colorSchemeContrast` is `.increased` (`docs/native.md`).

  **The base type size stays 16px.** A system document's `overrides.type.base` is refused with its reason: the 16px base is the text-entry floor that stops iOS zooming the page on focus. A steeper `type.ratio` gives smaller `sm` and `xs` steps.

  **Admission reports a hairline in ΔL.** A failing border, underline or focus pairing now reads `reached ΔL 0.031, floor is 0.04` rather than an Lc measured against a floor of 0.

- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
  - @polymorph/rules@1.0.2
  - @polymorph/registry@1.0.3

## 1.0.2

### Patch Changes

- 192c31c: `polymorph update` keeps what the application imports, follows a renamed system, and respects an application that installs its own themes.

  **A vendored member the application imports stays.** A member that came along with another one, and that the members in `polymorph.json` no longer bring, was deleted by `update` even when the application imported it by path. `update` now reads the application's source outside the vendored directory. A member whose source it imports, by a relative path or by an alias that names the vendored directory, is added to the manifest's `components` with a note, so it stays and keeps being updated. Any other vendored file the application imports, and each vendored file a kept one imports, is kept and reported, under `--force` too, until the import is removed.

  **A renamed system moves to its new name.** The registry publishes `theme.renamed`, which maps each system and palette the catalogue shipped under another name to the name it has now: `shadcn` is `plain`, `fluent` is `flint`, `ios` is `pebble` and `macos` is `desktop`. `update` moves an install recorded under an old name to the new one: the manifest names it, its document is written, and the old document is deleted where it is as installed and kept where you edited it. The note names the system your code should use now. `polymorph add theme:shadcn` suggests `theme:plain`.

  **`"appInstallsThemes": true` in `polymorph.json`** tells `add` and `update` that the application installs its themes from a module of its own. They then leave the entry as it is, where each of them used to add the `installThemes()` import and call back.

  **The lint fragments name a token without a vendored system.** An install whose theme sheet holds no pairing, because the application builds its theme at run time or vendors a palette alone, wrote `VALUES = {}`, and a report named only the token family. Its fragments now carry the registry's token values for `plain`, the system `polymorph init` defaults to, and their header says whose values they are.

- Updated dependencies [192c31c]
  - @polymorph/registry@1.0.2

## 1.0.1

### Patch Changes

- 700e130: The CLI names the split packages, writes a new app, and vendors members in every web framework.

  **Breaking.** An install that vendors source declares `@polymorph/engine`, `@polymorph/react` and `@polymorph/rules` in the consumer's `package.json` where it declared `@polymorph/core`. The ESLint and Stylelint fragments it writes import `@polymorph/rules/eslint` and `@polymorph/rules/stylelint`, and the theme module it writes imports `@polymorph/engine/runtime`. In a project that vendored members with an earlier `polymorph add`, install `@polymorph/engine`, `@polymorph/react` and `@polymorph/rules` in place of `@polymorph/core`, and change the imports in the generated lint fragments and theme module to match. `polymorph add` writes `@polymorph/rules` to `devDependencies` and counts a package already in either map as present, and a theme or palette install on its own declares `@polymorph/engine` and `@polymorph/rules`, which the files it generates import.

  **`polymorph add` keeps your file.** A file that is already at an install path and that the manifest has no record of (your own `Button.tsx` under a `--dir` you already use) is kept and reported as `kept yours`, unless it is already exactly what would be written. `--force` still overwrites.

  **`polymorph init <dir>`** creates a new app that installs the packages, run from a checkout: the packages as npm aliases and `@polymorph/rules` as a dev dependency, an `.npmrc` that names `NODE_AUTH_TOKEN`, a catalogue theme (`--system`, default `plain`) compiled by the engine's Vite plugin, the lint configs, an `.mcp.json` for the checkout's MCP server, the system card, an `AGENTS.md`, and a first screen emitted from its spec. It then runs `pnpm install --ignore-workspace` with a token from `NODE_AUTH_TOKEN` or `gh auth token` (`--no-install` skips it), says when it used the GitHub CLI's token, and when the install fails tells a refused token from packages not published at the app's ranges. `--framework` chooses the app's framework:

  - `react` (the default): a Vite React app, `src/App.tsx` and the welcome screen as `src/screens/Welcome.tsx`.
  - `vue`: `vue`, `@polymorph/vue` and `@polymorph/vue-ui`, `@vitejs/plugin-vue`, a `vue-tsc` typecheck, `App.vue` and `Welcome.vue`.
  - `svelte`: `svelte`, `@polymorph/svelte` and `@polymorph/svelte-ui`, `@sveltejs/vite-plugin-svelte`, a `svelte-check` typecheck, the ESLint fragment that reads `.svelte` files with `svelte-eslint-parser`, `App.svelte` and `Welcome.svelte`.
  - `solid`: `solid-js`, `@polymorph/solid` and `@polymorph/solid-ui`, `vite-plugin-solid`, a `tsc` typecheck with Solid's JSX types, the fragment with the Solid settings and fix, `App.tsx` and the welcome screen as Solid TSX.
  - `angular`: Angular 22 (`@angular/core`, `@angular/common`, `@angular/compiler` and `@angular/platform-browser` at `~22.2.2`), `@polymorph/angular` and `@polymorph/angular-ui`, `@analogjs/vite-plugin-angular` compiling ahead of time, TypeScript `~6.0.3`, which Angular's compiler requires, a `tsconfig.json` with `strictTemplates` and an `ngc -p tsconfig.json --noEmit` typecheck, the ESLint fragment that reads inline templates with `@angular-eslint`, an `app-root` container bootstrapped without zone.js, and the welcome screen as `src/screens/welcome.ts`.

  Each framework's app gets that framework's system card and agent notes, and `init` refuses, before writing anything, a welcome screen that names a member absent in the framework.

  **`polymorph add --framework vue|svelte|solid|angular`** vendors that vocabulary's members from the registry's shells: the component, the compound parts its index attaches, the fixture, the members they import and each recipe beside its member. An install adds the framework's ESLint parser as a dev dependency where it needs one. `polymorph.json` records the framework, and `diff`, `update` and a later `add` plan in it. An unknown `--framework` is refused with the list of frameworks. An install in a framework writes that framework's own version ranges, read from its packages' manifests, so a Solid install pins each Zag machine at the exact version the Solid vocabulary is built against. `update` drops a member the framework's map now marks absent, and says the map's reason.

  **`add` and `update` refuse a checkout of polymorph**, another clone or worktree included, and any directory inside one, where they would vendor the vocabulary into its own source and splice the consumer's lint config into the checkout's; `init` refuses the same directories. `add --dry-run` still prints the plan there.

- Updated dependencies [700e130]
  - @polymorph/registry@1.0.1

## 1.0.0

The first versioned release. Earlier history is in git.
