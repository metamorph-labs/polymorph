# @polymorph/mcp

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

- Updated dependencies [1f146a9]
- Updated dependencies [e27fe6d]
- Updated dependencies [7cf16a1]
- Updated dependencies [e1c5fcb]
- Updated dependencies [35ec013]
- Updated dependencies [f6ed787]
- Updated dependencies [38eec97]
- Updated dependencies [d28e2c8]
- Updated dependencies [6a2d869]
- Updated dependencies [31ea7d4]
- Updated dependencies [ac7d35e]
- Updated dependencies [318b75d]
- Updated dependencies [c5c5a81]
- Updated dependencies [dbd6998]
- Updated dependencies [234d245]
- Updated dependencies [a3de044]
- Updated dependencies [eff73ef]
  - @polymorph/project@1.0.31
  - @polymorph/cli@1.0.31
  - @polymorph/spec@1.0.31
  - @polymorph/rules@1.0.31
  - @polymorph/registry@1.0.31
  - @polymorph/theme@1.0.31

## 1.0.30

### Patch Changes

- @polymorph/cli@1.0.30
- @polymorph/registry@1.0.30
- @polymorph/rules@1.0.30
- @polymorph/spec@1.0.30
- @polymorph/theme@1.0.30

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
  - @polymorph/cli@1.0.29
  - @polymorph/rules@1.0.29
  - @polymorph/registry@1.0.29
  - @polymorph/spec@1.0.29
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
  - @polymorph/rules@1.0.28
  - @polymorph/cli@1.0.28
  - @polymorph/registry@1.0.28
  - @polymorph/spec@1.0.28
  - @polymorph/theme@1.0.28

## 1.0.27

### Patch Changes

- Updated dependencies [a319300]
  - @polymorph/cli@1.0.27
  - @polymorph/rules@1.0.27
  - @polymorph/registry@1.0.27
  - @polymorph/spec@1.0.27
  - @polymorph/theme@1.0.27

## 1.0.26

### Patch Changes

- Updated dependencies [bb6dfc9]
- Updated dependencies [9ef4704]
  - @polymorph/rules@1.0.26
  - @polymorph/cli@1.0.26
  - @polymorph/registry@1.0.26
  - @polymorph/spec@1.0.26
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
- 76d7e00: `search_components` and `polymorph search` find a member by what other systems call it, from the
  alias table `design/aliases.json`, which now gives every member a few other names: `wizard` finds
  `Stepper`, `profile picture` finds `Avatar`, `key value` finds `DescriptionList`, `sidebar
navigation` finds `AppShell` and `SectionNav`, and `popup` finds `Dialog` and `Popover` before a
  date field. A word in a purpose counts where it starts a word, above a match inside one. Such a hit
  says what it matched (`` alias `wizard` ``). A query that matches nothing is answered with up to
  three members whose names are nearest it, each marked `nearest name`, and `polymorph search` says
  that nothing matched above them.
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
- Updated dependencies [f902a71]
- Updated dependencies [62186f8]
- Updated dependencies [041a332]
- Updated dependencies [041a332]
- Updated dependencies [041a332]
- Updated dependencies [b7f519d]
- Updated dependencies [c422f14]
- Updated dependencies [fc4004c]
- Updated dependencies [0b51c63]
- Updated dependencies [a14f47f]
- Updated dependencies [7b2edff]
- Updated dependencies [3832ed8]
- Updated dependencies [3302ae7]
- Updated dependencies [76d7e00]
- Updated dependencies [76d7e00]
- Updated dependencies [0d7f4a2]
- Updated dependencies [2a81c1a]
- Updated dependencies [2703777]
- Updated dependencies [ea9e1de]
- Updated dependencies [2e1f556]
- Updated dependencies [4b27431]
- Updated dependencies [76d7e00]
- Updated dependencies [ea9e1de]
- Updated dependencies [364e9a2]
- Updated dependencies [7d48e9f]
- Updated dependencies [7d48e9f]
- Updated dependencies [7d48e9f]
  - @polymorph/registry@1.0.25
  - @polymorph/cli@1.0.25
  - @polymorph/theme@1.0.25
  - @polymorph/rules@1.0.25
  - @polymorph/spec@1.0.25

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
  - @polymorph/theme@1.0.24
  - @polymorph/registry@1.0.24
  - @polymorph/cli@1.0.24
  - @polymorph/rules@1.0.24
  - @polymorph/spec@1.0.24

## 1.0.23

### Patch Changes

- Updated dependencies [cc20dc6]
- Updated dependencies [4d44413]
  - @polymorph/rules@1.0.23
  - @polymorph/cli@1.0.23
  - @polymorph/registry@1.0.23
  - @polymorph/spec@1.0.23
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

- Updated dependencies [539a6e9]
- Updated dependencies [d2992da]
- Updated dependencies [0166d29]
- Updated dependencies [3d48182]
- Updated dependencies [3d48182]
- Updated dependencies [04dd289]
- Updated dependencies [7dcb1e4]
- Updated dependencies [284437b]
- Updated dependencies [47cdd77]
  - @polymorph/theme@1.0.22
  - @polymorph/cli@1.0.22
  - @polymorph/registry@1.0.22
  - @polymorph/rules@1.0.22
  - @polymorph/spec@1.0.22

## 1.0.21

### Patch Changes

- @polymorph/rules@1.0.21
- @polymorph/cli@1.0.21
- @polymorph/registry@1.0.21
- @polymorph/spec@1.0.21
- @polymorph/theme@1.0.21

## 1.0.20

### Patch Changes

- fba7856: `@polymorph/engine/testing` exports `measureLayout`, the layout measure `pnpm layout` and
  `render_screen` run. A screen test in Vitest's browser mode calls it in the page it rendered
  into, at the window it set with `page.viewport`, and gets the page's layout faults: a page or
  region that scrolls sideways, text a box cuts, a control a box hides, a small control beside
  another, two members that touch, a focus mark that cannot be seen. `docs/consuming.md`, "Layout
  faults", has an example.

  The measure reports a new fault, `broken-figure`: a number, with its sign, currency or unit, laid
  over more than one line. `render_screen` reports it too. A screen that answered with no fault can
  now answer with one where a member breaks a figure too wide for it.

- Updated dependencies [a9904b4]
- Updated dependencies [a1135e7]
- Updated dependencies [914864d]
- Updated dependencies [e3b1237]
- Updated dependencies [5445807]
- Updated dependencies [8c3f8da]
- Updated dependencies [5445807]
- Updated dependencies [0fdef85]
- Updated dependencies [73c129a]
- Updated dependencies [97dd176]
- Updated dependencies [19b0014]
- Updated dependencies [6fa9499]
- Updated dependencies [fc2b872]
- Updated dependencies [3abe699]
- Updated dependencies [9fb9eb1]
- Updated dependencies [a050ef7]
- Updated dependencies [c8ed0d9]
- Updated dependencies [c07397d]
- Updated dependencies [3b0ec5a]
- Updated dependencies [fd0f0b6]
- Updated dependencies [d784a78]
  - @polymorph/registry@1.0.20
  - @polymorph/spec@1.0.20
  - @polymorph/theme@1.0.20
  - @polymorph/cli@1.0.20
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
  - @polymorph/cli@1.0.19
  - @polymorph/theme@1.0.19
  - @polymorph/rules@1.0.19
  - @polymorph/spec@1.0.19

## 1.0.18

### Patch Changes

- 2186c5c: **Every entry point starts the same server.** `serverFlags` reads the server's command line
  (`[--project <path>] [--read-only]`, an unknown flag refused) and `serveStdio` starts the server
  over stdio; the checkout's `polymorph-mcp` and the published tools' bins both use them.
  `render_screen` reads a page built ahead of time when its context names one (`screenPage`), and
  its advice for a missing browser is the entry point's (`browserSetup`, `checkoutBrowserSetup` for a
  checkout). `browserAdvice` takes that setup where it took the checkout's path.
- f5c3a2b: The server registers its tools from one table (`TOOLS`), and `toolCaller(context)` calls the same
  table by name in the same process: it checks the arguments with the tool's own schema and returns
  `{ value, images, isError }`, the answer the server would have sent before encoding it. A context
  with no project has no write tool, as a `--read-only` server has none. `serveStdio(context)` runs
  the server over stdio and resolves once the client has closed stdin and every request has its
  answer; `polymorph-mcp` and `polymorph mcp` both start the server with it.
- fc1e0ca: **`render_screen` reports two more layout faults.**

  - `no-gap`: a member that touches another member with nothing between them, in a box that lays its
    children out in flow, as a field placed directly above a Table in a Card does, or a member whose
    own border lies against the inside of a box's border with no inset. A member that paints nothing,
    such as a Table or an Image's frame, a member's own parts, members in a flex or grid container,
    and a bar that runs edge to edge are not reported.
  - `unseen-focus`: a control that, given keyboard focus, draws no mark, draws only an outline under
    2px, or draws an outline under 3:1 against what it is drawn on or cut by a box that cannot scroll
    to it. A mark on the box around the control, such as a field's frame, counts.

  The page gives each control keyboard focus after the picture is taken, so the pictures are
  unchanged, and puts focus and scroll positions back afterwards.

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

- Updated dependencies [5a4e457]
- Updated dependencies [f5c3a2b]
- Updated dependencies [b40ece2]
- Updated dependencies [786c025]
- Updated dependencies [5b73195]
- Updated dependencies [2186c5c]
- Updated dependencies [41606c8]
- Updated dependencies [2186c5c]
- Updated dependencies [49eed56]
- Updated dependencies [2186c5c]
- Updated dependencies [ddbd1d4]
- Updated dependencies [f5661ea]
  - @polymorph/cli@1.0.18
  - @polymorph/theme@1.0.18
  - @polymorph/registry@1.0.18
  - @polymorph/spec@1.0.18
  - @polymorph/rules@1.0.18

## 1.0.17

### Patch Changes

- 33749e6: **`render_screen` draws a spec as a product draws a model's screen at run time.** The screen page
  draws with `@polymorph/react/screen` and the run-time core (`@polymorph/screen`), so the picture is
  the one a product that draws the same spec shows. A FormField's control now gets the field's id and
  label in the picture, as it does in JSX, so a Switch inside a FormField is named by the field's
  label.

  How each callback input was filled is reported in the core's words. One that returns nothing is
  `an action; answers nothing` (`an action; answers a promise` when its type returns one). One that
  returns a value says what its type answers: `answers the key of its first argument`.

- Updated dependencies [b33e18c]
- Updated dependencies [a749193]
- Updated dependencies [430b1b0]
- Updated dependencies [a749193]
  - @polymorph/rules@1.0.17
  - @polymorph/registry@1.0.17
  - @polymorph/spec@1.0.17
  - @polymorph/cli@1.0.17
  - @polymorph/theme@1.0.17

## 1.0.16

### Patch Changes

- 3f28043: **`validate`, `emit_screen` and `render_screen` take a spec as an object.** `spec` was JSON text
  only, so an agent wrote the document inside a JSON string, escaped a second time, and a slip in
  that escaping failed the call with `the spec is not JSON` before anything about the screen was
  checked. `spec` is now the document itself or its JSON text, and both are read alike.
- Updated dependencies [2f0ddd2]
- Updated dependencies [3ce48d6]
- Updated dependencies [eadf74f]
- Updated dependencies [860e60b]
  - @polymorph/theme@1.0.16
  - @polymorph/rules@1.0.16
  - @polymorph/spec@1.0.16
  - @polymorph/registry@1.0.16
  - @polymorph/cli@1.0.16

## 1.0.15

### Patch Changes

- @polymorph/spec@1.0.15
- @polymorph/cli@1.0.15
- @polymorph/registry@1.0.15
- @polymorph/rules@1.0.15
- @polymorph/theme@1.0.15

## 1.0.14

### Patch Changes

- Updated dependencies [9b60a94]
  - @polymorph/registry@1.0.14
  - @polymorph/rules@1.0.14
  - @polymorph/cli@1.0.14
  - @polymorph/spec@1.0.14
  - @polymorph/theme@1.0.14

## 1.0.13

### Patch Changes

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
  - @polymorph/cli@1.0.13
  - @polymorph/rules@1.0.13
  - @polymorph/spec@1.0.13
  - @polymorph/theme@1.0.13

## 1.0.12

### Patch Changes

- 61b694c: The MCP server has a new read tool, `render_screen`, which lets an agent see a screen it specified.

  - It takes a web screen spec (the JSON text `validate` accepts) and a `system`, with an optional `palette` and `mode`, and draws the spec in a real browser at a phone width (375px) and a desktop width (1440px). The answer is JSON followed by one PNG for each view.
  - The JSON lists the layout faults measured in the page: `sideways-scroll`, `clipped-text`, `small-target` (a control under the 24px touch-target floor with another control beside it) and `cut-off`. Each names its element and gives the numbers.
  - `data` fills the spec's inputs for a populated screen, and `empty` lays values over it for a second drawing of the empty screen. With neither, each input is sampled from its type and the answer says how every input was filled. Callbacks are always stubs.
  - An unlawful spec is answered with its faults and not drawn. The tool writes nothing.
  - The tool needs a browser. Playwright is an optional dependency of the server, and its Chromium is downloaded once with `pnpm exec playwright install chromium` in the polymorph checkout. Without it, `render_screen` answers with that command and every other tool works as before.

  `polymorph init` writes one more line in the app's `AGENTS.md`, for every framework: it names `render_screen` and the command that downloads its browser.

- Updated dependencies [4186a6b]
- Updated dependencies [9f8c97f]
- Updated dependencies [96daa65]
- Updated dependencies [61b694c]
- Updated dependencies [6119b46]
  - @polymorph/cli@1.0.12
  - @polymorph/rules@1.0.12
  - @polymorph/spec@1.0.12
  - @polymorph/registry@1.0.12
  - @polymorph/theme@1.0.12

## 1.0.10

### Patch Changes

- @polymorph/rules@1.0.10
- @polymorph/spec@1.0.10
- @polymorph/cli@1.0.10
- @polymorph/registry@1.0.10
- @polymorph/theme@1.0.10

## 1.0.9

### Patch Changes

- @polymorph/cli@1.0.9
- @polymorph/registry@1.0.9
- @polymorph/rules@1.0.9
- @polymorph/spec@1.0.9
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
  - @polymorph/cli@1.0.8
  - @polymorph/spec@1.0.8

## 1.0.4

### Patch Changes

- Updated dependencies [22f607b]
  - @polymorph/theme@1.0.1
  - @polymorph/rules@1.0.3
  - @polymorph/cli@1.0.4
  - @polymorph/registry@1.0.4
  - @polymorph/spec@1.0.4

## 1.0.3

### Patch Changes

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
  - @polymorph/cli@1.0.3
  - @polymorph/registry@1.0.3
  - @polymorph/spec@1.0.3

## 1.0.2

### Patch Changes

- Updated dependencies [192c31c]
  - @polymorph/cli@1.0.2
  - @polymorph/registry@1.0.2
  - @polymorph/spec@1.0.2

## 1.0.1

### Patch Changes

- 700e130: The MCP server names the split packages, answers for every framework and platform, and gains tools that write.

  **Breaking.** `search_components` filters on `origin: 'installed'` where it took `'core'`, and its hits report the new value. `get_install_plan` and `install` name `@polymorph/engine`, `@polymorph/react`, `@polymorph/react-ui` and `@polymorph/rules`. For `emit_screen`, an expression in a binding comes back under `faults`, where it came back under `violations`. A client that auto-approved every polymorph tool because all of them read should review that setting: the server has tools that write (below).

  **Frameworks and platforms.** Every tool that takes `framework` accepts `react`, `vue`, `svelte`, `solid` and `angular`, and every tool that takes `platform` accepts `web`, `ios` and `android`. `get_system_card` renders the card for either. `search_components` leaves out what is absent there. `validate` lints Vue and Svelte single-file components, Solid TSX, and an Angular component module (its inline template included) or template, and checks a screen spec on its platform and against the framework's vocabulary. `fix` and `fix_file` take `framework` too, and `fix_file` reads `.vue`, `.svelte` and Angular `.html` files as well as TypeScript, JavaScript and CSS. Without `framework`, `validate`, `fix`, `fix_file` and `emit_screen` read TSX, and `validate` and `emit_screen` a web spec, as Solid's in a project whose package depends on `@polymorph/solid-ui` and not `@polymorph/react-ui`, and as React's otherwise; a React project reads as before. `get_theme_axes` takes `tokenValues: true` to include each system's token values.

  **Tools that write**, each landing what a read tool answered, in a **project**: the directory the server is started in, or `--project <path>`, a directory with a `package.json`. `--read-only` keeps the read tools and no write tool, and a flag the server does not know stops it with a usage line.

  - `emit_screen { spec, path }` compiles a screen spec, checked as `validate` checks one, to the file its path names: React or Solid TSX, a Vue or Svelte component, an Angular component module, or for a native spec SwiftUI or Compose. An unlawful spec writes nothing, and it replaces a file only when that file is itself an emitted screen.
  - `install { items, dir? }` runs `polymorph add`: it applies the plan `get_install_plan` returns, and keeps any file it did not put there or that the project has edited since. It refuses a project that is a checkout of polymorph or a directory inside one.
  - `save_theme { system, palette, dir?, overwrite? }` admits the pair through the theme engine and writes `<dir>/systems/<name>.json` and `<dir>/palettes/<name>.json`. An unlawful pair writes nothing.
  - `fix_file { path }` rewrites a file in the project with every red-rule violation that has exactly one lawful rewrite fixed, and reports the violations that are left. `fix { code }`, a tool that reads, returns the same rewrite of submitted code and writes nothing.

  `@polymorph/mcp` exports `emitScreen`, `install`, `saveTheme`, `fix`, `fixFile`, `READ_TOOL_NAMES` and `WRITE_TOOL_NAMES`.

- Updated dependencies [700e130]
- Updated dependencies [700e130]
- Updated dependencies [700e130]
- Updated dependencies [700e130]
  - @polymorph/cli@1.0.1
  - @polymorph/registry@1.0.1
  - @polymorph/rules@1.0.1
  - @polymorph/spec@1.0.1

## 1.0.0

The first versioned release. Earlier history is in git.
