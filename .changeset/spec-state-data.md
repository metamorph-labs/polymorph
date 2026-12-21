---
'@polymorph/spec': patch
---

The check reads a screen's states' data against the types it fills: each state's value for an
input against the input's type, and the value each prop is bound to against the prop's type,
through an `$each`'s items. A `null` where an input or a field that may be left out takes no
`null` is read as left out, and the emitted `<Name>States` constant leaves it out, so the constant
satisfies the props it is typed by. Named data types are read from the vocabulary's optional
`dataTypes`, which `SpecVocabulary` gains; the registry and the run-time vocabulary carry them.

A structured object (`$object`) written where a prop takes something drawn, such as ChatThread's
`empty`, is refused with the element to write in its place.

The root entry's `validateSpec` and `checkSpec` read state data. `validateSpec` from
`@polymorph/spec/validate` reads it when the caller passes `checkStateData` as the `stateData`
judge, so a page that checks only what a model writes does not load the type reader.

`@polymorph/spec/validate` exports the reader the check uses: `readDataType(type, dataTypes)`
reads a printed type as the JSON values it takes (`DataShape`), `dataMisfit` says where a value
does not fit one, `absentNulls` leaves out the nulls that stand for a field left out, and
`admitsNull`, `typeAdmitsNull` and `describeShape` answer the rest.
