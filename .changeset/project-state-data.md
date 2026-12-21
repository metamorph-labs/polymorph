---
'@polymorph/project': patch
---

`checkProject` and `checkScreen` read each state's data against the types it fills, as the screen
spec's check does: a value that does not fit the input's type, or the type of a prop it is bound
to, is a fault at its path in the state's data, and an operation that writes one is refused. A
fault the project's own check reports at a state's path is not reported twice.
