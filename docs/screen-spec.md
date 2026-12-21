# Screen spec reference

<!-- Written by `pnpm spec:reference` from `packages/spec/src/reference.ts`. Do not edit. -->

A screen spec is a screen's composition as data: which members it draws, what each prop
holds, which inputs it binds, and which exceptions it declares. The check reads it against the
vocabulary before any code is written, and the emitter writes it as the presentational half of a
screen: a React or Solid component, a Vue or Svelte single-file component, an Angular standalone
component, a SwiftUI view or a Compose screen. The same document can be drawn at run time
([run-time-screens.md](run-time-screens.md)), without its lists and cases.

Written by hand, beside the emitted file:

- the container or the store that renders it: the data, its loading, the state a screen moves
  through, every asynchronous call, navigation, and what each action does;
- anything the format has no form for: an operator or a comparison (a store computes the
  `boolean` or the list), an index into a list, a handler's body, a style;
- a `Bespoke` zone's drawing, and a view the app passes to a native screen;
- the theme's install at the app's root.

[tooling.md](tooling.md#the-screen-spec) says how a spec is emitted and checked, and
`design/native/screen-contract.md` what a native screen is held to.

## The document: `polymorph-screen/1`

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `spec` | yes | `"polymorph-screen/1"` | Identifies the shape. Bumped by a breaking change. |
| `id` | no | text, `^[a-z]+_[a-z0-9]{8}$` | The screen’s lasting id in a design project. |
| `name` | yes | text, `^[A-Z][A-Za-z0-9]*$` | The component the emitter writes. |
| `purpose` | yes | text | One sentence. Becomes the emitted file’s doc comment. |
| `platform` | no | `"web"`, `"ios"`, `"android"` | The platform the screen is for; `web` when absent. A member the registry marks absent on it is a fault that names the substitute. |
| `theme` | no | a pairing |  |
| `types` | no | names, each with a list of texts | Module -> the type names the inputs mention. A screen is handed its own domain’s types (`Ticket`) and some of the vocabulary’s (`DataTableColumn`), and neither can be derived from the tree — the emitter writes `import type` lines from this and `tsc` checks them. Each key is a module specifier and each name an identifier. There is no default or namespace import: a type is imported by its own name and an input writes it bare, `ReactNode` from `react` and not `React.ReactNode`. |
| `inputs` | yes | a list of objects | What the screen is handed: data and callbacks. Everything a binding can name, and the only way behaviour enters a spec. Every binding in `root` names one of these, a function a member requires included. |
| `states` | no | a list of states | The states the screen is designed in, the first shown first. An element’s `states` names some of them. |
| `root` | yes | an element |  |

## Values

A value is a string, a number, a boolean, `null`, a list of values, or one of the objects below, each named by the key it cannot be without.

### An element

A member or a compound part, with its props and its children. An element has no field for a note or a comment: a remark for a reader goes in `purpose` or in an input’s `doc`.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `id` | no | text, `^[a-z]+_[a-z0-9]{8}$` | The element’s lasting id, which a design project keeps through moves and edits. No two elements of a screen share one. |
| `component` | yes | text | A vocabulary member, or a compound part like `SettingsRow.Group`. Checked against the registry — an invented name is a fault here rather than a runtime surprise. |
| `props` | no | names, each with a value | Every prop must exist on that component. That is what makes style unsayable. Every prop of the element is written here, and none beside it. |
| `children` | no | a list of values |  |
| `states` | no | a list of texts | The ids of the states the element shows in. Left out, it shows in every state. Only where elements are drawn, and never on `root`. |
| `exception` | no | an exception |  |

### A binding

The value comes from the screen’s own inputs.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `$` | yes | text, `^[A-Za-z_$][A-Za-z0-9_$]*(\.[A-Za-z_$][A-Za-z0-9_$]*)*$` | A declared input, optionally with a dotted path of names into it: `onSave`, `draft.subject`. Inside an `$each`, the item’s name too: `ticket.subject`. Not an expression — no calls, indexes, operators or elements. |
| `with` | no | a list of texts | On an action bound to an event inside an `$each`: the item, or paths into it, that the action is called with, before the event’s own arguments. `{ "$": "onOpen", "with": ["ticket.id"] }` calls `onOpen(ticket.id)`. |

### A structured object

A structured prop value — `emptyState`, a column, an option.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `$object` | yes | names, each with a value |  |

### A list: `$each`

One element for each item of a list, in the list’s order. Drawn only where an element is: among children, or in a prop that holds elements.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `$each` | yes | text, `^[A-Za-z_$][A-Za-z0-9_$]*(\.[A-Za-z_$][A-Za-z0-9_$]*)*$` | The list to draw: an input, or a dotted path into an input or an enclosing item. |
| `as` | yes | text, `^[a-z][A-Za-z0-9]*$` | The item’s name, which bindings in `element` read. No input has it. |
| `key` | no | text, `^[A-Za-z_$][A-Za-z0-9_$]*(\.[A-Za-z_$][A-Za-z0-9_$]*)*$` | The path into the item that names it apart from the others: `id`. Left out, the item is its own key, as a text or a number is. |
| `element` | yes | an element |  |

### A case: `$when`

What is drawn depends on a boolean or a union of string literals, one subtree for each value. Drawn only where an element is.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `$when` | yes | text, `^[A-Za-z_$][A-Za-z0-9_$]*(\.[A-Za-z_$][A-Za-z0-9_$]*)*$` | What decides: an input whose type is `boolean` or a union of string literals, or a path to a boolean in an input or an item. |
| `cases` | yes | names, each with a value | Each value, and what it draws: `"true"` and `"false"` for a boolean, the literals for a union of string literals. A value left out draws nothing. |

### An exception

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `rung` | yes | an integer | Which rung of the exception ladder (docs/rules.md) this is: 2 a contextual scope, 3 an instance patch, 4 a bespoke zone. Rung 1 is not an exception and rung 5 is a promotion, not a screen. |
| `because` | yes | text | Written for the reviewer who finds this in the inventory a year from now. |

## What a design project adds

A design project writes five things into a screen that no emitter and no renderer reads:
a lasting id on the screen, each state and each element (`id`, `^[a-z]+_[a-z0-9]{8}$`), the
pairing the screen wears (`theme`), the states it is designed in (`states`, and an element's
`states`), and references to its own blocks and assets (`$block`, `$asset`). Every one is
optional, and a spec with none of them is the spec it was.

The check holds an element's `states` to the states the screen declares, a state's `data` to
its declared data inputs, a placed block to a place where an element is drawn and an asset to a
prop that takes text. Whether a block, an asset or a pairing exists is the design project's to
check, as the spec does not hold them.

Before a spec is emitted or drawn it is lowered (`@polymorph/spec/lower`): each placed block is
the block's tree, each asset the text the project gives it, and the ids are dropped. An element
shown in some states is drawn inside a `$when` on a `screenState` input, whose type
is the union of the states' names in lower kebab case. The emitted file names the pairing in its
doc comment, and a web framework's file exports each state's data as `<Name>States`, typed by
the screen's props. A SwiftUI or Compose screen has no place for sample data, so it has no states
constant. At run time the walk draws one state, the first the screen declares unless the host
names another, and a node carries its element's id.

### A pairing: `theme`

The system and the palette the screen wears. The emitted file names them; the app installs the theme.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `system` | yes | text, `^[a-z][a-z0-9]*(-[a-z0-9]+)*$` | A system, by name. |
| `palette` | yes | text, `^[a-z][a-z0-9]*(-[a-z0-9]+)*$` | A palette, by name. |

### A state

A state the screen is designed in, with the data it shows. The emitted file exports each state’s data beside the component.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `id` | yes | text, `^[a-z]+_[a-z0-9]{8}$` | The state’s lasting id, which an element’s `states` names. |
| `name` | yes | text | What a designer calls it: `Empty`, `Saving failed`. Written in lower kebab case (`saving-failed`), it is the literal the emitted screen’s `screenState` takes, so no two states share it. |
| `data` | yes | names, each with a JSON value | A value for some of the screen’s data inputs, by input name. An input left out is filled as the screen’s host fills it. |

### A placed block: `$block`

A block of the design project, placed here. Drawn only where an element is. Lowering puts the block’s tree in its place.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `$block` | yes | text, `^[a-z]+_[a-z0-9]{8}$` | The id of the block the design project holds. |
| `id` | no | text, `^[a-z]+_[a-z0-9]{8}$` | The id of this placement, apart from the block’s own: a block placed twice is two things to select. |

### An asset: `$asset`

A font, an icon or a picture of the design project, where a prop takes text. Lowering writes the asset’s path or address in its place.

| Field | Required | Holds | What it is |
| --- | --- | --- | --- |
| `$asset` | yes | text, `^[a-z]+_[a-z0-9]{8}$` | The id of the asset the design project holds. |

## Input types

An input's `type` is one TypeScript type, which a web screen declares as it is written. On a native screen it is mapped by the native screen contract's table, and lands in the model, the actions, or the view's own parameters. Each row is the table run on its type.

| TypeScript | On a native screen | Swift | Kotlin |
| --- | --- | --- | --- |
| `string` | model data | `String` | `String` |
| `number` | model data | `Double` | `Double` |
| `boolean` | model data | `Bool` | `Boolean` |
| `string \| null` | model data | `String?` | `String?` |
| `'low' \| 'high'` | model data | `Priority` | `Priority` |
| `Ticket[]` | model data | `[Ticket]` | `List<Ticket>` |
| `readonly string[]` | model data | `[String]` | `List<String>` |
| `Set<string>` | model data | `Set<String>` | `Set<String>` |
| `Record<string, number>` | model data | `[String: Double]` | `Map<String, Double>` |
| `readonly Readonly<Record<string, string \| number \| null>>[]` | model data | `[[String: PMChartValue?]]` | `List<Map<String, PMChartValue?>>` |
| `unknown` | model data | `PMJSONValue` | `PMJSONValue` |
| `File` | model data | `PMFile` | `PMFile` |
| `DataTableSort` | model data | `PMDataTableSort` | `PMDataTableSort` |
| `(SelectOption \| SelectOptionGroup)[]` | model data | `[PMSelectOptionEntry]` | `List<PMSelectOptionEntry>` |
| `CalendarDate` | model data | `PMCalendarDate` | `PMCalendarDate` |
| `ReactNode` | a view the app passes | `PMContent` | `PMContent` |
| `() => void` | an action | `@MainActor () -> Void` | `() -> Unit` |
| `(id: string) => void` | an action | `@MainActor (String) -> Void` | `(String) -> Unit` |
| `(value: string \| null) => void` | an action | `@MainActor (String?) -> Void` | `(String?) -> Unit` |
| `(event: MouseEvent) => void` | an action | `@MainActor () -> Void` | `() -> Unit` |
| `(row: Ticket) => string` | an action | `@MainActor (Ticket) -> String` | `(Ticket) -> String` |
| `(() => void) \| null` | an action | `(@MainActor () -> Void)?` | `(() -> Unit)?` |
| `() => Promise<void>` | an action | `@MainActor () -> Void` | `() -> Unit` |

A union of string literals is an enum the record that holds the input declares, named after the input (`Priority` here). A type the table does not map is a refusal at the input, below.

## Refusals

Every fault the check gives is a path and a sentence that says what is wrong and what to write instead. Each row is a document written to draw one fault out, and the words the check gives back for it.

### The document

| Written | Path | The check says |
| --- | --- | --- |
| a field the format does not have | `$.notes` | `notes` is not in the schema — the fields here are `spec`, `id`, `name`, `purpose`, `platform`, `theme`, `types`, `inputs`, `states` and `root` |
| an input named with a reserved word | `$.inputs[0].name` | `class` is a word the language has taken — the emitted component destructures its inputs, and no parameter can be called that |
| an input declared twice | `$.inputs[1].name` | `title` is declared twice — the props interface would hold one field and the destructuring two identifiers of the same name |
| an input type that is not one TypeScript type | `$.inputs[0].type` | `string; let x = 1` runs on past the end of one type — an input's type is one TypeScript type, written into the props interface as it stands |
| a screen named as something the file imports | `$.name` | the emitted file would both declare `Stack` and import it as a member this screen composes — the declaration shadows the import, so name the screen something the file does not already hold |

### Members and props

| Written | Path | The check says |
| --- | --- | --- |
| a member the vocabulary does not have | `$.root.children[0]` | no component called `Modal` — did you mean `Dialog`, `Drawer`, `Popover`? |
| a prop the member does not have | `$.root.children[0].props.className` | `Button` has no prop `className` |
| a prop named as another system names it | `$.root.children[0].props.padding` | `Stack` has no prop `padding` — did you mean `p`? |
| a prop written beside `props` | `$.root.children[0].icon` | `icon` is a prop of `Button`, written here as a field of the element — a prop goes inside `props`: `{ "component": "Button", "props": { "icon": … } }` |
| a value the prop’s type does not hold | `$.root.children[0].props.size` | `Button` prop `size` wants `"sm" \| "md" \| "lg"`, got "xl" |
| a required prop left out | `$.root.children[0]` | `Button` is missing its required prop `label` |
| a variant and tone the grid does not have | `$.root.children[0].props.tone` | `Button` has no `solid` × `neutral` cell — solid takes accent, danger; outline, ghost take neutral |
| an icon the role set does not have | `$.root.children[0].props.icon` | `trash` is not an icon role — the set is closed, did you mean `delete`? |
| a Card inside a Card | `$.root.children[0].children[0]` | a Card inside a Card — cards do not nest (`card.md`): group inside a Card with a Stack, or make the inner region its own section of the screen |
| children on a member that takes none | `$.root.children[0]` | `Separator` takes no children |
| a structured object where things are drawn | `$.root.children[0].children[0]` | a structured object is data, and this is a place where things are drawn — a child, or a list that holds an element. Pass it to the prop that takes it |
| a structured object in a prop that takes something drawn | `$.root.children[0].props.media` | `media` takes something drawn, and a structured object is data, which no member draws — write the element it shows in its place: `{ "component": "EmptyState", "props": { … } }` with these fields as its props |

### Bindings

| Written | Path | The check says |
| --- | --- | --- |
| a binding to an input the screen does not declare | `$.root.children[0].children[0]` | `subtitle` binds to "subtitle", which the screen does not declare as an input — declare `subtitle` in `inputs` with its type, or bind an input that is declared |
| a binding to an input whose type the prop does not take | `$.root.children[0].props.tone` | `Text` prop `tone` wants `"primary" \| "secondary"`, and `isOpen` is `boolean`, which it does not take — give `isOpen` the prop's type, or bind an input that has it |
| a binding that is an expression | `$.root.children[0].children[0]` | `rows.length > 0` is not a binding — a binding names an input and, with dots, a path into it (`draft.subject`). It cannot hold an expression: a call, an index, a condition or an element is computed by the container that renders this screen, and handed in as an input |
| a binding with an index | `$.root.children[0].children[0]` | `rows[0].name` is not a binding — a path is names joined by dots, and holds no index, because an item a list may not have would stop a native view. Draw every item with `{ "$each": "steps", "as": "step", "element": { … } }`, or hand the one item the screen needs in as an input of its own (`firstStep`) |

### Lists and cases

| Written | Path | The check says |
| --- | --- | --- |
| `$each` over an input that is no list | `$.root.children[0]` | `$each` draws a list, and `title` is `string` — give the input a list type (`Ticket[]`), or bind it to the prop that takes it |
| an item named as an input | `$.root.children[0].as` | `title` cannot name the item — an input has the name, which the item would hide inside its element; name it for one item of the list (`ticket` for `tickets`) |
| `$each` or `$when` where nothing is drawn | `$.root.children[0].props.tone` | `$when` draws elements, and this is data, where nothing is drawn — a value that depends on the state is computed by the container and bound as an input (`"tone": { "$": "statusTone" }`), or the `$when` goes among children |
| a case a boolean never takes | `$.root.children[0].cases.yes` | `isOpen` is a boolean, whose cases are `"true"` and `"false"`, and this one is `"yes"` |
| `$when` by a type that is not closed | `$.root.children[0]` | `$when` decides by a value of a closed type, and `title` is `string` — give it the type `boolean` or a union of string literals; a container computes one from anything else (`hasReplies`) |
| `with` outside a list | `$.root.children[0].props.onClick.with[0]` | `with` passes the item of an enclosing `$each`, and `row` is no item — this binding is in no `$each` |

### Usage

| Written | Path | The check says |
| --- | --- | --- |
| a second main Button in a section | `$.root.children[0].children[1]` | a second main Button in this `Card` — a section has one solid accent Button, which marks its next step; make this one `"variant": "outline", "tone": "neutral"` |
| a main Button a list repeats in a section | `$.root.children[0].children[0].element` | a main Button inside an `$each` is drawn once for each item, so this `Card` holds more than one — a section has one solid accent Button; make this one `"variant": "outline", "tone": "neutral"`, or give each item a section of its own (a `Card`) |
| a danger Button before another in its group | `$.root.children[0].children[0]` | a danger Button before another Button in its group — the destructive one comes last, so the safe one is met first; move it last, or into a group of its own |

### Exceptions

| Written | Path | The check says |
| --- | --- | --- |
| a scope that is not declared | `$.root.children[0]` | `DensityScope` is a rung-2 exception and is not declared — add "exception": { "rung": 2, "because": "…" } |
| an exception at the wrong rung | `$.root.children[0].exception.rung` | `DensityScope` is rung 2, declared as rung 4 — declare `"rung": 2` |

### What a design project adds

| Written | Path | The check says |
| --- | --- | --- |
| an element shown in a state the screen does not declare | `$.root.children[0].states[0]` | `st_missing1` is no state the screen declares — its states are `st_saved001` |
| states on `root` | `$.root.states` | `root` is drawn in every state — give `states` to the elements inside it that some states leave out |
| state data for an input the screen does not declare | `$.states[0].data.count` | a state holds data for the screen's inputs, and the screen declares no input `count` — declare it in `inputs`, or leave it out of the state |
| state data that does not fit its input’s type | `$.states[0].data.count` | the state “Saved” holds `"three"` at `count`, and the input `count`, `number`, wants a number there — change the value, or leave it out |
| two states with one name in the emitted screen | `$.states[1].name` | `saved` is `saved` in the emitted screen, as the state at `$.states[0]` is — name the two apart |
| one lasting id on two elements | `$.root.children[0].id` | `n_page0001` is the id of `$.root` too — a lasting id names one thing, so a selection, a comment or a history entry finds it; give this one an id of its own, or leave it out and let the design project give one |
| a block placed where data is | `$.root.children[0].props.level` | a block is drawn as elements, and this is data, where nothing is drawn — place the block among children, or in a prop that takes a node |
| an asset where something is drawn | `$.root.children[0].children[0]` | an asset is written as text where a prop takes it, and this is a place where things are drawn — put the asset where a prop takes text: a picture’s `src`, an icon’s name |

### Native screens

| Written | Path | The check says |
| --- | --- | --- |
| a root that is no page archetype | `$.root` | a native screen’s root is a page archetype that draws the four load states, and `Stack` is not one — use ListPage, DetailPage, FormPage, Dashboard, SettingsPage, MasterDetailPage, SearchPage, ConversationPage or AuthPage |
| an input named `loadStatus` | `$.inputs[0].name` | `loadStatus` is the model’s first field, which the root archetype draws the four load states from — name the input something else, and set the status in the app’s store |
| an object type literal | `$.inputs[0].type` | `{ shown: number }` is an object type literal — Swift types by name, so name the structure: a vocabulary type such as `FilterResultCount`, or one of the app’s, in `types` |
| an event bound to data | `$.root.children[0].props.onClick` | `onClick` is an event, and `title` is model data — bind it to a function-typed input, an action |
| a variant or a tone that names no one cell | `$.root.children[0].props.variant` | `Button`’s variant and tone are one lawful cell on a native screen, and `ghost` pairs with `neutral`, `accent`, `danger` — give `tone` too |

### The emitted screen

A spec the check passes is emitted, and the red rules read the screen it emits, as they read code: a rule about the file as a whole, such as one opener on a page, has no field of the format to read. `validate` on a spec and `render_screen` run them, and say each at the element of the spec it is about.

| Written | Path | The check says |
| --- | --- | --- |
| a PageHeader and a Hero on one page | `$.root.children[1]` | the emitted screen breaks polymorph/one-opener: Unexpected <Hero> beside <PageHeader>: each renders the page's <h1>. Keep `<PageHeader>` on a working screen or `<Hero>` on an opening page (rung 1). |

### The emitter

A native screen the check passes can still ask for what the member package's contract cannot hold. The emitter refuses it and writes nothing.

| Written | The emitter says |
| --- | --- |
| an input of another type than the prop it is bound to | The Swift contract cannot express this screen: `Badge`’s `children` is `String`, and `count` is `Double` — give it a value of that type, or bind an input of that type |
