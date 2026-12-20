# @metamorph-labs/polymorph-screen

Screens a model writes and a host draws while the product runs: the card a host puts in the model's
prompt, the check of the model's answer, and the reader of an answer that is still streaming. No
framework, no DOM and no dependencies. `@polymorph/react/screen` and `<poly-screen>` draw what it
checks.

```sh
npm install @polymorph/screen@npm:@metamorph-labs/polymorph-screen
```

Each package is installed under its short `@polymorph/` name with an npm alias, so imports read as
they do in the docs.

```ts
import { runtimeCard } from '@polymorph/screen/card'
import { checkAnswer } from '@polymorph/screen/check'

const members = ['Stack', 'Card', 'Text', 'Button', 'Input', 'FormField']
const system = runtimeCard({ members })
// … send `system` with the request, then check the model's whole answer:
const { ok, faults } = checkAnswer(text, { members })
```

[polymorph.dev](https://polymorph.dev) shows what Polymorph is, and its [install
page](https://polymorph.dev/install) gives the steps for each framework, for a new app or one you
have. [docs/consuming.md](https://github.com/metamorph-labs/polymorph/blob/main/docs/consuming.md)
is the reference for using the packages from another repository.

## What it is

Screens a model writes and a host draws at run time.

An agent inside a running product (a chat, a copilot panel, a tool result) writes a small
document, and the host draws it at once, as interactive UI in the host's own theme. The document is
a `polymorph-screen/1` screen spec: the same format `pnpm emit` turns into source for any framework
or platform, drawn here without a build. It names members of the vocabulary, their props and the
inputs they bind to. It has no field for a style and no expression language, so nothing in it runs.

This package is what every run-time renderer shares. It has no framework, no DOM and no
dependencies, and runs in a page, a worker and a server alike.

| Import                         | What it is                                                                                                                                                  |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@polymorph/screen/vocabulary` | `VOCABULARY`: the members, their props, parts and lawful cells, generated from the registry of the release you install.                                     |
| `@polymorph/screen/vocabulary/<Member>` | one member's generated metadata fragment, for a selective renderer. |
| `@polymorph/screen/select` | `selectVocabulary(fragments)`: combines selected fragments with the small all-name catalogue, preserving typo and refused-member faults without loading every member's metadata. |
| `@polymorph/screen/check`      | `checkScreen(document, { framework?, members?, addresses?, blocks?, assets?, state? })`: the spec validator's faults, plus a member the host does not allow and an address a screen may not hold, in each state a design project's screen declares. `checkAnswer(text, options)`: the same for a model's whole answer as text, with an answer cut short as a fault. |
| `@polymorph/screen/partial`    | `parsePartial(text)`: the document a model's answer holds so far, for drawing while it streams, and the prose around it.                                    |
| `@polymorph/screen/walk`       | `createScreen(options)`: the document, the host's data and the vocabulary, resolved into what a renderer draws, with actions, controlled values and faults. |
| `@polymorph/screen/card`       | `runtimeCard({ framework?, members?, addresses? })`: the text a host puts in the model's system prompt. `polymorph card --runtime` prints the same text.  |

The root re-exports the general run-time API. Import a subpath to load only what it needs:
`parsePartial` loads no vocabulary, the walk loads neither the vocabulary table nor the card, and
a renderer selects only the metadata fragments its host admits.

## Drawing a screen

A host draws with a renderer, and every renderer draws from `createScreen`, so a document
behaves the same in each of them:

- a data input is filled from the host's `data` by name, and is empty when the host has no value.
  An input whose type is longer than `MAX_TYPE_LENGTH` (500 characters) is a fault, and is data
  with no value;
- an input whose type is a function is a callback, and what a member is handed for it is decided
  by the prop or the field it is bound to, as a member calls a prop by the prop's type. Where that
  prop's type is a function that returns nothing, it is an action: the host is told
  `{ name, args, values, changed }` when the member calls it, and the member waits on a promise
  the host returns. Where it is a function that returns a value, it is a question the member asks
  while it draws (a row's key, a page's label), which no document can answer at run time: where
  the prop or field may be left out, nothing is passed and the member answers as it does by
  default; where it is required, a stub answers by that type. The host is never told of a
  question. Anywhere else (a text, a child, data, a field of an object type the vocabulary does not
  name), the binding is a fault and nothing is passed;
- a function in the host's `data` is never handed to a member as itself: a binding whose value is
  a function is a fault, wherever it is bound. Functions inside an object or a list the host binds
  whole (a column's `cell`) are the host's, and are passed as the host gave them;
- a control keeps what the reader chose, and its value is in `values` under its `name` (see
  below);
- a component is drawn only if the vocabulary has it and the host allows it (`members`), a prop
  only if the member takes it, a callback only if it is a function, and an object only as the
  format writes one (`{ "$object": … }`);
- an element is drawn only once every prop a reader needs has a value: a required prop that takes
  data (a label, an `alt`, options), as a member drawn without one is drawn empty or unnamed. One
  whose required data prop was never written, or was refused (a callback bound where none receives
  it, a function in the host's data, an object or an element that is not drawn), is drawn as
  nothing, with a fault that names the prop. Not counted: a required callback, which a stub
  answers; `children`; an address that was refused, as a link or an image without its address
  still reads, and is inert; a required prop bound to data the host has not given yet, drawn
  without it with a fault, so a screen keeps its shape while its data arrives; and a required slot
  (a prop that takes any node, such as a page's `actions`), which leaves the element drawn with
  the slot empty when its element is a fault or is never written. So a fault in one element never
  removes the elements around it, the page above it included. The exception is a member that
  reads one element it requires, as its child (a FormField's control) or in a prop that takes
  exactly one element (a SettingsRow's `control`): it is drawn once that element is; while a
  document streams it waits for it, and once whole, one without an element it can draw is a fault
  (the element above it is drawn). A prop that takes exactly one element and is optional (a
  Dialog's `trigger`, a page's `titleEdit`) is handed a drawn element or nothing: where its element
  is a fault, or it holds no element, it is left out;
- an element in a structured object is drawn only where the field's data type takes a node (an
  empty state's `action`). A field the type does not declare, or declares as text, numbers or
  booleans, holds no element at any depth: every element below it, through lists and structured
  objects, is left out with one fault at the field, and its other data is kept, so no control
  there holds a value in `values`. In an object whose type the vocabulary does not name (a row of
  the host's own type, a type written out in full), an element is drawn;
- a key a document writes (a prop's name, a structured object's field) is at most
  `MAX_KEY_LENGTH` (100) characters, as every node below a key carries it in its path; a longer
  one is a fault at its parent, and what it holds is not read;
- an address (a prop or a field named `avatar`, `href`, `nextHref`, `previousHref`, `src` or
  `srcSet`, whose text is a list of addresses) is passed only as text that is
  relative or `http:`, `https:`, `mailto:` or `tel:`, or a flat list of such text, from the
  document or from the host's data a binding puts there. Data nested inside an object the host
  binds whole is the host's responsibility: the walk passes it as the host gave it. A host that
  refuses addresses (`addresses: 'refused'`) is passed none: each is a fault, and a member that
  cannot be drawn without one (`Link`, `Image`, `Markdown` and the others `addressNeed` names) is
  not drawn;
- a document nests at most `MAX_DEPTH` (128) objects and lists: `parsePartial` stops reading
  deeper text with an `error`, `checkScreen` reports a fault, and the walk draws nothing deeper.
  An action's `args` and a control's value are reduced to at most `MAX_JSON_VALUES` (100,000)
  values, which bounds host data that shares one object at many levels. No text and no value
  makes `parsePartial`, `checkScreen`, `createScreen` or `update` throw, and each takes time in
  proportion to what it reads;
- a member that hosts another library's code (`ThirdParty`) is drawn only where the host names it;
- a screen a design project wrote is lowered first (`@polymorph/spec/lower`): a placed block is
  drawn from the host's `blocks`, an asset as the text the host's `assets` gives it, and a screen
  with states in one state, `state` or the first it declares, whose data fills each input the
  host's data leaves out. What another state shows is drawn as nothing in its place, a block or an
  asset the host does not give is a fault, a fault inside a placed block is at the placement, and
  each node carries its element's lasting id (`node.id`);
- a node that cannot be drawn is drawn as nothing and reported with its path. Each fault is told
  to `onFault` once in a drawing, by its path and message. A drawing begins when the screen is
  made, when a stream begins, and when the host gives a whole document, not streaming, that
  differs from the one drawn; a stream's chunks and new `data` are the same drawing;
- while a document streams, an element is drawn once every prop it requires is written and the
  text (`parsePartial`'s `cut`) has moved past its plain props, so a member is never drawn without
  a prop it requires nor with a half-written value, and a page is drawn while the elements in its
  props and its children are still being written; a prop written later arrives when it is whole.

### The values of named controls

`values`, and the `values` of each action, hold each control that has a `name`, as JSON, by that
name. A control's value is what the reader sees in it:

1. what the reader chose, until the document or the host gives the control another value, or the
   control at that place becomes another component or takes another name;
2. else the value the document or the host gives it (`value`, or a checkbox's `checked`);
3. else its default (`defaultValue`, `defaultChecked`);
4. else the empty value of its type: `null` where the type admits it (a Select with nothing
   chosen, an empty NumberInput or DatePicker), `[]` for a list (MultiSelect, CheckboxGroup),
   `false` for a checkbox or a switch, and `""` for text.

A control whose type has none of these is left out until it has a value; every control the
vocabulary has today has one. A value that is not JSON is reduced to JSON: a date or a time to its
ISO text. What the reader chose in a control the document gives no value is passed back to the
member as its default, so a member drawn again, such as a field in a dialog that opens again,
shows what `values` holds. A renderer keys each node by `key`, which holds a named control's
name, so a control drawn under another name is drawn afresh.

Two controls with one name are a fault, and `values` holds the last of them in document order:
an element comes before the elements its props hold, those in the order its props are written,
and then its children. That is the order of the text for a document that writes `props` before
`children`, as the card asks. A control named `__proto__`, `constructor` or `prototype` is a
fault, and is left out of `values`, as a host that copies `values` into an object with
`Object.assign` would set that object's prototype.

### What an action is, and is not

`values` is what the controls hold, not the person's word. The document wrote each control's
default and empty value, and chose the action's `name` and what its `args` carry. `changed` names
the controls whose value the person chose; every other value in `values` is the document's or the
host's. A host that acts on an action with consequences (a payment, a deletion, a message sent)
confirms it with the person outside the screen, in its own words, and does not take an action's
name as what the person meant.

## Asking a model for a screen

```ts
import { runtimeCard } from '@polymorph/screen/card'
import { checkAnswer } from '@polymorph/screen/check'

const members = ['Stack', 'Card', 'Text', 'Button', 'Input', 'FormField']
const system = runtimeCard({ members })
// … stream the model's answer into `text`; once it has ended:
const { ok, faults, prose } = checkAnswer(text, { members })
if (!ok) console.log(faults)
```

The card lists only the members the host allows, each with its props and their types, and ends
with the output contract, so the model needs no tool call. `checkAnswer` reports an answer that
ended before its document did, which `checkScreen` cannot see in the document a cut leaves.
