# Coding agents and their harnesses

A coding agent runs inside a harness: Claude Code, Codex, Cursor, or another that reads an
`AGENTS.md` and runs commands in a shell. A harness learns polymorph three ways:

- an instruction file it loads in every session (`AGENTS.md`, and `CLAUDE.md`, which includes it);
- skills, in the Agent Skills format, that it loads when a task matches one;
- tools: the CLI through a shell, and the MCP server.

All three are written from one description, `planAgents` in `packages/cli/src/agents.ts` with the
skill texts in `packages/cli/src/skills.ts`. `polymorph agents` writes them into a project,
`polymorph init` writes them into a new app, and `pnpm agents` writes the plugin in
`plugins/polymorph/` from the same texts. So the three say the same thing at the same release.

This guide says what each harness reads and how to set it up. [listing.md](listing.md) covers the
directories the plugin and the server are listed in.

## What `polymorph agents` writes

```sh
npx -y @metamorph-labs/polymorph@latest agents
npx -y @metamorph-labs/polymorph@latest agents --harness claude,codex --dry-run
```

| File | Read by | What it holds |
| --- | --- | --- |
| `AGENTS.md` | Codex, Cursor and most other harnesses; Claude Code through `CLAUDE.md` | A block between `<!-- polymorph:start: … -->` and `<!-- polymorph:end -->`: what the app is built with, what application code may not contain, the ladder, the commands for the card, a member, `validate` and `render`, and where the skills are. The rest of the file is the project's |
| `CLAUDE.md` | Claude Code | The line `@AGENTS.md`. A `CLAUDE.md` that exists keeps its text, and the line is added at its end |
| `.claude/skills/<skill>/` | Claude Code | The skills, left out on a first write when Claude Code has the plugin, whose skills are the same, and by `--no-claude-skills` |
| `.agents/skills/<skill>/` | Codex, Cursor and the other harnesses of the shared format | The same skills |
| `.mcp.json` | Claude Code | The `polymorph` server, run with `--project .`, beside the servers already there |
| `.cursor/mcp.json` | Cursor | The `polymorph` server as a `stdio` entry, run with `--project ${workspaceFolder}` |
| `.codex/config.toml` | Codex, in a project it trusts | A block holding `[mcp_servers.polymorph]` |
| `polymorph/system-card.md` | Every harness, through `AGENTS.md` | The card for the project's framework, as `polymorph init` writes it |
| `polymorph/agents.json` | `polymorph agents` | The hash of each part it wrote |

| Skill | What it holds |
| --- | --- |
| `polymorph-screen` | Building or changing a screen: the card, the members, a spec or code, `validate`, `fix`, `emit`, `render`. Its references hold a screen written in code and its container, a conversation with a model, charts and formatted text |
| `polymorph-rules` | A red-rule violation, rung by rung up the exception ladder |
| `polymorph-setup` | A new app, the vendoring route, the packages route step by step, the agent files |
| `polymorph-theme` | The theme documents, a brand's exact colours as a palette's pins and its own icons as an icon declaration, `axes`, `theme propose`, `theme hue`, `theme validate`, `theme emit`, `icons` |
| `polymorph-runtime-screen` | A screen a model writes while the product runs: the run-time card, the check, drawing while it streams, actions |
| `polymorph-agent-bridge` | An agent on the page that reads and operates the members: the bridge, its policy, tools and WebMCP |
| `polymorph-native` | A SwiftUI or Compose screen: installing the packages, emitting a screen from a spec, writing members, the theme on a device |

`polymorph-native` is written only into a project that holds an iOS or Android app at its top (a
Swift package, an Xcode project, a Gradle build, a Flutter app, or an `ios/` or `android/`
directory), or with `--native`, which the record keeps for later runs. A web project has no use
for it, and it is the largest skill.

A skill's `SKILL.md` is the procedure, and its `references/` files hold what one branch of the
procedure needs, so a harness loads a reference only when a step sends it there. Each skill
names the CLI command it runs. The ladder's rungs and the application rules in `polymorph-rules`
are read from the registry. The skills keep no copy of the card: `card` answers for the release the
command names, and a copy in a skill would fall behind the release a project installs.

`--harness` takes `claude`, `codex`, `cursor`, `generic` or `all`, comma-separated. With none, a
project gets `claude`, `codex` and `cursor`, or the ones it was set up for before. A harness named
is added to the ones written before, so a rerun never drops a harness's files. `--remove` takes the
same names and stops writing for them: the files only those harnesses read are removed where
nobody edited them, and a file another harness still reads stays (Codex and Cursor both read
`.agents/skills/`). The `@AGENTS.md` line in `CLAUDE.md` stays. `--framework` names the framework
the texts and the card are for. Without it, it is the one written before, else the one
`polymorph.json` records, else the first whose vocabulary `package.json` depends on, else React.

Every command the texts name whose answer depends on the framework (`card`, `search`,
`component`, `plan`, `validate`, `fix`, `emit`) names it, and the skills tell an agent to pass
`framework` to each MCP tool that takes one. A server the plugin starts has no project to read the
framework from, so without that argument it reads code as React's.

The always-loaded text gives `check src` as the command that runs the red rules, since it runs them
whatever the project's lint config holds. It says the project's lint (`npm run lint`, in the
package manager its lockfile names) runs the same rules only when its ESLint config shows it: the
config imports `@polymorph/rules` or spreads the fragment `polymorph.eslint.mjs` that `init` and
`add` write. Otherwise it calls the lint the project's own.

Every command the texts name runs the tools that wrote them: from the published tools,
`npx -y @metamorph-labs/polymorph@^<version> <verb>`, which resolves the copy a project lists as a
dev dependency and downloads the release otherwise; from a checkout, that checkout's bin by its
path on that machine.

The plugin's skills and server run the plugin's release, and a command run by hand may run any
release. When the project holds another release than the tools that answer (its vendoring
manifest's, else the one installed in `node_modules`, else a range in `package.json` that does not
admit the tools'), every verb but `init`, `update`, `diff` and `mcp` says so in one line on stderr,
with both releases, the command that moves the project and the one that runs the tools at the
project's release. The answer on stdout is the same. A server started with `--project` says it in
its instructions. A directory with no polymorph in it gets no line.

### Running it again

The one way to bring the agent files to a new release is to run `agents` again with that release's
tools. `polymorph update` copies vendored members and leaves the agent files alone.

- A part nobody edited since it was written is brought up to date.
- A part that already says what the release says is left as it is, so a rerun writes nothing.
- A part someone edited, or one `agents` did not write, is kept and named in the output.
  `--force` replaces it. A part is a whole skill file, the block in `AGENTS.md` or
  `.codex/config.toml`, the `polymorph` entry of an MCP config, or the line in `CLAUDE.md`.
- A file a release no longer writes is removed if nobody edited it, with its empty directories.
- A file the record lists that was deleted is written again. `--remove` is the way to stop writing
  a harness's files.
- A file whose lines end in CRLF, as Git's `core.autocrlf` checks text out on Windows, is compared
  as the LF text it holds, so it is not taken for an edit. A part written into it keeps its CRLF
  endings.
- Files a newer release wrote are not replaced by an older one: `agents` refuses, naming both
  releases, and `--force` writes the older release's files over them.
- `--dry-run` prints the same report and writes nothing.

An app written by an earlier `polymorph init` has an `AGENTS.md` with no block, a card and an
`.mcp.json` that `agents` did not record. The first run adds the block below the old text, which
can then be deleted, and keeps the card and the server entry as not its own. Running
`polymorph agents --force` once replaces those two.

`agents` writes nothing outside the project: a path a link carries out of it is refused, the record
`polymorph/agents.json` included, and so is a record that names one. A `.codex/config.toml` that
already declares the polymorph server in any form (a `[mcp_servers.polymorph]` table, a key under
`[mcp_servers]`, a dotted key) or holds `mcp_servers` as an inline table is kept as it is, because
TOML would refuse a second declaration. Like `add`, it refuses to write inside a checkout of polymorph, and plans
there with `--dry-run`.

## Claude Code

Claude Code reads `CLAUDE.md`, the skills in `.claude/skills/` and a project's `.mcp.json`. It asks
before it starts a server from a project's `.mcp.json`.

**In a project**, `polymorph agents --harness claude` writes those three. The skills appear in the
`/` menu by name.

**As a plugin**, with no files in the project:

```sh
claude plugin marketplace add metamorph-labs/polymorph
claude plugin install polymorph@metamorph-labs
```

The plugin's skills run as `/polymorph:polymorph-screen` and the others. Its server starts with
`--read-only`, because a plugin's server is not started in a known project: it reads the
vocabulary, validates, draws screens and proposes themes, and the skills write through the CLI,
which runs in the project. With no project it cannot read the app's framework, so the skills pass
`framework` to every tool that takes one. Passing the project to the server instead was not
chosen: the variable Claude Code offers for it (`${CLAUDE_PROJECT_DIR}`) is one Anthropic's
directory checklist refuses in a server's command other than `${CLAUDE_PLUGIN_ROOT}`, and Codex
offers a plugin's server no project path at all.
The plugin's manifest carries the fields Anthropic's directory lists it with (`displayName`, `icon`
and the links) and `network`, which declares the host its server reaches. Claude Code reads the
listing fields from v2.1.281 on and `network` from v2.1.328 on; an earlier release warns about or
refuses fields it does not know, so the plugin needs a current Claude Code.

`.claude/skills/` is shared by everyone who works in the project, and the plugin is one person's,
so the plugin decides only the first write. When Claude Code has the plugin installed and enabled
for the project and the record names no skills in `.claude/skills/`, `agents` leaves the directory
out, so each skill is listed once, under `polymorph:`, and says so, with the command that installs
the plugin. Skills an earlier run wrote there stay and are updated like any other file, and the
output says once that the plugin lists them too. `--no-claude-skills` removes them and records
`"claudeSkills": false` in `polymorph/agents.json`, so no later run writes them, whoever runs it.
`agents` reads the plugin's install from `~/.claude/plugins/installed_plugins.json` and whether it
is enabled from the project's `.claude/settings.local.json`, then its `.claude/settings.json`,
then `~/.claude/settings.json`. The plugin's skills name the plugin's release; when that differs
from the release `agents` runs as, the output says so.

## Codex

Codex reads `AGENTS.md` from the project root down to the working directory, skills in
`.agents/skills/` from the working directory up to the repository root, and MCP servers from
`~/.codex/config.toml`, and from a project's `.codex/config.toml` when it trusts the project.

**In a project**, `polymorph agents --harness codex` writes the block, the skills and the
`.codex/config.toml` block, and prints the command that adds the server for every project instead:

```sh
codex mcp add polymorph -- npx -y @metamorph-labs/polymorph@^<version> mcp
```

**As a plugin**: the commands need the Codex CLI, which `npm install -g @openai/codex` installs.
`codex plugin marketplace add metamorph-labs/polymorph` adds the marketplace in
`.agents/plugins/marketplace.json`, and `codex plugin add polymorph@metamorph-labs` installs
Polymorph from it, as `/plugins` does inside Codex. Codex then offers the plugin's skills under the
plugin's name (`polymorph:polymorph-screen`) and lists the server. The plugin is
read through its portable manifest, `plugins/polymorph/plugin.json`, with its server in
`plugins/polymorph/mcp.json`, read-only as in Claude Code.

## Cursor

Cursor reads `AGENTS.md`, skills in `.agents/skills/` (and in `.claude/skills/` and
`.codex/skills/`), and a project's `.cursor/mcp.json`. `polymorph agents --harness cursor` writes
the block, the skills and `.cursor/mcp.json`. A project set up for Claude Code as well holds each
skill in two directories Cursor reads, and Cursor lists both, unless Claude Code has the plugin and
`.claude/skills/` is left out. `.agents/skills/` is written for Cursor even beside Claude Code's
directory, because it is the directory the shared format names.

## Any other harness

A harness that reads `AGENTS.md` and runs a shell needs nothing more: every MCP tool is also a CLI
verb ([tooling.md](tooling.md#the-verbs-that-ask-the-mcp-tools)). `polymorph agents --harness
generic` writes the block and the skills in `.agents/skills/`, which the harnesses of the shared
format read. A client that takes an MCP server runs `npx -y @metamorph-labs/polymorph@^<version>
mcp --project <the project's path>`.

The open `skills` CLI installs the skills into any of the harnesses it knows:

```sh
npx skills add metamorph-labs/polymorph
```

It finds them through `.claude-plugin/marketplace.json`, in the plugin's `skills/` directory, so
the repository holds one copy. Those skills name the release the plugin is pinned to.

## The MCP entry on Windows

Every MCP entry runs `npx` as its command. A committed config is shared by everyone who clones the
project, so an entry that named `cmd /c npx` would break on macOS and Linux, and one written
differently on each machine would change with whoever ran `agents` last. The entries therefore name
`npx`, and the always-loaded text says the one change a client on native Windows may need: the
command `cmd` with the arguments `/c`, `npx`, and the entry's own arguments after them. Claude
Code's MCP guide gives `npx` as the command with no Windows form.

## The first start

`npx` resolves the tools from the project's `node_modules` when the project lists them, as an app
`init` writes does, and starts at once. Elsewhere it downloads the package and its dependencies the
first time: for a page with no build, which has no `package.json`, for a project that does not list
the tools, and for the plugin. The download is about 170 MB on disk in some 12,000 files from
about 300 packages, measured for the published 1.0.22, and it can take longer than a client waits
for a server to start.

Once the package is on disk, the server answers `initialize` in about a tenth of a second on a
current Apple laptop, because it loads only what lists its tools: ESLint, the framework parsers,
TypeScript, Prettier, Stylelint, Playwright and the members' sources are loaded by the first tool
call that needs them (`packages/tools/packaging.test.ts`). The install still holds all of them, because
`validate`, `fix`, `render_screen`, `add` and the other verbs read code in every framework with no
network.

`npx` keeps one copy for each way a package is named, so `@<version>` and `@^<version>` are two
copies. Run the command once with the package named as the entry names it, before a client starts
the server, so the download is done. The plugin names its release exactly:

```sh
npx -y @metamorph-labs/polymorph@<version> --help
```

A project's MCP entry names a range, so for it the command is
`npx -y @metamorph-labs/polymorph@^<version> --help`. `<version>` is the release the plugin's README
or the entry names. Claude Code also waits longer for a server when `MCP_TIMEOUT` is set, in
milliseconds.

The plugin starts its server with
`npx -y --package @metamorph-labs/polymorph@<version> polymorph-mcp --read-only`, the server's own
bin, which loads less before it answers than `polymorph mcp`. Both name the package the same way,
so they use the same copy.

## Working live in Studio

A designer can let an agent work in the project they have open in Studio while they watch
([studio-internals.md](studio-internals.md#connecting-an-agent)). The agent does it through the MCP server's live
tools, which every server over stdio offers, the plugin's `--read-only` one included, because they
write no file:

1. The designer asks the agent to connect to Studio. The agent calls `connect_studio`, with its
   own name as `agent`, and gives the designer the code it answers.
2. The designer types the code into Studio's Connect an agent. A small window opens, which joins
   Studio to the server and stays open while the agent works.
3. The agent reads with `get_studio_selection` and `get_studio_project`, and changes the project
   with `apply_in_studio`. Studio checks each group of operations and applies it as one step the
   designer can undo, or answers every fault.

The connection lasts as long as the server, so a harness that starts a server for each call cannot
hold one. Claude Code, Codex and Cursor keep their stdio servers running for the session. A harness
asks the person before it calls `connect_studio` or `apply_in_studio`, since neither is marked as
only reading. The `polymorph-screen` skill tells an agent when to connect, and its
`references/studio-live.md` lists every operation with its fields.
[tooling.md](tooling.md#the-live-tools-working-in-studio) has how the connection is made and what
each side checks.

## How to check it works

- `polymorph agents --dry-run` reports every part as unchanged once the files are current.
- `npx -y @metamorph-labs/polymorph@^<version> card` prints the card from the shell, as each skill
  does first.
- Claude Code's `/mcp` and Codex's `/mcp` list the `polymorph` server, and Codex's `/skills` lists
  the skills.

## Where the texts are held

`packages/cli/src/agents.test.ts` holds every command the texts and the plugin name to the verb
list (the verb, its flags and their values, its arguments, and the systems, palettes, frameworks
and members they name), each skill to the Agent Skills format, and `polymorph agents` to what this
guide says it does. `packages/cli/src/plugin.test.ts` holds the plugin to what `pnpm agents` writes
and to each directory's limits. [verification.md](verification.md) lists both.
