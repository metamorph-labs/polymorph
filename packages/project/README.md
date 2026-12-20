# @metamorph-labs/polymorph-project

The core of a design project made with the Polymorph UI library: the project format and the theme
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
- `checkProject(input, registry)`: the project, or its faults, each with the file, the path in it
  and the element's id. `registry` is the vocabulary the screens are checked against: the
  registry's members and parts.
- `toFiles(project)` and `fromFiles(files, registry, { previous })`: the project as the files of
  its folder, as paths and contents. The files are the same bytes on every run. Reading gives a
  screen edited outside the tool the ids it had in `previous`, and upgrades an older format.
- `bundle(files)` and `unbundle(text)`: the files as one `.polymorph` file.
- `newId`, `assignIds` and `matchIds`: the lasting ids of screens, states, elements and the rest.
- `sanitiseSvg(text)`, `sniff(bytes)` and `LIMITS`: what an imported file is, and what of it is
  kept.
- `encodeLink(payload)` and `decodeLink(text, registry)`: one theme, or one screen with its
  states and blocks, as the text after `#` in a link.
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
