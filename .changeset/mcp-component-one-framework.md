---
'@polymorph/mcp': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

`get_component` answers with the member as one framework reads it, and its default answer is about
half the size it was. `framework` names the framework; omitted, it is the project's (the one its
install manifest records, or whose vocabulary its `package.json` depends on), and React's in a
server with no project. The answer holds that framework's entry in `frameworks` and its members and
packages in `dependencies`, and leaves out what only this repository has: `files`, `spec`, the other
frameworks' entries with their sources and file closures, and the recipe's `tokens`,
`requiredSelectors` and `specOrder`. `full: true` answers with the registry's whole entry, as the
tool did before. `names` reads several members in one answer, `{ components, types, unknown? }`,
with each data type once; `name` works as before, and no field is renamed. `source: true` returns
the framework's own files. `polymorph component` takes several names, passes `--framework` to the
tool, and takes `--full`.
