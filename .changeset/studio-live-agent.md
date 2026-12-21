---
'@polymorph/project': patch
'@polymorph/mcp': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

A designer can let their coding agent work in the project they have open in Studio while they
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
