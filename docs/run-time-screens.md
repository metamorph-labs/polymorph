# Run-time screens

A run-time screen is a screen a model writes while your product runs, and your product draws at
once: generated UI, drawn with the vocabulary in your own theme, with no build and no source file.
An agent in a chat, a copilot panel or a tool result answers with a screen spec, the same
`polymorph-screen/1` document `pnpm emit` reads. A renderer draws it while it streams in. When a
member calls one of the document's actions, most often because the person pressed or submitted
something, your code is told as data, and you send that to the model as its next turn.

This page is for the engineer who puts such a screen in a product. It covers when to use one, the
loop a host implements, what the renderers do with a document, what a document cannot do, and
what each package exports.

Terms used on this page:

- **Host**: the product that asks a model for a screen and draws it.
- **Screen spec**: a `polymorph-screen/1` document: the inputs it binds to, and a tree of elements
  that name members, their props and what they hold ([tooling.md](tooling.md#the-screen-spec)).
  "The document" on this page is one screen spec.
- **Run-time card**: the text a host puts in the model's system prompt: the members the host
  allows, with their props, and the output contract, which says what the answer is.
- **Action**: a member's call of a callback input the document bound where a callback that
  returns nothing receives it, such as a Button's `onClick`. The host is told
  `{ name, args, values, changed }`.
- **Run-time renderer**, or **renderer** on this page: what draws a document at run time.
  `@polymorph/react/screen` draws it in React, and `<poly-screen>` and
  `@polymorph/elements-ui/screen` draw it as elements.
- **Member**, **vocabulary**, **framework**, **law**: as the [glossary](concepts.md#glossary)
  defines them.

## When to use it

Three parts of polymorph put a model in front of the vocabulary. They differ in when the model
works and in what it produces.

| | Emitting a screen | A run-time screen | The agent bridge |
| --- | --- | --- | --- |
| The model | writes a screen spec while the product is built | writes a screen spec while the product runs | reads and operates the members already on a page |
| What it produces | a source file (`pnpm emit`, the MCP tool `emit_screen`) that a developer commits and builds | a drawing in the person's page | nothing new: it fills, chooses and presses |
| Who sees it first | a developer, in review | the person using the product | the person using the product |
| Read | [tooling.md](tooling.md#the-screen-spec) | this page | [agents.md](agents.md) |

Use a run-time screen when the screen depends on what the person asked, so no developer can write
it in advance: a form the agent needs filled before it acts, a summary of what it found, a choice
between options it computed. Use an emitted screen when the screen is part of the product and is
reviewed, tested and kept. Use the bridge when the screen already exists and the agent works it.

The three share the vocabulary: the same members, props, lawful variant and tone cells and icon
roles, drawn in the host's theme. The first two also share the document format and its validator,
so a document a model wrote at run time is the input `pnpm emit` reads.

## The loop

A host does five things:

1. **Puts the run-time card in the model's system prompt.** The card lists the members the host
   allows, so the model can write a lawful document in one request, with no tool call.
2. **Streams the answer.** The model answers with the document in a fenced `json` block, sometimes
   after a sentence of prose.
3. **Draws the answer while it arrives.** The renderer reads the document out of the text so far
   and draws each element once its props are written.
4. **Sends each action to the model.** A press, a submit or a choice calls an action input of the
   document. The host is told the input's name, the call's arguments, the value of every named
   control and which controls the person changed, and sends that to the model as the next turn.
   An action with consequences, such as a payment or a deletion, the host confirms with the person
   outside the screen ([What an action is not](#what-an-action-is-not)).
5. **Changes what is drawn.** The host replaces the data whenever it changes, and the model's next
   answer replaces the document.

### The card

The members a host allows are one list, which the card, the renderer and `checkScreen` all take.
Keep it in a module of its own, so code in the browser can import it without the card:

```ts
// screen-members.ts
export const MEMBERS = ['Stack', 'Card', 'Heading', 'Text', 'Button', 'FormField', 'Input', 'Textarea'] as const
export type ScreenMemberName = (typeof MEMBERS)[number]
```

The React page turns that list into the component map it draws. Each import carries only that
member's generated run-time metadata:

```tsx
// screen-members.react.ts
import {
  Button as ScreenButton,
  Card as ScreenCard,
  FormField as ScreenFormField,
  Heading as ScreenHeading,
  Input as ScreenInput,
  Stack as ScreenStack,
  Text as ScreenText,
  Textarea as ScreenTextarea,
} from '@polymorph/react-ui/screen'
import { createScreenMembers, type ScreenMemberDefinition } from '@polymorph/react/screen'

import type { ScreenMemberName } from './screen-members'

const definitions = {
  Stack: ScreenStack,
  Card: ScreenCard,
  Heading: ScreenHeading,
  Text: ScreenText,
  Button: ScreenButton,
  FormField: ScreenFormField,
  Input: ScreenInput,
  Textarea: ScreenTextarea,
} satisfies Record<ScreenMemberName, ScreenMemberDefinition>

export const screenMembers = createScreenMembers(definitions)
```

Build the card where the model is called, usually a server:

```ts
import { runtimeCard } from '@polymorph/screen/card'

import { MEMBERS } from './screen-members'

// The same release, framework and members give the same text, so it is built once.
export const SYSTEM = runtimeCard({ members: MEMBERS })
```

`runtimeCard(options)` takes `framework` (`react` when absent, and `elements` for a page that
draws with `<poly-screen>`), `members` and `addresses`. Without `members`, the card lists every
member the framework draws except those a host has to allow by name
([What the host decides](#what-the-host-decides)). With `addresses: 'refused'` it lists no prop that
takes an address and no member that cannot be drawn without one ([Addresses](#addresses)). The card
has three parts: a paragraph that says what the model is doing; the members, each with its props
and their types, its parts and its lawful cells, then the data types those props take and the icon
roles; and the output contract. It says nothing about tokens, red rules or installing, which a
document cannot use. The registry composes all three (`composeRuntimeCard` in
`packages/registry/src/runtime-card.ts`), so `runtimeCard` and `polymorph card --runtime` print one
text.

Send the card as the system prompt, before anything that changes from one request to the next,
and mark it for your provider's prompt cache. Every request with the same card then reads it from
the cache. A provider caches a prompt only above a minimum length, which a card for a few members
may not reach. The agent eval sends the card this way: the whole system prompt, one block marked
for the cache, and no tools (`runtimeRequest` in `eval/run.mjs`).

The person's request goes in the message. When the screen should show your data, say in the
message which data you hold, each key with its type. A document binds a data input by the key's
name, and the renderer draws the value you pass under that name. A document can also write its
content as literal text.

A server that does not run JavaScript writes the card to a file once for each release with
`polymorph card --runtime` ([What it costs](#what-it-costs)). A page can also build it with
`loadScreen()` ([below](#loadscreen-on-a-page-with-no-build)).

### A React host

```tsx
import { useState } from 'react'
import { PromptInput, Stack } from '@polymorph/react-ui'
import { SelectiveScreenView, type ScreenAction } from '@polymorph/react/screen'

// Stand-in: your own call to the model, through your server, with SYSTEM as the system prompt.
// It keeps the conversation, calls `onText` with the answer so far each time more of it
// arrives, and resolves when the answer has ended.
import { askModel } from './model'
import { screenMembers } from './screen-members.react'

export function Assistant({ data }: { data: Record<string, unknown> }) {
  const [answer, setAnswer] = useState('')
  const [done, setDone] = useState(true)

  const send = async (message: string) => {
    setDone(false)
    await askModel(message, setAnswer)
    setDone(true)
  }

  const onAction = (action: ScreenAction) => {
    void send(`An action from the screen: ${JSON.stringify(action)}`)
  }

  return (
    <Stack gap={4}>
      <SelectiveScreenView
        text={answer}
        streaming={!done}
        members={screenMembers}
        data={data}
        onAction={onAction}
        onFault={(fault) => console.warn(fault.path, fault.message)}
      />
      <PromptInput label="Message" streaming={!done} onSubmit={(text) => void send(text)} />
    </Stack>
  )
}
```

- `members` is made with `createScreenMembers`; its imported definitions are both the components
  the renderer draws and its default allowlist, and the application ships the metadata of those
  members and no others. `SelectiveScreenView` draws such a map.
- `ScreenView` draws any member map against the complete vocabulary:
  `import * as members from '@polymorph/react-ui'`, a vendored copy, or a map of your own, lazy
  components included, with `allow` as the list of names a document may use. It takes the same
  props, and an application that draws with it ships every member's metadata.
- `text` is the answer so far, and the renderer reads the document out of it with `parsePartial`.
- `streaming` says that more is to come. No fault is reported for what has not arrived, and an
  element still being written waits. With `text` and no `streaming`, it is whether the text's
  document has not closed yet. A host that passes `streaming={false}` while chunks still arrive
  gives the screen a new whole document with each chunk: each is a new drawing whose faults are
  told again, and an element whose required text or data has not arrived is a fault and is not
  drawn.
- `onAction` returns nothing here, so no member waits on it. A handler that returns a promise
  makes a member that waits on its callback wait for it
  ([What the handler returns](#what-the-handler-returns)).

### A page with no build

```html
<poly-screen id="assistant" members="Stack Card Heading Text Button FormField Input Textarea"></poly-screen>

<script type="module">
  // Stand-in: the page's call to the model, through its server, with the card built for the
  // elements as the system prompt. It keeps the conversation, calls `onText` with the answer so
  // far each time more of it arrives, and resolves when the answer has ended.
  import { askModel } from './model.js'

  const screen = document.querySelector('#assistant')
  screen.data = { order: 'Order 1042' }

  async function send(message) {
    screen.streaming = true
    await askModel(message, (text) => {
      screen.text = text
    })
    screen.streaming = false
  }

  screen.addEventListener('poly-action', (event) => {
    send(`An action from the screen: ${JSON.stringify(event.detail)}`)
  })
  screen.addEventListener('poly-fault', (event) => console.warn(event.detail))

  send('I want a refund for order 1042.')
</script>
```

The page loads `polymorph.js` before this script, as every elements page does
([consuming.md](consuming.md#a-page-with-no-build)). It defines `<poly-screen>`, and the first
`<poly-screen>` to connect fetches the renderer. The card for this page is
`runtimeCard({ framework: 'elements', members })`, which lists only what the elements draw.
`streaming` is the page's to set: on while the answer arrives, and off when it ends, so an answer
cut short reports what it lacks. A page that sets `text` chunk by chunk and never sets `streaming`
gives the element a new whole document with each chunk: each is a new drawing whose faults are
told again, and an element whose required text or data has not arrived is a fault and is not
drawn. A server that renders the page can write a document it already has into the element, as a
`<script type="application/json">` child, and `<poly-screen>` draws it with no script on the page.

### A screen, from answer to action

Asked for a refund, a model might answer with this document. It binds the host's `order` and one
action:

```json
{
  "spec": "polymorph-screen/1",
  "name": "RefundRequest",
  "purpose": "Asks the person how much of an order to refund, and why.",
  "inputs": [
    { "name": "order", "type": "string", "doc": "The order's number, as the person reads it." },
    { "name": "onSubmit", "type": "() => void" }
  ],
  "root": {
    "component": "Card",
    "props": { "title": "Refund an order" },
    "children": [
      {
        "component": "Stack",
        "props": { "gap": 4 },
        "children": [
          { "component": "Text", "props": { "tone": "secondary" }, "children": [{ "$": "order" }] },
          {
            "component": "FormField",
            "props": { "label": "Amount" },
            "children": [{ "component": "Input", "props": { "name": "amount", "type": "number" } }]
          },
          {
            "component": "FormField",
            "props": { "label": "Reason" },
            "children": [{ "component": "Textarea", "props": { "name": "reason" } }]
          },
          {
            "component": "Button",
            "props": {
              "label": "Request the refund",
              "variant": "solid",
              "tone": "accent",
              "onClick": { "$": "onSubmit" }
            }
          }
        ]
      }
    ]
  }
}
```

The person types 40 and a reason, and presses the button. The host is told:

```json
{
  "name": "onSubmit",
  "args": [],
  "values": { "amount": "40", "reason": "It arrived broken." },
  "changed": ["amount", "reason"]
}
```

`args` is empty because a Button's `onClick` passes only an event, which says nothing a model can
use. `values` holds each named field's text, and `changed` says the person typed both. The host
sends this to the model, which answers with the next screen: a confirmation, a question, or the
same form with an `error` on a field.

### Changing what is drawn

- **New data.** Pass another `data`: the `data` prop in React, `screen.data` on `<poly-screen>`.
  Only what is bound to a value that changed is drawn again. In React, a new object that holds the
  same values draws nothing again.
- **The same answer, growing.** Each element stays drawn while more of the text arrives, with its
  state: a field the person is typing in keeps its text and its focus.
- **A new answer.** The model's next answer is a new document, which arrives from its first
  character. Until its root element is drawn, the screen is empty, and the old screen's elements
  go with what the person entered in them. The action that led to the new answer already carried
  that in `values`.
- **A document replaced whole.** A host that holds the document as an object passes it as
  `document` in React or `spec` on `<poly-screen>`. An element at the same place with the same
  component, and for a named control the same name, keeps its rendering and its state. A control
  the new document moves to another place, because an element is inserted before it, is drawn as a
  new, empty control there, named or not, and `values` no longer holds what the person typed in it.

## The run-time contract

What a document does at run time is decided once, in `createScreen` (`@polymorph/screen/walk`),
and every renderer draws what it resolves, so a document behaves the same in React and as
elements. The tests that hold each rule are named beside it.

### Data inputs

An input whose type is not a function is a data input. The renderer fills it from the host's
`data`, by the input's name. An input the host gives no value for is absent (`undefined`), never a
placeholder, so an optional prop bound to it takes its default. A required prop bound to it is not
passed, and once the document is whole it is a fault:
`` `Select` requires `options`, and the host's data holds nothing at `choices` ``. The element is
still drawn without that prop: a host often gives its data after the screen is first drawn, and a
screen that keeps its shape and fills in place shows where the data goes
(`packages/screen/src/walk.test.ts`). An input whose type is longer than `MAX_TYPE_LENGTH`
characters (500) is a fault, and is data with no value: its type is not read
(`packages/screen/src/hostile.test.ts`).

A binding names a declared input, or a dotted path into one (`order.number`). Each later name
reads one of the value's own properties, never one it inherits, so `order.constructor` reads
nothing (`packages/screen/src/actions.test.ts`).

### Callback inputs

An input whose type is a function is a callback input. What a member is handed for it is decided
by what receives it: the type of the prop, the list item or the structured object's field the
document binds it to. A member calls a prop by the prop's type, whatever the input declares, so
the receiver decides (`packages/screen/src/receivers.ts`, `packages/screen/src/walk.test.ts`):

- **Bound where a callback that returns nothing receives it** (a Button's `onClick`, a
  Pagination's `onPageChange`), it is an action. When the member calls it, the host is told
  `{ name, args, values, changed }`.
- **Bound where a callback that returns a value receives it**, it is a question the member asks
  while it draws, such as a row's key, which a table asks for each row on every drawing. No
  document can answer it at run time, and the host is never told of it, whatever the input
  declares:
  - where the prop or the field may be left out (a DataTable's `getRowName` and
    `isRowExpandable`, a column's `cell`), nothing is passed, and the member answers as it does by
    default: a column whose `cell` is bound draws the row's value;
  - where it is required (a DataTable's `getRowId`, a Pagination's `messages.page`), a stub
    answers by the receiver's return type: for `string`, a key for the first argument (the
    argument's `id`, the argument itself when it is text or a number, or a serial for each
    object); for `boolean`, `false`; for `number`, `0`; for a list type, an empty list; for
    `Promise<T>`, a promise of `T`'s answer; for anything else, nothing.
- **Bound where no callback receives it** (a Button's `label`, a child, a field the data type does
  not declare, a field of an object type the vocabulary does not name), it is a fault and nothing
  is passed: a member could hand it on as text or call it while it draws. Where that prop is
  required and takes text or data, as a Button's `label` does, the element is not drawn
  ([below](#an-element-a-required-prop-is-missing-from)).
  `checkScreen` reports the same fault (`packages/screen/src/check.test.ts`).

A required callback prop the document leaves unbound is answered the same way, by the prop's
type, and the host is not told of it either. So a member that requires a handler still draws when
the document gives it none (`packages/screen/src/actions.test.ts`).

### What an action holds

| Field | What it is |
| --- | --- |
| `name` | the callback input the document bound, which the member called |
| `args` | what the member passed its callback, reduced to JSON |
| `values` | what each named control holds, by its `name`, as JSON |
| `changed` | the names in `values` whose value the person chose, in document order |

`args` holds what the member passed its callback, reduced to what JSON can say, so a host in
another process or another language reads it as data (`packages/screen/src/walk.test.ts`):

- text, numbers and booleans are themselves; `NaN` and infinities are `null`, and a `bigint` is
  its text;
- a `Date`, and a date or a time from `@internationalized/date`, is its ISO 8601 text;
- a `Set` is a list, a `Map` an object, and a `File` or a `Blob` is `{ size, name, type }`;
- a DOM event, a DOM node, a React or Solid element and a function say nothing a host can use. One
  at the end of the list is dropped, and one before an argument that is kept is `null`, so every
  kept argument stays at its position: `onClick(event)` is `[]`;
- a value that holds itself is cut where it does, and one nested deeper than `MAX_DEPTH` is cut
  there;
- one reduction writes at most `MAX_JSON_VALUES` values (100,000), which bounds the host's data
  that shares one object at many levels. Arguments cut there are a fault at `$`, told once, and
  the host is told the first of them.

`values` holds every control the screen holds that has a `name` and a controlled value (`value`,
or a checkbox's `checked`), by that name, as JSON, whether or not it is on screen: a closed
dialog's field, a tab panel that is not selected, a collapsed accordion, a tooltip's, hover card's
or popover's content, a carousel slide that is not current. A control's value is what it holds
(`packages/screen/src/walk.test.ts`):

1. what the person chose, until the document or the host gives the control another value, or the
   control at that place becomes another component or takes another name;
2. else the value the document or the host gives it;
3. else its default (`defaultValue`, `defaultChecked`);
4. else the empty value of its type: `null` where the type admits it (a Select with nothing
   chosen, an empty NumberInput or DatePicker), `[]` for a list (MultiSelect, CheckboxGroup),
   `false` for a checkbox or a switch, and `""` for text.

So an action reports every named field, those the person left as they were and those not on
screen included, and `changed` names the ones whose value the person chose. A control's value that holds more than
`MAX_JSON_VALUES` values is a fault at the control, and `values` holds the first of them.

Two controls with one name are a fault, and `values` holds the last of them in document order. In
that order an element comes before the elements its props hold, those come in the order its props
are written, and its children come last: the order of the text for a document that writes `props`
before `children`, as the output contract asks. A control named `__proto__`, `constructor` or
`prototype` is a fault and is left out of `values`, because a host that copies `values` into an
object with `Object.assign` would set that object's prototype.

### What an action is not

An action is the document's word, not the person's. The document chose the action's `name` by
the input it bound, and the member chose what `args` carries. `values` is what the controls hold:
a default the document wrote, or the empty value of the control's type, until the person changes
it. `changed` names the controls the person did change; every other value in `values` is the
document's or the host's. A host that acts on an action with consequences (a payment, a deletion,
a message sent) confirms it with the person outside the screen, in its own words, and does not
take an action's name as what the person meant (`packages/screen/README.md`).

An action is not proof that a person acted, either. A member calls some callbacks on its own:

- `Countdown` calls `onEnd` when its time is reached, and once as it is drawn when `until` has
  already passed (`packages/react-ui/src/structure/Countdown.tsx:47` and `:97`,
  `packages/solid-ui/src/structure/Countdown.tsx:91`).
- A field drawn with `autoFocus` (`Input`, `Textarea`) takes focus as it is drawn, so it calls
  `onFocus` (`packages/react-ui/src/controls/Input.tsx:258` and `:275`,
  `packages/solid-ui/src/controls/Input.tsx:159` and `:254`).
- A `Dialog` or `Drawer` drawn already open (`defaultOpen`, or `open`) moves focus to the first
  element in its body that takes focus, unless its `initialFocus` names its dismiss control, so a
  field there calls `onFocus` as it is drawn
  (`packages/react-ui/src/overlays/modal-focus.ts:50-57`,
  `packages/solid-ui/src/overlays/Dialog.tsx:123`, `packages/solid-ui/src/overlays/Drawer.tsx:92`,
  through `modalFocusTarget` in `packages/engine/src/conventions/modal-focus.ts`).
- `TableOfContents` calls `onCurrentChange` with the current section as it is drawn, and again as
  the page scrolls (`packages/react-ui/src/structure/TableOfContents.tsx:94`, through
  `watchSections` in `packages/engine/src/conventions/sections.ts`).
- `Toast` calls `onDismiss` when its time runs out or a newer toast evicts it
  (`packages/engine/src/toast/store.ts:61-66` and `:240`). The elements draw it; React raises a
  toast with `toast()`, and its default members leave `Toast` out.
- `AudioPlayer` calls `onEnded` when a recording the person started reaches its end
  (`packages/react-ui/src/structure/AudioPlayer.tsx:228`,
  `packages/solid-ui/src/structure/AudioPlayer.tsx:184`), and `onPositionChange` each second it
  plays (`packages/react-ui/src/structure/AudioPlayer.tsx:144`,
  `packages/solid-ui/src/structure/AudioPlayer.tsx:201`).
- An agent that operates the page through the agent bridge ([agents.md](agents.md)) presses and
  fills as a person does, and the member calls the same callbacks.

Such an action carries an empty `changed`, as a press of a plain button does, so `changed` cannot
tell the two apart. A host that sends every action to the model therefore bounds how many turns an
answer may start with no act of the person's between them, such as a document whose every answer
holds a `Countdown` already past, and confirms an action with consequences outside the screen.

### Controls follow the reader

A controlled prop is a prop with the event that reports its change: `value` with `onChange`, `x`
with `onXChange`. The value the person chose stands until the document or the host gives that prop
a different value, so a document replaced with the same value does not undo the person's typing
(`packages/screen/src/walk.test.ts`, `packages/react/src/screen/screen.test.tsx`,
`packages/elements-ui/src/screen/screen.test.ts`). A document's value is compared by its content,
and the host's data by identity. A control the document gives no value keeps its own state, as an
uncontrolled field does, and `values` still holds what the person chose. That choice is passed
back to the member as its default, so a member drawn again, such as a field in a dialog that
opens again, shows what `values` holds. A choice is let go when its control takes another name,
and both renderers draw a control under another name as a new control, so neither `values` nor
the field shows one control's text under another control's name
(`packages/react/src/screen/values.test.tsx`, `packages/elements-ui/src/screen/guards.test.ts`).

When a document binds the change event to an action input (`"onChange": { "$": "onEdit" }`), the
screen holds the new value before it tells the host, so the action's `values` already has it.

### What the handler returns

When the host's action handler returns a promise, a member that waits on its callback waits on
it: a ConfirmDialog stays open and busy until the promise settles. In React the handler is
`onAction`. On `<poly-screen>`, a `poly-action` listener hands the member a promise with
`event.waitUntil(promise)` (`packages/react/src/screen/screen.test.tsx`,
`packages/elements-ui/src/screen/screen.test.ts`). Any other value the handler returns is not
passed on. When the handler returns no promise and the receiving callback, or the input, is
typed to return one, the member gets a promise of nothing.

### Updating a drawing

A drawing is updated in place. The walk keeps a node's object while nothing it draws changes, and
gives each node a key: its place in the document, and for a named control its name as well
(`$.root.children[0]#email`). Both renderers key a node by it. A longer streamed document, new
data or the person's input therefore draws again only what changed, and mounts no element twice
(`packages/react/src/screen/screen.test.tsx`, `packages/elements-ui/src/screen/screen.test.ts`).
A control whose key changes is a new control: one that takes another name, and one a new document
moves to another place by inserting an element before it.

## Streaming

`parsePartial(text)` (`@polymorph/screen/partial`) reads the text a model has written so far as
the document it holds so far. The text may be prose and then a fenced block. The document is read
from the first fence marked `json`, or unmarked, and from the first brace that opens an object
when the text has no fence. While the last line may still become a fence's opening line (one or
two backticks, or three and what follows them), it waits for that line to end; a line that begins
with code (`` `name` is … ``) is prose. It returns:

| Field | What it is |
| --- | --- |
| `document` | the document so far; `undefined` before its first brace |
| `complete` | whether the document's outermost brace has closed |
| `open` | the path of the string still being written, or `null` |
| `cut` | the path of the innermost value the text ends inside, or `null` when the document is whole or has not begun |
| `error` | where the text stops being JSON, and why, or `null`; the document holds what came before |
| `prose` | the text outside the block that holds the document, each part trimmed and two parts joined by a blank line ([below](#the-models-prose)) |
| `fence` | `open` from the first backtick of the document's fence until its closing line begins, then `closed`; `null` for a document with no fence and for text with no such block |

It keeps a string a person reads while it is written, so text appears as it arrives. It leaves out
anything else until it is whole: a `component` name or a prop name (`Butt` is not `Button`), a
number (`12` may become `120`), `true`, `false` and `null`, a binding, an input, and an object
that does not yet say what it is. Every name, number and binding a cut holds is the one the whole
document holds at the same path, and the whole text gives what `JSON.parse` gives
(`packages/screen/src/partial.test.ts`).

### The model's prose

A model may write sentences before and after the fenced block that holds its document. `prose`
is that text, found by the same reading that finds the document, so the two never overlap:

- **With a fenced block**: the text before its opening line, and the text after its closing line
  once that line has begun. While the fence is open, only the text before it. A closing line is
  any line that begins with three backticks, as the reader reads a fence in another language.
- **With a document written with no fence**: the text before its first brace, and the text after
  its last once it has closed.
- **With no document**: all of the text, but a last line that may still become the document's
  fence.

A fenced block in another language is prose, as the reader skips it. Reading the prose costs time
in proportion to the text, as reading the document does, so a host reads both at every chunk
(`packages/screen/src/partial.test.ts`, `packages/screen/src/hostile.test.ts`). `StreamingText`
draws it as text; `Markdown` draws the links and pictures its text writes.

### When an element is drawn

While the document streams, an element is drawn once every prop it requires is written and the
text has moved past its plain props. The text may still be inside its children, or inside an
element one of its props holds. Once drawn, the element stays drawn, and a prop written later
arrives when it is whole. So a member is not drawn before the props it requires are written,
nor with a half-written value, and a page is drawn while its content is still arriving
(`packages/screen/src/streaming.test.ts`, which feeds every cut of every screen in
`design/screens/` through one screen).

Cut inside the Amount field of the document above, the text ends in the Input's props:

```text
… "children": [{ "component": "Input", "props": { "name": "amount", "type": "num
```

The screen draws the Card, the Stack and the order's number. The Amount field waits for its Input,
the one control it reads, and the Input waits because `num` is not yet a type. Once the text reaches
`"type": "number" } }`, the field is drawn with the Input in it. The Button is drawn when its
closing brace arrives, with its label, its variant and its action whole. A heading's or a
paragraph's text appears as it is written, because a child string is drawn while it is written. A
prop's value appears only once it is whole.

The output contract tells the model to write `spec`, `name`, `purpose`, `inputs` and `root` in
that order, an element's plain props before its props that hold elements, and `props` before
`children`. An element is drawn once its plain props are whole, so in this order each element is
drawn as early as it can be. A document in another order is still read and drawn, later.

### A host that parses the stream itself

`ScreenView` and `<poly-screen>` read `text` with `parsePartial` themselves. A host that parses
the text itself, to log it, passes what `parsePartial` returned: `document`,
`cut`, `open` and `streaming` (`!complete`, or the host's own end of the answer). `ScreenView`
takes them as props, `drawScreen` in its options and in `update`, and `<poly-screen>` takes the
document as `spec` and nothing else, so it draws each element as it arrives with the props it has
so far.

Without `cut`, every element that has arrived is drawn, with the props it has so far. A member
that throws for a prop that has not arrived draws nothing until the document is whole.

## What a document cannot do

A document is data. The renderers read it, and run nothing it says:

- **Nothing is executed or inserted as markup.** A string is drawn as text in every member but
  `Markdown`, which draws the Markdown its text holds ([below](#what-is-not-checked)). The
  elements renderer makes each element with `document.createElement` and sets only the props,
  events and slots the element's definition names
  (`packages/elements-ui/src/screen/guards.test.ts`), and a law holds that its modules name no
  API that reads or writes markup and hold no tag in a string
  (`packages/elements-ui/screen.test.ts`). No member takes markup, a script's address or an embed
  (`packages/screen/src/parity.test.ts`).
- **A component is drawn only if the vocabulary has it, the host allows it and the framework draws
  it.** Any other is drawn as nothing and reported: `` no component called `Modal` ``.
- **A prop is passed only if the member has it.** Any other is reported and not passed:
  `` `Button` has no prop `className` ``.
- **A callback prop takes only a function.** A value a document writes where a member takes a
  function is a fault and is not passed:
  `` `onClick` takes a function: bind it to an input whose type is one ``. The functions a document
  can bind are the screen's own: an action, a question's stub, a control's handler.
- **A function in the host's `data` is never handed to a member as itself.** A binding whose value
  is a function (`"onClick": { "$": "session.logout" }`) is a fault, and nothing is passed, so a
  document cannot reach a function the host did not mean to give it. Functions inside an object
  or a list the host binds whole, such as a column's `cell`, are the host's: they are passed as
  the host gave them, and run when the member calls them (`packages/screen/src/walk.test.ts`).
- **A list or a case drawn from an input is not drawn.** `$each` and `$when`
  ([tooling.md](tooling.md#the-format-polymorph-screen1)) are for a screen emitted as code, whose
  store decides at run time; a model writes the screen for the data it was told of, and answers
  with another screen when that changes. Each is a fault, in `checkScreen` and in the walk, and
  nothing is drawn in its place (`packages/screen/src/check.test.ts`).
- **A structured object is passed only where data goes.** A `$object` among an element's children
  is a fault and is not drawn. So is a plain object a document writes where the format writes
  `$object`, in a prop, a field or a list, at any depth (`packages/screen/src/hostile.test.ts`).
- **An element inside a structured object is drawn only where the field's data type takes a
  node**, such as an empty state's `action`. A field that its data type does not declare, or
  declares as text, numbers or booleans, holds no element at any depth: every element below it,
  through lists and other structured objects, is left out with one fault at the field, and the
  field's other data is kept. So no control there holds a value in `values`
  (`packages/screen/src/walk.test.ts`, `packages/screen/src/check.test.ts`). In an object whose
  type the vocabulary does not name, such as a table's rows of the host's own type, the walk
  cannot tell, and an element is drawn (`holdsData`, `fieldOf` and `takesNode` in
  `packages/screen/src/receivers.ts`).

### An element a required prop is missing from

A fault takes out only the element it is in, and an element whose required text or data a
reader needs (a label, an `alt`, options) is missing or refused. A member drawn without such a
prop is drawn empty or unnamed, such as a Button with no label. So once the document is whole, the
element is drawn as nothing, with a fault that names the prop, when a prop it requires that takes
text or data:

- was never written: `` `Button` is missing its required prop `label` ``;
- was refused by another fault, such as a callback input bound where no callback receives it, a
  function in the host's data, a plain object, or an element that is not drawn:
  `` `Button` is not drawn, as its required prop `label` has no value ``, beside the refusal's own
  fault at the prop.

The named controls the element holds are not drawn either, so they hold no value in `values`.
While the document streams, such an element is left out, with no fault, until the prop arrives
(`packages/screen/src/walk.test.ts`).

A required prop that takes any node is a slot (a FormPage's `actions`, a Dashboard's `primary`),
and an empty slot does not take out its element. A page is drawn around
a slot whose element is a fault, with the slot empty and the slot's fault told, and around a slot
the document never wrote, with `` `FormPage` is missing its required prop `actions` ``. So a
misspelt member in a slot, or one the host's `members` leave out, does not blank the page. While
the document streams, the page waits while the text is inside a slot's element that cannot be
drawn yet. Once that element is whole, the page is drawn around it: the element in the slot when
it can be drawn, and the slot empty, with its fault, when it cannot
(`packages/screen/src/walk.test.ts`).

A member that reads one element it requires, as its child (a FormField's control, which it gives
an id) or in a prop that takes exactly one element (a SettingsRow's `control`), is not drawn
without it, and the element that holds it is drawn. While the document streams, the member waits
for that element; once the document is whole, one with no element there it can draw (none, one
that is not drawn, or more than one child) is a fault and is drawn as nothing. An optional prop
that takes one element (a Dialog's `trigger`, a page's `titleEdit`) is left out when its element
is a fault or it holds no element, and the member draws without it. A prop takes exactly one
element where its type in the vocabulary is a `ReactElement` rather than any `ReactNode`, as
`registry.json` prints it (`packages/screen/src/walk.test.ts`,
`packages/screen/src/streaming.test.ts`).

"Drawn" in this section is the walk's: a member that throws as it renders is caught at its own
node and reported, and the rest of the screen is drawn ([Faults](#faults)).

Three cases still draw the element (`packages/screen/src/walk.test.ts`):

- a required prop bound to data the host has not given yet ([Data inputs](#data-inputs));
- a refused address: the element still reads its words and does nothing with the address, so a
  `Link` whose `href` is refused is not a link and cannot be focused, and an `Image` keeps its
  `alt`;
- a required callback the document leaves unbound, which a stub answers
  ([Callback inputs](#callback-inputs)).

### What the host decides

A host decides which members a document may use, with one list. `runtimeCard`, `checkScreen` and
`createScreen` take it as `members`, `<poly-screen>` as its `members` attribute or property, and
`ScreenView` as `allow`. A compound part comes with its member: `Table` allows `Table.Row`. A
document that names a member outside the list draws nothing in its place and is reported
(`packages/screen/src/walk.test.ts`, `packages/screen/src/check.test.ts`). A `members` value
`<poly-screen>` cannot read, such as an attribute that is neither a JSON array nor names, allows
no member and is a fault at the path `members`.

When the host gives no list, every member and exception primitive the framework draws is allowed,
except:

- `ThirdParty`, the boundary around another library's component. Drawn from a document, it would
  hold whatever the host puts there for it, so a host allows it only by naming it
  (`packages/screen/src/parity.test.ts`);
- in React, `Toast`, which a React application raises with `toast()` rather than draws as an
  element (`packages/screen/src/card.test.ts`);
- a member the framework's map marks absent ([frameworks.md](frameworks.md#the-framework-map)).

A shorter list gives a shorter card, fewer choices for the model, and a check that refuses
everything else. The same list goes to all three, so the model is never shown a member the
renderer refuses.

A host decides too whether a screen may hold an address: `addresses`, `allowed` when absent or
`refused`. It goes where the list goes: to `runtimeCard`, `checkScreen`, `checkAnswer` and
`createScreen` as `addresses`, to `ScreenView` as its `addresses` prop and to `<poly-screen>` as its
`addresses` attribute or property. Each reads it when the screen is made, as it reads the list
([Addresses](#addresses)).

### Addresses

A string at a prop or an object key that takes an address (`avatar`, `href`, `nextHref`,
`previousHref`, `src`, `srcSet`) must be one of:

- relative: `/orders/1042`, `orders/1042`, `?page=2`, `../help`;
- a fragment: `#reason`;
- an address with the scheme `http:`, `https:`, `mailto:` or `tel:`, in any case.

A `srcSet` is a list of addresses, as HTML's `srcset` is, and each address in it is held to the
same rule.

Any other scheme (`javascript:`, `data:`, `vbscript:`, `file:`) is a fault, and the value is not
passed; the element is still drawn without it
([above](#an-element-a-required-prop-is-missing-from)). An address that holds a control character or
`DEL` anywhere is refused whole, because a browser removes tabs and line breaks from inside an
address (`java\tscript:` is `javascript:`). Spaces at either end are stripped before the scheme is
read, as a browser strips them. A colon after a `/`, `?` or `#` names no scheme, so `/a:b` is
relative. At an address key, anything but a string or a list of strings is a fault and is not
passed. The check reads the document's own values and a value a binding puts directly at an address
prop or key (`packages/screen/src/check.test.ts`, `packages/screen/src/walk.test.ts`,
`packages/screen/src/hostile.test.ts`). A law holds that every prop the vocabulary types as text and
names or documents as an address is one of the keys (`packages/screen/src/parity.test.ts`).

**A host that refuses addresses** (`addresses: 'refused'`) is given none, whatever the scheme:

- The card lists no prop, part's prop or data type field that takes an address, and its output
  contract tells the model to write none.
- Every value the document writes or binds at an address prop or key is a fault at its path,
  `` `href` takes an address, and this host takes none — leave `href` out ``, in `checkScreen` and
  in the walk, and the walk passes nothing there. The element is drawn without it, as for a refused
  address: a `Card` is drawn as a card that is no link.
- A member that cannot be drawn without an address is not allowed, though the host names it in
  `members`: one with a required prop that takes an address (`Link`, `Image`, `AudioPlayer`), one
  with a required prop whose data type requires one (a `SectionNav`'s `items`, each with its `href`;
  a `Citation`'s `source`), and `Markdown`, which draws the links and pictures its own text writes
  (`ADDRESSES_FROM_TEXT`). The card leaves each out, and the check and the walk report it in the
  words of a member the host does not allow, with the reason:
  `` `Link` requires an address at `href`, and this host takes no address ``.
- The host's own data inside a value the document binds whole, such as a list of breadcrumbs, is
  passed as the host gave it, addresses included: the host chose those addresses.

The rule is `addressNeed` in `@polymorph/registry/runtime-members`, which the card, the check and
the walk all read. `packages/screen/src/hostile.test.ts` writes an address at every key, in every
shape, literal and bound, while streaming and not, and holds that none reaches a member; a law
holds `ADDRESSES_FROM_TEXT` to every React member and every member description that reads the
Markdown parser (`packages/screen/src/parity.test.ts`).

### Limits

A document is read within four limits, each a constant of `@polymorph/screen`:

| Constant | Value | What is held to it |
| --- | --- | --- |
| `MAX_DEPTH` | 128 | the objects and lists a document nests inside one another, its own object included. `parsePartial` stops reading text that goes deeper, with an `error`, and keeps what came before. `checkScreen` reports a deeper document as one fault and does not validate it, and the walk reports a fault and draws nothing deeper |
| `MAX_TYPE_LENGTH` | 500 | the characters of an input's declared type. A longer type is a fault, and the input is data with no value |
| `MAX_KEY_LENGTH` | 100 | the characters of a key a document writes: a prop's name or a structured object's field. A longer key is a fault at the element or object that holds it, and what it holds is not read |
| `MAX_JSON_VALUES` | 100,000 | the values one reduction to JSON writes, of an action's `args` or a control's value. A cut is a fault |

`packages/screen/src/hostile.test.ts` holds the core to documents written to break it. It feeds
`parsePartial`, `checkScreen`, `createScreen` and `update` text nested thousands of levels deep,
long strings, thousands of children, an unclosed fence line, values of the wrong shape, host data
that is cyclic, deep or shares one object at many levels, and input types far over the limit, and
none of them throws. It also times each kind of input at two sizes, most at one size and at eight
times it, and fails when the larger costs twenty times the smaller or more. Among the kinds are
many elements below one long key, and many elements bound to one input with a long declared type.
Host data that shares one object at many levels is timed at a size the `MAX_JSON_VALUES` budget
holds, and at one it cuts.

### What is not checked

- **The host's data inside a bound value.** A prop bound to a list of the host's objects
  (`"items": { "$": "crumbs" }`) is passed as the host gave it, addresses included. The host's
  data is the host's to check, where it is made.
- **Where a link or a picture leads.** An `https:` link takes the person to the address the
  document names, and a picture or a recording at an `http:` or `https:` address loads from where
  the document points.
- **What `Markdown` draws from its text.** `Markdown` draws the links and the pictures its own text
  writes: `[label](address)`, an address in angle brackets, a bare `http:` or `https:` address,
  and `![alt](address)`, which the page loads. It takes only `http:`, `https:`, `mailto:` and
  addresses with no scheme, relative and `//host/…` included, and draws any other as text
  (`safeHref` in `packages/engine/src/markdown/parse.ts`). No other member draws Markdown.
- **Ids and names.** A document can set an `id` (Heading, PhoneInput) and a control's `name`. An
  `id` can match one of the host's own, and a control inside a host's `<form>` posts with it under
  the document's name. Draw a screen outside the host's own forms.
- **Who called an action.** A member can call a callback with no one acting
  ([What an action is not](#what-an-action-is-not)).

A host that refuses links and remote pictures passes `addresses: 'refused'`
([Addresses](#addresses)), which also leaves `Markdown` out.

### Faults

A fault takes out only the element it is in, and an element whose required text or data a reader
needs is missing or refused ([above](#an-element-a-required-prop-is-missing-from)). A page is drawn
around a slot whose element is a fault, with the slot empty, and around a slot the document never
wrote. A member that reads one element it requires (a FormField's control, a SettingsRow's
`control`) is not drawn without it, and the element that holds it is. A node
that cannot be drawn (a component the host does not allow, an element missing its required text
or data, a member that throws as it first renders) draws nothing in its place, and the rest of the
screen draws (`packages/screen/src/walk.test.ts`, `packages/react/src/screen/screen.test.tsx`,
`packages/elements-ui/src/bridge/kept.test.ts`). A fault in the root element itself leaves nothing
to draw. Each fault is `{ path, message, component? }`,
with the validator's paths (`$.root.children[2]`). It is told to the host once in a drawing, by
its path and message, when it first appears: to `onFault` in React, and as `poly-fault` on
`<poly-screen>`. A fault that goes and comes back within a drawing is not told again. A drawing
begins when the screen is made, when a stream begins, and when the host gives a whole document,
not streaming, that differs from the one drawn, whose faults are then told. A stream's chunks, its
end, the same document given again and new `data` belong to one drawing
(`packages/screen/src/walk.test.ts`). While the document streams, nothing that has not arrived is
a fault.

A host that wants to see the faults draws each in its node's place: `faults="inline"` on
`ScreenView`, which draws the fault's words or what `renderFault` returns, and on
`<poly-screen>`, which draws a `poly-alert` with the message. The screen page that Studio and the
MCP tool `render_screen` draw in draws them this way (`apps/docs/src/screen/draw.tsx`).

## Checking an answer and asking again

`checkAnswer(text, { framework, members, addresses })` (`@polymorph/screen/check`) checks a
model's whole answer as text. It reads the document with `parsePartial`, as the renderers do, and
returns `{ ok, faults, document, complete, prose }`:

- An answer that ends before its document does, after the first backtick of its fence or the first
  brace of a bare document, is one fault at `$`:
  `` the answer ends before its document does, inside `$.root.children[2].props`: it was cut off, as
  at an output limit. Answer with the whole document, with fewer elements if it was long ``. The
  model most often stopped at its output limit, and the words ask it for the whole document again.
- Text that stops being JSON is one fault at `$`, the same words `ScreenView` tells `onFault`:
  `the answer stops being JSON at character 120: a value`.
- Either way, `document` is what arrived, and no fault is reported of what it lacks: what is
  missing is the cut's, not the model's choice.
- An answer with no document is prose, which is lawful: `ok` is `true` and `document` is
  `undefined`. A host that needs a screen asks again.
- A whole document is checked with `checkScreen` and the same options.

Call it once the answer has ended. While the answer streams, a document that has not closed is
what has arrived so far, and is no fault: read it with `parsePartial`. `<poly-screen>`'s `check()`
gives `checkAnswer`'s faults for its `text` once `streaming` is off.

`checkScreen(document, { framework, members, addresses })` checks a document the host already holds
as an object, and returns `{ ok, faults }`. It reads only that object, so it cannot tell a document
cut short from a whole one: a cut keeps only what is whole, which is often a lawful smaller screen
(`packages/screen/src/check.test.ts` holds that `checkAnswer` refuses every cut that `checkScreen`
alone would pass). Its faults are the spec validator's, from a table generated from the registry,
then the run-time's: a member the host does not allow, an address a screen may not hold or, under
`addresses: 'refused'`, any address, a control's name `values` cannot hold (one two controls share,
or one every object has), an input type longer than `MAX_TYPE_LENGTH`, a key longer than
`MAX_KEY_LENGTH`, a callback input bound where no callback receives it, and an element in a
structured object's field that takes no node.
It needs no registry and no checkout, and runs in a page, a worker and a server alike. A law holds
that the table gives every screen in `design/screens/` and a set of faulty documents the same
faults the full registry gives (`packages/screen/src/parity.test.ts`).

`checkScreen` and the walk agree on what the document holds, and cannot agree on what they do not
both see. `checkScreen` reads only the document, so what the walk refuses by the host's data (an
address bound from it, a function in it) it does not report, and a control the walk drops for such
a refusal can leave a shared name that one reports and the other does not. Given no `members`, it
checks against the framework's default list, so a host passes it the list its renderer is given
(`packages/screen/src/check.ts`).

```ts
import { checkAnswer } from '@polymorph/screen/check'

import { askModel } from './model'
import { MEMBERS } from './screen-members'

/** Checks a whole answer, and asks the model once to correct it. */
export async function answered(answer: string, onText: (text: string) => void) {
  const { ok, faults } = checkAnswer(answer, { members: MEMBERS })
  if (ok) return
  const lines = faults.map((fault) => `${fault.path}: ${fault.message}`)
  // Stand-in: the next turn of the same conversation.
  await askModel(`Your screen has these faults. Answer with the corrected document.\n${lines.join('\n')}`, onText)
}
```

The faults are in the validator's words, with near matches where there are some
(`` no component called `Modal` — did you mean `Dialog`, `Drawer`, `Popover`? ``), so a model can
correct the document from them. The agent eval's `spec` mode measures that loop, with the check as
a tool ([verification.md](verification.md#the-agent-eval)).

The renderers do not need it. They draw while the document streams, before it can be checked,
and they apply the run-time rules as they draw: a member that is not allowed, an unknown prop, a
refused address, a value where a function goes, a callback input where none is received and an
element a required prop is missing from are left out and reported. A host still checks a whole answer, because a
lawful document is the screen the model meant. A fault means part of that screen is missing from
the drawing, and the model can supply it in one more turn. The validator also reads what the
renderers do not, such as a variant and tone cell that does not exist, an icon role outside
the set, and the usage rules: a second main Button in a dialog or a section, a danger Button
before another, and a trailing icon that neither points onward nor opens.

## Reference

### `@polymorph/screen`

The core every renderer shares, with no framework, no DOM and no runtime dependency. It runs in a
page, a worker and a server. Each subpath loads only what it needs.

| Import | What it exports | What it loads |
| --- | --- | --- |
| `@polymorph/screen/partial` | `parsePartial(text)`, `MAX_DEPTH` | nothing else |
| `@polymorph/screen/walk` | `createScreen(options)`, `materialize(drawn, materials)`, and the types `Screen`, `ScreenNode`, `ScreenAction`, `ScreenFault`, `ScreenOptions`, `ScreenUpdate`, `Drawn` | no vocabulary table, no card and no validator: a renderer hands it the table |
| `@polymorph/screen/vocabulary` | `VOCABULARY`: the members, their props, parts, lawful cells and data types, generated from the release's registry | the table |
| `@polymorph/screen/check` | `checkScreen(document, options)`, `checkAnswer(text, options)` | the table, the validator and `parsePartial` |
| `@polymorph/screen/card` | `runtimeCard(options)`, `outputContract(options)` | the table and the card |
| `@polymorph/screen` | all of the above, and the helpers the renderers share (`surfaceOf`, `defaultMembers`, `addressNeed`, `addressFault`, `toJson` and others) | all of the above |

`packages/screen/src/browser-surface.test.ts` holds what each entry reaches: `parsePartial`
reaches no other module, the walk reaches neither the table, the card nor the validator, and
`checkScreen` and `checkAnswer` reach the table and not the card.

`checkScreen`, `checkAnswer`, `runtimeCard` and `outputContract` take:

| Option | What it is |
| --- | --- |
| `framework` | `react`, `vue`, `svelte`, `solid`, `angular` or `elements`; `react` when absent. It decides the default members and which members are absent |
| `members` | the names the host allows; the framework's default when absent |
| `addresses` | `allowed` (the default) or `refused`: no address is passed, and no member that cannot be drawn without one ([Addresses](#addresses)) |
| `vocabulary` | another table of `VOCABULARY`'s shape, for a test; the generated one when absent |

`createScreen(options)` takes `document`, `vocabulary` (`VOCABULARY`), `framework`, `members`,
`addresses`, `data`, `fill`, `streaming`, `open`, `cut`, `onAction` and `onFault`. `fill` is `absent`, the
default, or `sample`, which fills an input with no data from its type, for a picture of the
screen. It returns a `Screen`: `root` (the node to draw, or `null`), `faults`, `values`, `changed`, `fills`
(how each input was filled), `streaming`, `update(change)`, `subscribe(listener)` and
`fail(fault)`, through which a renderer reports a node it could not draw.

### `@polymorph/react/screen`

The React renderer, a subpath of the React foundation. The foundation's root entry loads none of
it.

| Export | What it is |
| --- | --- |
| `ScreenView` | draws a document, or a model's answer as text while it streams, with any member map, against the complete vocabulary |
| `SelectiveScreenView` | the same view for a map `createScreenMembers` made, with the metadata of that map's members only. It throws for a map that carries no vocabulary |
| `createScreenMembers(definitions)` | the member map and allowlist made from the selective exports of `@polymorph/react-ui/screen` |
| `useScreen(source)` | the screen `ScreenView` draws, kept for the component's life: read its `values`, `changed`, `faults` and `fills`, or draw it with `ScreenDrawing` |
| `ScreenDrawing` | draws a `Screen` with the host's members |
| `componentFor(members, name)` | the component a name resolves to among the members: `members.Table.Row`, or `members['Table.Row']` |
| `parsePartial` | the core's |
| types | `ScreenSource`, `ScreenViewProps`, `DrawOptions`, `ScreenDrawingProps`, `FaultCause`, `ScreenMembers`, `MemberComponent`, `PartialDocument`, `Screen`, `ScreenAction`, `ScreenFault`, `ScreenNode`, `Drawn` |

`ScreenView` and `SelectiveScreenView` take:

| Prop | What it is |
| --- | --- |
| `members` | required: the components to draw with, by member name. `ScreenView` takes `import * as members from '@polymorph/react-ui'`, a vendored copy, a map with lazy components, or a map from `createScreenMembers`. `SelectiveScreenView` takes a map from `createScreenMembers`, or a custom map beside an explicit `vocabulary` |
| `text` | a model's answer so far; the document is read from it |
| `document` | the document as an object, whole or as far as it has arrived; read when `text` is absent |
| `cut`, `open` | `parsePartial`'s, beside `document`, for a host that parses the stream itself |
| `streaming` | whether more is to come. With `text`, whether the text's document has not closed, unless given |
| `data` | the host's data, by input name |
| `allow` | the members a document may use. Read when the screen is made: a different list makes a new screen |
| `addresses` | `allowed` (the default) or `refused`. Read when the screen is made: a different value makes a new screen |
| `fill` | `absent` (the default) or `sample` |
| `onAction(action)` | told each action; a promise it returns is what the member waits on |
| `onFault(fault)` | told each fault once, and text that stops being JSON as a fault at `$` |
| `faults` | `hidden` (the default) or `inline` |
| `renderFault(fault, cause)` | draws a fault in place when `faults` is `inline`. `cause` is `unknown`, `refused`, `missing`, `threw` or `value` |
| `renderBinding(path, value)` | draws a binding where something is drawn; the value when absent |
| `decorate(drawn, node)` | wraps the drawing of every node, for a host that marks each one |
| `fallback` | what the screen shows in its place while a member that is not lazy suspends in the browser; nothing when absent |

No handler runs while React renders, so a server render, a render React discards and the second
render of strict mode tell the host nothing. Each node draws inside its own error boundary, which
tries again when the node changes. A server renders no error boundary, so the screen is drawn
inside one Suspense boundary: a member that throws on the server leaves the screen's place for
the browser to draw, empty or holding `fallback` when the host gives one, and the page around it
is still served
(`packages/react/screen-server.test.ts`). In the browser, a member that is not lazy and suspends
(one that waits on data with `use`) shows `fallback` in place of the whole screen, and a Suspense
boundary of the host's above `ScreenView` does not see it. A lazy member waits in its own place.

### `@polymorph/elements-ui/screen`

The elements renderer, for an app with a bundler. Importing it defines `<poly-screen>` and every
element, each loading its member's code the first time one of its elements renders. A tag the app
has already defined keeps its element.

| Export | What it is |
| --- | --- |
| `drawScreen(container, options)` | draws into a plain element, appending the drawing's root element to it. Returns `values`, `changed`, `faults`, `update(change)`, `check()` and `dispose()` |
| `checkScreen(document, options)`, `checkAnswer(text, options)` | the core's, for the elements: `members`, `addresses` and `vocabulary` |
| `runtimeCard(options)`, `outputContract(options)` | the core's, for the elements: `members` and `addresses` |
| `parsePartial(text)` | the core's |
| `definePolyScreen()`, `PolyScreen`, `SCREEN_TAG` | the element, its class and its tag |
| `ACTION_EVENT`, `FAULT_EVENT` | `'poly-action'` and `'poly-fault'` |

`drawScreen` takes `document`, `data`, `streaming`, `open`, `cut`, `members`, `addresses`, `faults`
(`hidden` or `inline`), `onAction` and `onFault`. It takes no `text`: a host that draws a stream
with it passes what `parsePartial` returned. `update` takes the same fields but `members` and
`addresses`.

### `<poly-screen>`

An element written by hand, as `poly-icon` is. It is not a member, and no Solid member is behind
it. It draws its document in the light DOM and draws no box of its own: while it draws, it carries
the custom state `poly-host`, so the screen lays out as content of the element's parent.

It draws the first of these that holds a document:

1. the `spec` property, the document as an object;
2. the `text` property, a model's answer so far, read with `parsePartial`;
3. a `<script type="application/json">` child, for a page a server renders. The element draws
   again when the script's text changes and when a swap replaces its children, a swap that puts
   back the same script included (`packages/elements-ui/src/screen/guards.test.ts`).

| Attribute or property | What it is |
| --- | --- |
| `spec` (property) | the document |
| `text` (property) | a model's answer so far |
| `data` (property) | the host's data, by input name |
| `streaming` (attribute and property) | more of the document is to come. The page sets it while an answer arrives and clears it when the answer ends |
| `members` (attribute and property) | the members the host allows; the elements' default when absent. The attribute holds names separated by spaces, or a JSON array. A value that is not a list of names allows no member and is a fault at the path `members`. A change starts the drawing again |
| `addresses` (attribute and property) | `allowed` (the default) or `refused`; any other value is `allowed`. A change starts the drawing again |
| `faults` (attribute and property) | `hidden` (the default) or `inline`, which draws each fault as a `poly-alert` in its node's place |
| `values` (property, read only) | each named control's current value |
| `changed` (property, read only) | the names in `values` whose value the person chose, in document order |
| `check()` (method) | a promise of what `checkScreen` says of the document it draws, with its members and addresses, and for `text` once `streaming` is off, of what `checkAnswer` says of the answer. The first call fetches the validator |

A property set before the element is defined is read when it is.

| Event | `detail` | |
| --- | --- | --- |
| `poly-action` | `{ name, args, values, changed }` | a listener hands the member a promise with `event.waitUntil` |
| `poly-fault` | `{ path, message, component? }` | told once for each fault |

Both bubble and are composed. No member dispatches either (`packages/elements-ui/screen.test.ts`).

### `loadScreen()` on a page with no build

`polymorph.js` and `polymorph-all.js` export `loadScreen()`. It resolves to `drawScreen`,
`parsePartial`, `checkScreen`, `checkAnswer`, `runtimeCard` and `outputContract`, as
`@polymorph/elements-ui/screen` exports them, bound to the elements.

```html
<script type="module">
  import { loadScreen } from './polymorph/polymorph.js'

  const { runtimeCard } = await loadScreen()
  const card = runtimeCard({ members: ['Stack', 'Card', 'Text', 'Button'] })
</script>
```

With `polymorph.js`, a page that writes no `<poly-screen>` fetches none of the screen's code. The
first `<poly-screen>` to connect fetches the renderer, the small member catalogue and one metadata
fragment per name in its `members` allowlist; with no allowlist it deliberately fetches the full
vocabulary. `check()` fetches the validator, and `loadScreen()` fetches the validator and the card. The static-page check holds
each of these ([verification.md](verification.md#the-static-page-check)).

## What it costs

**The card.** Its length depends on the release, the framework, the members and the address
policy. `polymorph card --runtime` prints the card for them, the text `runtimeCard` returns for the
same options, and its length in characters on stderr:

```sh
npx -y @metamorph-labs/polymorph@<version> card --runtime
npx -y @metamorph-labs/polymorph@<version> card --runtime --framework elements
npx -y @metamorph-labs/polymorph@<version> card --runtime --members Stack,Card,Heading,Text,Button,FormField,Input
npx -y @metamorph-labs/polymorph@<version> card --runtime --members Stack,Card,Text --addresses refused > card.md
```

`<version>` is the release of the host's other polymorph packages, so the card matches the
renderer. Its standard output is the card alone, so the last line writes the file a server that
does not run JavaScript sends. From a
checkout of this repository, `pnpm polymorph card --runtime` prints the same. The MCP tool
`get_system_card` gives the card with `runtime: true`, `members` and `addresses`.

The repository's card law counts four characters to a token, and keeps the default card and a
card for a few dozen members under ceilings (`packages/screen/src/card.test.ts`). A shorter list
costs less on every request, and most on the first, which the cache has not seen.

**The page.** Besides what every elements page loads, a page with no build that draws one screen
fetches the renderer's chunk, the small catalogue, the metadata fragments in its allowlist and the chunks of the members the screen draws.
`pnpm size` measures that page, the `elements-screen` fixture, against its ceiling
([verification.md](verification.md#size-budgets)). In React, `@polymorph/react/screen` adds the
renderer, the walk and `parsePartial`. `ScreenView` adds the complete vocabulary table.
`SelectiveScreenView` with `createScreenMembers` adds the small catalogue and only the imported
members' metadata, and the `runtime-screen-selective` size fixture holds that boundary. The
card and the validator reach the bundle only where the application imports them.

**The model.** `pnpm eval --mode runtime` measures a model in this lane: one request with no
tools, the run-time card as the system prompt and a brief as the message. It records how often
the answer is lawful and meets its brief, the tokens it read and wrote, with cached and uncached
input apart, the time to the first text and the time to the end
([verification.md](verification.md#the-run-time-lane)). `--members` measures a card for a list of
members, and `--framework` a card for another framework.

## What it does not do

- **Native platforms draw screens at compile time only.** A screen for iOS or Android is emitted
  as SwiftUI or Compose ([native.md](native.md)). Nothing draws a screen spec at run time there.
- **Vue, Svelte, Solid and Angular have no renderer of their own.** A page in any of them uses
  `<poly-screen>`, which is a custom element: import `@polymorph/elements-ui/screen` once and
  write the element in the framework's template.
- **A screen computes nothing.** A screen drawn at run time has no condition, no loop and no
  expression: it draws no `$each` and no `$when`. What a screen computes (a total, a filtered
  list, whether to show a warning) is the host's: compute it and pass it as data, or ask the model
  for a new document.
- **No model, no transport.** The host calls the model, keeps the conversation and decides what an
  action means. Polymorph draws the answer and tells the host each action a member calls.
