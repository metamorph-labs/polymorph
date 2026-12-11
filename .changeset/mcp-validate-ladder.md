---
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

`validate`, `fix` and `fix_file` describe each rung of the exception ladder once per answer. A
violation's `climb` lists its rungs as `{ rung, name }`, and the answer's new `ladder` holds each
rung its reports name, `{ rung, name, summary, declaredAs }`, in the ladder's order. A reader of
`climb[].rung` and `climb[].name` reads the answer as before; one that read `summary` or
`declaredAs` from a violation's `climb` reads it from `ladder`. `@polymorph/mcp` exports `NamedRung`
beside `Rung`.
