# @metamorph-labs/polymorph

The command line and the MCP server of [Polymorph](https://github.com/metamorph-labs/polymorph), a
UI library that keeps every screen to the decisions your theme holds: application code composes
a set of components, lint rules report a value that would not follow the theme, and a one-off has a
declared place. This one package writes a new app, copies components into an app you
have, checks an app's code against the rules, and gives a coding agent the whole system as tools.
It needs no checkout of the repository: the registry and every file an install copies ship inside
it.

Run it with `npx`, always by this scoped name. The unscoped `polymorph` on npm is another package.

[polymorph.dev](https://polymorph.dev) shows what Polymorph is, and its
[install page](https://polymorph.dev/install) gives the steps for each framework, for a new app or
one you have. [docs/consuming.md](https://github.com/metamorph-labs/polymorph/blob/main/docs/consuming.md)
is the reference for using the packages from another repository.

## Three commands

```sh
npx -y @metamorph-labs/polymorph@latest init my-app      # a new app: React, or --framework vue|svelte|solid|angular|elements
npx -y @metamorph-labs/polymorph@latest add button dialog theme:pastel   # copy members and a theme into this app
npx -y @metamorph-labs/polymorph@latest check src        # the red rules over a directory, with no lint config
```

`init` writes a Vite app that installs the Polymorph packages from npmjs.com, themed, linted, with
a first screen and an `AGENTS.md` for a coding agent, then installs it with the package manager that
ran the command. `--registry github` installs from GitHub Packages instead, which needs a token.
`--no-install` writes the app and stops. `--dry-run` lists the files and writes nothing.

A product with a brand of its own states it in the theme, and nothing is approximated: its exact
colours are a palette's `pins` (the page, the surfaces, the text, the borders and the accent, in
light and in dark), which `theme propose --pins <file>` writes and `theme validate` checks, and
its own icons are an icon declaration that `icons <declaration> --out <file>` compiles.

The other commands: `diff` (what you and the release have changed in the copied files), `update`
(copy the release's changes where you have not edited), `theme validate | emit | schema` (check a
system and palette you wrote), `icons` (check and compile a brand's icon declaration), and `mcp` (the server, below). `polymorph --help` lists every
verb, and `polymorph <verb> --help` its flags.

## Evaluating Polymorph

Polymorph is young: it has few users outside its authors and a small community. Its quality is
held by tests a clone can run. Every component's states render and pass an accessibility scan in
every web framework on Chromium, Firefox and WebKit, and the iOS and Android accessibility audits
allow no defect. The React components use React Aria and Radix. An app keeps what it built if the
project stops: the licence is MIT, `polymorph add` copies a component's source into the app's
repository, and the tokens are CSS custom properties. The
[README](https://github.com/metamorph-labs/polymorph#evaluating-polymorph) says whom it suits, and
the [releases](https://github.com/metamorph-labs/polymorph/releases) show how often it changes.

## The MCP server

`polymorph mcp` runs the server over stdio, in the repository it is started in. The app `init`
writes is configured already: its `.mcp.json` holds

```json
{
  "mcpServers": {
    "polymorph": {
      "command": "npx",
      "args": ["-y", "@metamorph-labs/polymorph@^<version>", "mcp", "--project", "."]
    }
  }
}
```

and the app lists the package as a dev dependency, so `npx` runs the copy it installed. For another
client or repository, register the same command. `--project <path>` names the repository the write
tools write in, for a client that starts servers elsewhere, and `--read-only` starts a server with
no write tool. The `polymorph-mcp` bin is the same server.

The tools read the vocabulary (`get_system_card`, `search_components`, `get_component`,
`get_install_plan`, `get_theme_axes`), check code and screen specs against the rules (`validate`,
`fix`), propose a theme (`propose_theme`), draw a screen spec in a browser (`render_screen`), check
a design project's folder (`check_project`), make a link that opens a theme or a screen in Studio
(`open_in_studio`), and write into the project (`emit_screen`, `install`,
`save_theme`, `fix_file`, `new_project`). The live tools work in the project a designer has open
in Studio while they watch, once the designer types the code `connect_studio` gives
(`get_studio_selection`, `get_studio_project`, `apply_in_studio`); Studio checks and applies
each change, and they write no file.

`render_screen` draws with Playwright's Chromium. Playwright is an optional dependency and its
browser is downloaded once: when it is missing, the tool answers with the command that downloads
it, and every other tool works without it.

## A coding agent's files

```sh
npx -y @metamorph-labs/polymorph@latest agents             # AGENTS.md, the skills, the MCP entries, the card
npx -y @metamorph-labs/polymorph@latest agents --harness claude --dry-run
```

`agents` writes the files Claude Code, Codex, Cursor and other harnesses read in the repository it
runs in: a marked block in `AGENTS.md` (the rest of the file is kept), a `CLAUDE.md` that includes
it, the skills in `.claude/skills/` and `.agents/skills/`, the server's entry in `.mcp.json`,
`.cursor/mcp.json` and `.codex/config.toml` (other servers are kept), and the system card. It
records what it wrote in `polymorph/agents.json`. Run it again after an upgrade: what nobody
edited is brought up to date, and an edited file is kept and named (`--force` replaces it). `init`
writes the same files into a new app.

## Versions

Each release of this package answers for the release of the vocabulary it was published with. An
app `init` writes lists this package as a dev dependency at a caret range on that release
(`^<version>`), so `npx` in the app runs the installed copy. Node 24 or later.

The full documentation is in the repository:
[docs/tooling.md](https://github.com/metamorph-labs/polymorph/blob/main/docs/tooling.md) for the
command line and the server, and
[docs/consuming.md](https://github.com/metamorph-labs/polymorph/blob/main/docs/consuming.md) for
using Polymorph from another repository. MIT licensed.
