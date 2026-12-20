---
'@polymorph/project': patch
---

`@polymorph/project` changes a design project through operations, and keeps its history.

- `apply` and `applyAll` take operations, plain JSON objects such as `element.insert`,
  `system.set` and `frame.add`. Each change is checked with `checkProject` and returns the
  operation that undoes it. A refused change returns the project unchanged, with faults that name
  the operation's field or the project file and path at fault. An operation that names a placed
  block's element as `<placement id>/<element id>` is refused: a block changes through
  `block.set`.
- `perform`, `undo` and `redo` keep undo and redo; `toLog` and `fromLog` keep the history log and
  named versions in the project's `history/` folder; `restore` and `compare` go back to a version
  and list what changed.
- `tokenTable`, `readability`, `setOverride`, `setMemberException`, `setPin` and `impact` read and
  change a project's system and palettes. `decide` finds the lowest rung of the exception ladder
  for one wish on one element, and the system change that makes it for the whole member.
