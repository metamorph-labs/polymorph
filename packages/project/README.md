# @metamorph-labs/polymorph-project

The core of a design project made with the Polymorph UI library: the project format, the
operations that change a project, its history, the system's tokens and decisions, and the theme
proposer. It is framework-free and runs in a page, a worker and a server alike, so a design tool,
the MCP server and the command line give the same answer to the same request.

```sh
npm install @polymorph/project@npm:@metamorph-labs/polymorph-project
```

Each package is installed under its short `@polymorph/` name with an npm alias, so imports read as
they do in the docs.

```ts
import { proposeTheme } from '@polymorph/project/propose'

// `catalogue` holds the axes and the house systems and palettes: the registry's `theme` field.
const proposal = proposeTheme(catalogue, { intent: 'calm, editorial, warm paper', name: 'Ledger' })
proposal.system // a complete system document
proposal.palette // a complete palette document
proposal.lawful // the theme engine's verdict on the pair
proposal.words // each word of the intent, and whether the proposal read it
```

[polymorph.dev](https://polymorph.dev) shows what Polymorph is.
[docs/consuming.md](https://github.com/metamorph-labs/polymorph/blob/main/docs/consuming.md) is the
reference for using the packages from another repository, and
[docs/theming.md](https://github.com/metamorph-labs/polymorph/blob/main/docs/theming.md) explains
systems, palettes and the theme laws.

## What it is

- `PROJECT_FORMAT`: the identifier a project's manifest carries, `polymorph-project/1`.
- `checkProject(input, registry, { only })`: the project, or its faults, each with the file, the
  path in it and the element's id. `registry` is the vocabulary the screens are checked against:
  the registry's members and parts. `only` checks what a change touched (`changedParts(before,
  after)`) in a project the whole check accepted, with the same faults as the whole check.
- `toFiles(project)` and `fromFiles(files, registry, { previous })`: the project as the files of
  its folder, as paths and contents. The files are the same bytes on every run. Reading gives a
  screen edited outside the tool the ids it had in `previous`, and upgrades an older format.
- `bundle(files)` and `unbundle(text)`: the files as one `.polymorph` file.
- `addData`, `changeData`, `removeData`, `dataForProp`, `repeatElement` and `chooseElement`: the
  operations that give a screen its data and actions, show them in a prop, draw an element for each
  item of a list, and draw one or another by a value.
- `newId`, `assignIds` and `matchIds`: the lasting ids of screens, states, elements and the rest.
- `sanitiseSvg(text)`, `sniff(bytes)` and `LIMITS`: what an imported file is, and what of it is
  kept.
- `encodeLink(payload)` and `decodeLink(text, registry)`: one theme, or one screen with its
  states and blocks, as the text after `#` in a link.
- `apply(project, op, { registry })` and `applyAll(project, ops, { registry })`: the one way a
  project changes. An operation is a plain JSON object (`element.insert`, `system.set`,
  `frame.add` and the rest, `OPERATION_TYPES`). A change is checked with `checkProject`, in the
  scope of what it touched when the project is one the checker accepted, and returns the
  operation that undoes it; a refused change returns the project as it was, with the faults.
- `perform`, `undo` and `redo` keep the undo and redo stacks; `record`, `toLog`, `fromLog` and
  `nameVersion` keep the history log and named versions in `history/`; `restore` turns one project
  into another by operations, and `compare` lists what differs.
- `tokenTable(project, pairing, registry)`, `readability(project, pairing, registry)`,
  `setOverride`, `setMemberException` and `setPin`: the tokens a pairing resolves to and where each
  comes from, the theme laws' verdict with the field behind each fault, and the operations that
  change a system or a palette. `impact` names the members, screens and blocks a system change
  reaches.
- `decide(project, screen, element, wish, because, ctx)`: the lowest rung of the exception ladder
  that makes one wish on one element, and the system change that makes it for every element of
  the member. `oneOffs` and `repeated` list the one-offs a project holds. `undoOneOff` takes one
  away, and `foldOneOffs` makes the system say what one-offs said (`systemWay`) and undoes them.
- `saveAsBlock`, `placeBlock` and `detachPlacement`: elements saved as a block where they were,
  a block placed after a node, and a placement turned back into plain elements, with arrows and
  threads following the elements. `throughBlocks` turns a change named at an element of a placed
  block (`<placement>/<element>`) into the change to the block, and `blockReach` says where the
  block is drawn. `nearCopies` finds trees that differ from a block only in their text.
- `copyNodes` and `pasteNodes`: a copy of elements with the blocks, inputs, types and states
  they need, and the operations that put it after a node of any screen with fresh ids.
- `lawfulSpots(project, screen, carried, ctx)` and `readSpots`: every gap of a screen, in reading
  order, where a new element, a placed block or the nodes being moved may go, each checked as the
  drop would be, and the check's reason at each seat that refuses them. `dropOps` builds the
  group that puts them at a spot: an insert, or a move of each node, side by side.
- `ProjectStore`: the interface of a place a project is kept, a folder, one project file or a
  browser's own storage, which reads and writes files by their paths in the project's folder.
  `toStore(project, log)` and `fromStore(files, registry)` are the project with its history as a
  store holds them; reading brings the history up to files changed outside the tool (`catchUp`).
  `diffFiles` and `saver(store)` write only the files that changed, and `isProjectPath` names the
  files a store reads, so a folder's other files are left alone.
- `reconcile(base, ours, theirs)`: a change made to the files outside the tool merged with the
  tool's own. A JSON file merges key by key and its lists of items with ids item by item, a screen
  or a block by its elements' lasting ids, and a file both changed the same value of is a conflict
  that names the places.
- `proposeTheme(catalogue, { intent, pins, name, basedOn })`: a system and a palette from plain
  words and a brand's exact colours, checked by the theme engine's laws. Each word moves one axis
  one step or sets one value; a word it does not have comes back unread, never guessed at.

```ts
import { checkProject, fromFiles, toFiles } from '@polymorph/project'

const read = fromFiles(files, registry) // files: Map<path, string | Uint8Array>
if ('faults' in read) for (const fault of read.faults) console.log(fault.file, fault.path, fault.message)
else write(toFiles(read.project))
```

The JSON Schemas of the project's documents are in the package's `schema/` folder
(`project.schema.json`, `block.schema.json`, `assets.schema.json`, `canvas.schema.json`,
`comments.schema.json`), for an editor to check a file as it is typed. A screen file follows the
screen spec's own format.

The package reads no file and imports no node module.
