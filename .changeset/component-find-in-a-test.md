---
'@polymorph/tools': patch
---

`polymorph component <Name>` prints a `Find it in a test` section: the Testing Library query that
finds each part of the member, from its behaviour contract, such as
`getByRole('dialog', { name: title })` for a Dialog's panel. The MCP tool `get_component` answers
the same as `find`, each part with its `role`, the prop its `name` comes from, the state it is
stated in and the `query`. Both read the rows the docs site's Testing page draws.
