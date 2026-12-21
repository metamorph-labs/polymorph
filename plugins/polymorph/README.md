# Polymorph for coding agents

Polymorph is an open-source UI library: one closed vocabulary of interface components for
React, Vue, Svelte, Solid, Angular and plain HTML, a theme engine that compiles your product's own
system and palette, and lint rules (the red rules) that keep design decisions out of application
code. This plugin gives Claude Code and Codex what they need to build with it in your app: skills
and an MCP server.

<!-- Every file in this directory is written by `pnpm agents` from packages/cli/src/plugin.ts and
     packages/cli/src/skills.ts in the polymorph repository. Edit those, not these. -->

## Skills

- `polymorph-screen`: any screen: a form, a table, a chart, a chat, formatted text
- `polymorph-rules`: a red-rule violation, a need no member covers
- `polymorph-setup`: installing, vendoring, upgrading, the agent files
- `polymorph-theme`: how the app looks
- `polymorph-runtime-screen`: a screen a model writes at run time
- `polymorph-agent-bridge`: an agent that operates the page
- `polymorph-native`: a SwiftUI or Compose screen

Each skill is a procedure with the exact commands and code. A skill's `references/` files hold
what one branch of its procedure needs, such as a chart, a conversation with a model or formatted
text in `polymorph-screen`.

## What it runs

The skills and the server run the published tools of release 1.0.30, the npm package
`@metamorph-labs/polymorph`:

```sh
npx -y @metamorph-labs/polymorph@1.0.30 card --framework react
npx -y --package @metamorph-labs/polymorph@1.0.30 polymorph-mcp --read-only
```

The first run downloads the package and its dependencies from npmjs.com with `npx`, about
170 MB on disk in some 12,000 files, which can take longer than a client waits for a server to start. Run
the first command once with `--help` to have the package ready, since both commands use the same
copy; Claude Code also waits longer when `MCP_TIMEOUT` is set, in milliseconds. A client on native Windows that cannot start `npx` runs it as `cmd /c npx` with
the same arguments. The server starts with `--read-only`: it reads the vocabulary, validates code and screen specs, draws
screens and proposes themes, and writes no file. It joins a designer's Studio only when they type
the code it gives, and changes their project there through Studio, which checks each change. The skills write through the CLI, in the project
the shell is in. Drawing a screen needs a Chromium that Playwright downloads; when it is missing,
the tools answer with the command that downloads it, and download nothing themselves.

Nothing is sent to Metamorph, and the tools collect nothing. See
[PRIVACY.md](https://github.com/metamorph-labs/polymorph/blob/main/PRIVACY.md) and [TERMS.md](https://github.com/metamorph-labs/polymorph/blob/main/TERMS.md).

## Install

Claude Code, in a terminal:

```sh
claude plugin marketplace add metamorph-labs/polymorph
claude plugin install polymorph@metamorph-labs
```

Codex, in a terminal. The commands need the Codex CLI: `npm install -g @openai/codex` installs it.

```sh
codex plugin marketplace add metamorph-labs/polymorph
codex plugin add polymorph@metamorph-labs
```

Inside Codex, `/plugins` lists the Metamorph Labs marketplace and installs Polymorph from it too.

Any harness that reads Agent Skills:

```sh
npx skills add metamorph-labs/polymorph
```

In a project of your own, `npx -y @metamorph-labs/polymorph@1.0.30 agents` writes the same skills, an `AGENTS.md`
block and the MCP entries for Claude Code, Codex and Cursor, with a server that writes into the
project. [docs/harnesses.md](https://github.com/metamorph-labs/polymorph/blob/main/docs/harnesses.md) says what each harness reads.

## Licence

MIT. See [LICENSE](https://github.com/metamorph-labs/polymorph/blob/main/LICENSE).
