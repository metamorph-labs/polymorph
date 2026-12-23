---
'@polymorph/project': patch
---

`@polymorph/project` says where something may go on a screen.

- `lawfulSpots(project, screen, carried, ctx)` lists every gap, in reading order, where a new
  element, a placed block or nodes of the screen may be put: an element's children, or a prop that
  takes something drawn. Each is checked as the drop itself would be, so a listed spot takes the
  drop. `readSpots` gives every seat with its verdict, the check's reason where it refuses, and the
  gaps where moved nodes already are. A component's part, such as a Table's row or an AppShell's
  item, is listed only inside its component.
- `dropOps` builds the group that puts the carried nodes at a spot: an insert, or a move of each
  node to stand side by side in the order the screen holds them. A prop that holds one node becomes
  a list of both.
- `seatsOf`, `sameSpot` and `spotOfNodes` read the seats with no check, compare two spots, and name
  the gap where nodes are now.
