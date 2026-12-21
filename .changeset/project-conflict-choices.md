---
'@polymorph/project': patch
---

`reconcile(base, ours, theirs, choices)` takes a person's answer for each place where a change
made outside the tool met the tool's own, and merges each file around those answers.

- `ConflictChoices` answers by a file's path and a place its conflict names (`FileConflict.at`).
  A value takes the chosen side's. A list both sides reordered takes the chosen side's order,
  with what each side added kept. An element answered whole (`#n_k3x9q0aa`) is there or gone,
  and in its place, as the chosen side has it, with every element inside it.
- `WHOLE_FILE` answers a file that does not merge by its content, such as an image, or a file one
  side removed.
- A conflict lists only the places left unanswered, so the other changes in the same file are
  kept whatever the person chose.
- `valueAt(file, place)` reads what one side's file holds at a place a conflict names, so a tool
  can show both sides to the person.
