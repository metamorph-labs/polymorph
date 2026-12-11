---
'@polymorph/cli': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

The tools say when the project holds another release of polymorph than they are. Every verb but
`init`, `update`, `diff` and `mcp` prints one line on stderr naming both releases, where the
project's was read (its vendoring manifest, `node_modules`, or a range in `package.json` that does
not admit the tools' release), the command that moves the project, and the one that runs the tools
at the project's release. The answer on stdout does not change, nothing is refused, and a
directory with no polymorph in it gets no line. The MCP server started with `--project` adds the
same line to its instructions. `@polymorph/cli` exports `projectRelease`, `releaseNote`,
`releaseInstruction` and `newerRelease`.
