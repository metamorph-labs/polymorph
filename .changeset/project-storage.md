---
'@polymorph/project': patch
---

`@polymorph/project` says where a design project is kept and merges a change made outside the
tool with the tool's own.

- `ProjectStore` is the interface of a place a project is kept: a folder, one project file or a
  browser's own storage. `isProjectPath` names the files a store reads and writes, so the other
  files of a folder are left alone.
- `toStore(project, log)` and `fromStore(files, registry)` are a project with its history as a
  store holds them. Reading brings the history up to files a person or an agent changed outside
  the tool (`catchUp`), and opens the project with a new history when its history does not read.
- `diffFiles`, `changesBetween` and `saver(store)` write only the files that changed.
- `reconcile(base, ours, theirs)` merges two changes to a project's files: a JSON file key by key
  and its lists of items with ids item by item, a screen or a block by its elements' lasting ids.
  Where both changed the same value, it names the file, the places and the elements.
