---
'@polymorph/mcp': patch
'@polymorph/cli': patch
'@polymorph/registry': patch
'@polymorph/tools': patch
---

The MCP server costs a client less before its first call and answers in less text. Its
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
