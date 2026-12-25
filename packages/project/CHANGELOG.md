# @polymorph/project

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

- e27fe6d: `@polymorph/project` builds the operations for blocks, copies and one-offs as a designer makes
  them.

  - `saveAsBlock` saves elements of a screen as a block and places it where they were. One element
    is the block's root; several siblings next to each other are held in a `Stack` or `Inline` laid
    out as their parent. The elements keep their ids, and arrows and threads on them follow them
    through the placement.
  - `placeBlock` places a block after a node (`spotAfter`), and `detachPlacement` puts a copy of the
    block's tree, with fresh ids, where a placement was.
  - `throughBlocks` turns element operations that name an element of a placed block
    (`<placement>/<element>`) into the `block.set` that makes the change in the block. Removing,
    moving or wrapping a block's root acts on its placement. `blockReach` names every screen that
    draws a block and how many times, and `nearCopies` finds trees that differ from a block only in
    their text.
  - `copyNodes` and `pasteNodes` copy elements with the blocks, inputs, named types and states they
    need, and put them after a node of a screen in the same project or another, with fresh ids.
  - `undoOneOff` takes a one-off away, and `foldOneOffs` makes the system say what one or more
    one-offs said and undoes them. `systemWay` is the system update for a wish on a member, which
    `decide` gives for one element.

- 7cf16a1: `reconcile(base, ours, theirs, choices)` takes a person's answer for each place where a change
  made outside the tool met the tool's own, and merges each file around those answers.

  - `ConflictChoices` answers by a file's path and a place its conflict names (`FileConflict.at`).
    A value takes the chosen side's. A list both sides reordered takes the chosen side's order,
    with what each side added kept. An element answered whole (`#n_k3x9q0aa`) is there or gone,
    and in its place, as the chosen side has it, with every element inside it.
  - `WHOLE_FILE` answers a file that does not merge by its content, such as an image, or a file one
    side removed.
  - A conflict lists only the places left unanswered, so the other changes in the same file are
    kept whatever the person chose.
  - `valueAt(file, place)` reads what one side's file holds at a place a conflict names, so a tool
    can show both sides to the person.

- e1c5fcb: A new package, `@polymorph/project` (`@metamorph-labs/polymorph-project`), holds the core of a
  design project: `PROJECT_FORMAT`, the identifier a project's manifest carries, and the theme
  proposer, `proposeTheme(catalogue, { intent, pins, name, basedOn })` on the `./propose` subpath.
  The proposer takes the house systems and palettes as an argument (the registry's `theme` field)
  and reads no file, so it runs in a page, a worker and a server alike.

  `propose_theme` and `polymorph theme propose` call it and answer as before. Each answer also
  carries `words`: every piece of the intent in the order written, with where it stands and what
  the proposal made of it (`read`, `unread`, `unknown`, `ignored`, or `name` for the product's
  name), so a person sees which words it used and which it did not understand.

- 35ec013: `@polymorph/project` says where something may go on a screen.

  - `lawfulSpots(project, screen, carried, ctx)` lists every gap, in reading order, where a new
    element, a placed block or nodes of the screen may be put: an element's children, or a prop that
    takes something drawn. Each is checked as the drop itself would be, so a listed spot takes the
    drop. `readSpots` gives every seat with its verdict, the check's reason where it refuses, and the
    gaps where moved nodes already are. A component's part, such as a Table's row or an AppShell's
    item, is listed only inside its component.
  - `dropOps` builds the group that puts the carried nodes at a spot: an insert, or a move of each
    node to stand side by side in the order the screen holds them. A prop that holds one node becomes
    a list of both.
  - `seatsOf`, `sameSpot` and `spotOfNodes` read the seats with no check, compare two spots, and name
    the gap where nodes are now.

- f6ed787: `@polymorph/project` reads, checks and writes a design project in the format
  `polymorph-project/1`: a folder of plain JSON files (`project.json`, `systems/`, `palettes/`,
  `screens/`, `blocks/`, `assets/`, `canvas.json`, `comments.json`).

  - `checkProject(input, registry)` returns the project, or faults that each name a file, a path in
    it and the element's id. It checks the manifest, each system and palette with the theme's own
    schema, each screen with the screen spec's validator and the fields a project adds (ids, the
    pairing, states, `$block` placements, `$asset` references), the canvas and the comments, and
    that every id is unique and every reference resolves. A comment whose element is gone is kept
    and listed as lost.
  - `toFiles(project)` writes the folder's files byte for byte the same on every run and for any
    order of the input's keys; `fromFiles(files, registry, { previous })` reads them back, gives a
    screen edited outside the tool the ids it had (`matchIds`), and upgrades an older format first.
  - `bundle(files)` and `unbundle(text)` hold a project in one `.polymorph` file.
  - `sanitiseSvg(text)` keeps only drawing from an SVG, and `LIMITS` names the size limits.
  - `encodeLink(payload)` and `decodeLink(text, registry)` carry one theme or one screen in a link.
  - The package ships JSON Schemas for the project's documents in `schema/`.

- 38eec97: `@polymorph/project` changes a design project through operations, and keeps its history.

  - `apply` and `applyAll` take operations, plain JSON objects such as `element.insert`,
    `system.set` and `frame.add`. Each change is checked with `checkProject` and returns the
    operation that undoes it. A refused change returns the project unchanged, with faults that name
    the operation's field or the project file and path at fault. An operation that names a placed
    block's element as `<placement id>/<element id>` is refused: a block changes through
    `block.set`.
  - `perform`, `undo` and `redo` keep undo and redo; `toLog` and `fromLog` keep the history log and
    named versions in the project's `history/` folder; `restore` and `compare` go back to a version
    and list what changed.
  - `tokenTable`, `readability`, `setOverride`, `setMemberException`, `setPin` and `impact` read and
    change a project's system and palettes. `decide` finds the lowest rung of the exception ladder
    for one wish on one element, and the system change that makes it for the whole member.

- d28e2c8: `newElementWithData(project, screen, member, registry, ctx?)` makes a new element of any member,
  including the ones `newElement` refuses because a required prop takes a list or a handler. Each
  required list becomes an input of the screen, bound to the prop and filled in every state with a
  small sample typed by the prop's type; a screen with no states gains a "Default" state to hold it.
  A required object is written in the prop as a structured object, and each required handler
  becomes an action of the screen bound to the prop. A list whose items hold a handler, such as a
  menu's items, is written in the prop with each item's handler bound to one action. A member's type
  parameter, such as DataTable's `Row`, stands for one small row type, so its rows, columns and
  handlers agree, and a chart's rows hold the keys its axis and series name. The result is the
  element, the operations to apply in one group with its `element.insert`, and the inputs they add.

  `sampleData(shape, hint?)` writes the least sample a type read by `readDataType` asks for.

- 6a2d869: `checkProject` takes `{ only }`, the parts a change touched (`changedParts(before, after)`), and
  checks only those in a project the whole check accepted, with the same faults as the whole check.
  `applyAll` checks a change to an accepted project this way, so a change to one system of a large
  project costs what that system costs.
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

- ac7d35e: `checkProject` and `checkScreen` read each state's data against the types it fills, as the screen
  spec's check does: a value that does not fit the input's type, or the type of a prop it is bound
  to, is a fault at its path in the state's data, and an operation that writes one is refused. A
  fault the project's own check reports at a state's path is not reported twice.
- 318b75d: `@polymorph/project` says where a design project is kept and merges a change made outside the
  tool with the tool's own.

  - `ProjectStore` is the interface of a place a project is kept: a folder, one project file or a
    browser's own storage. `isProjectPath` names the files a store reads and writes, so the other
    files of a folder are left alone.
  - `toStore(project, log)` and `fromStore(files, registry)` are a project with its history as a
    store holds them. Reading brings the history up to files a person or an agent changed outside
    the tool (`catchUp`), and opens the project with a new history when its history does not read.
  - `diffFiles`, `changesBetween` and `saver(store)` write only the files that changed.
  - `reconcile(base, ours, theirs)` merges two changes to a project's files: a JSON file key by key
    and its lists of items with ids item by item, a screen or a block by its elements' lasting ids.
    Where both changed the same value, it names the file, the places and the elements.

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
  - @polymorph/theme@1.0.31
