---
'@polymorph/spec': minor
'@polymorph/screen': minor
'@polymorph/tools': minor
---

A screen spec draws a list and a case from its inputs, and a native screen takes a view the app
passes.

- `{ "$each": "replies", "as": "reply", "key": "id", "element": { … } }` draws the element once
  for each item of a list input, in order; bindings inside it read the item (`reply.body`). Every
  web emitter writes its framework's loop (`map` with a key, `<For>`, `v-for`, `{#each}`,
  `@for`), SwiftUI a `ForEach`, and Compose `forEach` with `key`.
- `{ "$when": "status", "cases": { "open": …, "solved": … } }` draws the case its value names: a
  boolean's `"true"` and `"false"`, or the literals of an input typed as a union of string
  literals. There is no operator: the store decides, the spec says what each answer draws.
- `{ "$": "onOpen", "with": ["reply.id"] }` calls an action with the item of an enclosing
  `$each`, then with as many of the event's arguments as the action takes.
- The check refuses each form where nothing is drawn, a list that is no list, a case the type
  never takes, an item read outside its list, and a main Button an `$each` repeats in one
  section. A binding with an index is refused with the route: `$each`, or an input of its own.
- On iOS and Android an input typed `ReactNode` (from `react`) is a view the app passes: a
  parameter of the view after the model and the actions (`let composer: PMContent`), drawn where
  the spec binds it. Before, it passed the check and the emitter refused it.
- The native type table maps `Readonly<T>`, `Record<string, V>` and a union of text and numbers
  the member package names (`string | number` is `PMChartValue`), so a chart's rows are an input
  on iOS (`[[String: PMChartValue?]]`).
- A screen drawn at run time draws neither form: `checkScreen` and the walk report each as a
  fault and draw nothing in its place.

Nothing an existing spec emits changes.
