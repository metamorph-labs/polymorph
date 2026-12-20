---
'@polymorph/project': patch
---

`checkProject` takes `{ only }`, the parts a change touched (`changedParts(before, after)`), and
checks only those in a project the whole check accepted, with the same faults as the whole check.
`applyAll` checks a change to an accepted project this way, so a change to one system of a large
project costs what that system costs.
