---
'@polymorph/project': patch
---

`@polymorph/project` builds the operations for blocks, copies and one-offs as a designer makes
them.

- `saveAsBlock` saves elements of a screen as a block and places it where they were. One element
  is the block's root; several siblings next to each other are held in a `Stack` or `Inline` laid
  out as their parent. The elements keep their ids, and arrows and threads on them follow them
  through the placement.
- `placeBlock` places a block after a node (`spotAfter`), and `detachPlacement` puts a copy of the
  block's tree, with fresh ids, where a placement was.
- `throughBlocks` turns element operations that name an element of a placed block
  (`<placement>/<element>`) into the `block.set` that makes the change in the block. Removing,
  moving or wrapping a block's root acts on its placement. `blockReach` names every screen that
  draws a block and how many times, and `nearCopies` finds trees that differ from a block only in
  their text.
- `copyNodes` and `pasteNodes` copy elements with the blocks, inputs, named types and states they
  need, and put them after a node of a screen in the same project or another, with fresh ids.
- `undoOneOff` takes a one-off away, and `foldOneOffs` makes the system say what one or more
  one-offs said and undoes them. `systemWay` is the system update for a wish on a member, which
  `decide` gives for one element.
