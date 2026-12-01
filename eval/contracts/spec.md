## What you hand back

One screen spec: a JSON document in the `polymorph-screen/1` format, in a single fenced `json`
block at the end of your final answer.

A spec is composition only: which members, which prop values, and which inputs they bind to. It
has no field for a style and no expression language. Data and callbacks come from the container
that renders the screen, as declared inputs.

- `spec` is `"polymorph-screen/1"`. `name` is the PascalCase component the emitter writes.
  `purpose` is one sentence.
- `inputs` lists what the screen is handed, as `{ "name", "type", "doc"? }`. `type` is one
  TypeScript type, written into the emitted props interface verbatim. Every binding in `root`
  names one of these, a function a member requires included.
- `types` (optional) maps a module to the type names the inputs mention: the vocabulary's own
  from `@polymorph/react-ui`, and the screen's domain types from a module of your choosing. A
  type is imported by its own name and an input writes it bare: `ReactNode` from `react`, not
  `React.ReactNode`.
- `root` is an element: `{ "component", "props"?, "children"? }`. `component` is a member or a
  compound part (`Member.Part`). An element has no field for a note: a remark for a reader goes
  in `purpose` or in an input's `doc`.
- A value (a prop value or a child) is a string, a number, a boolean, `null`, an element, a list
  of values, a binding `{ "$": "inputName" }`, a structured object `{ "$object": { … } }`, a list
  drawn from an input (`$each`) or a case (`$when`). A binding names a declared input, or a
  dotted path into one, and is never an expression.
- `{ "$each": "tickets", "as": "ticket", "key": "id", "element": { … } }` draws the element once
  for each item of a list input, in order. Bindings inside it read the item (`ticket.subject`);
  `key`, optional, is the path that tells items apart. An action called with the item is
  `{ "$": "onOpen", "with": ["ticket.id"] }`. A member that takes a list as a prop (a table's
  rows) is given the input itself.
- `{ "$when": "status", "cases": { "open": …, "solved": … } }` draws the case its value names: the
  literals of an input whose type is a union of string literals, or `"true"` and `"false"` for a
  boolean input or a path to a boolean in an input or an item. A value no case names draws
  nothing. There is no else and no operator: the container computes any other condition into a
  boolean or a union input.
- Both stand only where elements are drawn: among children, or in a prop that takes a node. Data
  a prop is given that depends on the state is an input of its own.
- Content that is sometimes absent is a `$when` when what is drawn changes with a state. When
  only the content changes, on a member that draws nothing when it is given nothing (an `Alert`
  with no title and no content, an `ErrorSummary` with an empty `errors`), it is a prop bound to
  an input that is empty while there is nothing to show. It is never an element the container
  builds and hands in as an input.

`validate` takes the document in `spec`, as the object itself or as its JSON text. It checks the document against the
registry, emits it as TSX, runs the red rules over that TSX, and returns every fault with its
path and every red-rule violation with the exception-ladder rungs that answer it.

The format's JSON Schema:
