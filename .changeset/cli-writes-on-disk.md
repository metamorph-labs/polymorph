---
'@polymorph/cli': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

`polymorph add`, `update`, `init` and `agents`, and an elements install's copy, check where
each path they write or delete resolves on disk before they write anything, as the MCP server's
write tools already did, with the same function. A vendored directory that is a link to a
directory outside the project, such as `src/polymorph`, is refused, and the refusal names the
path: `"src/polymorph/controls/Button.tsx" resolves outside it`. Nothing is written or deleted
there, or anywhere in the project, before the refusal. A file the project owns that is such a
link, `package.json` or a lint config, is left as it is, and the output says so. A path given
after `--out` (`theme emit`, `theme schema`, `icons`, `render`) is still written where it names,
and `theme emit` and `theme schema` now create its directories, as the other two did.
