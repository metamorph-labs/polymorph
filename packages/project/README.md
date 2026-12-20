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
- `proposeTheme(catalogue, { intent, pins, name, basedOn })`: a system and a palette from plain
  words and a brand's exact colours, checked by the theme engine's laws. Each word moves one axis
  one step or sets one value; a word it does not have comes back unread, never guessed at.

The package reads no file and imports no node module.
