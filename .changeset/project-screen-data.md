---
'@polymorph/project': patch
'@polymorph/spec': patch
'@polymorph/cli': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

`@polymorph/project` builds the operations for a screen's data as a designer gives it.

- `addData`, `changeData` and `removeData` add an input or an action to a screen, rename it or
  give it another type wherever the screen reads it, and take out what nothing uses.
  `readDataKind` and `writeDataKind` turn a type into a kind a person picks (words, a number, one
  of a set, a list with fields) and back. `dataUses` says what uses each input.
- `dataForProp`, `actionsForProp` and `typeForProp` say which data a prop takes where its element
  is, which actions an event can run, and the type new data for a prop is given.
- `repeatElement`, `repeatFromWords` and `stopRepeating` draw an element for each item of a list,
  and `chooseElement`, `addCase`, `addCaseFrom` and `stopChoosing` draw one for a value of the
  screen's data. `removeDrawn` removes an element drawn either way.
- A new operation, `element.setChildren`, writes an element's children whole, value forms included.
- `@polymorph/spec/validate` exports `isTakenWord`, whether a language some screen is emitted in
  has taken a word, so no input is given it as a name.
