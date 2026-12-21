---
'@polymorph/project': patch
---

`newElementWithData(project, screen, member, registry, ctx?)` makes a new element of any member,
including the ones `newElement` refuses because a required prop takes a list or a handler. Each
required list becomes an input of the screen, bound to the prop and filled in every state with a
small sample typed by the prop's type; a screen with no states gains a "Default" state to hold it.
A required object is written in the prop as a structured object, and each required handler
becomes an action of the screen bound to the prop. A list whose items hold a handler, such as a
menu's items, is written in the prop with each item's handler bound to one action. A member's type
parameter, such as DataTable's `Row`, stands for one small row type, so its rows, columns and
handlers agree, and a chart's rows hold the keys its axis and series name. The result is the
element, the operations to apply in one group with its `element.insert`, and the inputs they add.

`sampleData(shape, hint?)` writes the least sample a type read by `readDataType` asks for.
