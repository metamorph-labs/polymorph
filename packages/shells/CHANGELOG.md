# @polymorph/shells

## 1.0.31

### Patch Changes

- Updated dependencies [305f2d5]
  - @polymorph/engine@1.0.31
  - @polymorph/elements@1.0.31
  - @polymorph/registry@1.0.31

## 1.0.30

### Patch Changes

- Updated dependencies [7727e7c]
  - @polymorph/elements@1.0.30
  - @polymorph/engine@1.0.30
  - @polymorph/registry@1.0.30

## 1.0.29

### Patch Changes

- Updated dependencies [3ef6f30]
  - @polymorph/engine@1.0.29
  - @polymorph/elements@1.0.29
  - @polymorph/registry@1.0.29

## 1.0.28

### Patch Changes

- Updated dependencies [5a5b4cd]
- Updated dependencies [5a5b4cd]
- Updated dependencies [11eeb96]
  - @polymorph/engine@1.0.28
  - @polymorph/elements@1.0.28
  - @polymorph/registry@1.0.28

## 1.0.27

### Patch Changes

- Updated dependencies [950fc35]
- Updated dependencies [b9251ad]
- Updated dependencies [a319300]
  - @polymorph/engine@1.0.27
  - @polymorph/elements@1.0.27
  - @polymorph/registry@1.0.27

## 1.0.26

### Patch Changes

- Updated dependencies [9ef4704]
  - @polymorph/elements@1.0.26
  - @polymorph/engine@1.0.26
  - @polymorph/registry@1.0.26

## 1.0.25

### Patch Changes

- f902a71: A new member, `Board`, in the controls tier: named columns of cards a person moves within a
  column and between columns, such as the stages of a kanban board or a list and another list.
  A card moves by a drag of its handle, by the keys on its handle (Space or Enter lifts, the
  arrows move it in its column and to the columns beside it, Space or Enter drops, Escape puts it
  back) or by a press on its handle and then on the four Buttons the held card draws. Each way ends
  in one `onChange(value, move)` on the drop, with every column's card ids and the card's column
  and index before and after. A column can be closed to every card, and a card can be fixed.

  A card opens as a List item does: with an `href` its title is a link, and with an `onSelect`
  alone a button, whose target covers the card but its handle and its trailing part. A drag starts
  only on the handle, and a press on the title that moves does not open the card. The board's
  `onNavigate` takes the cards' links, as Breadcrumbs' does. A card's `trailing` part can be an
  `Inline` of a few members, such as its Badges and a Menu of its commands.

  The columns share the board's width equally, each at least 224 pixels wide at the standard
  density, so four fit beside each other in an AppShell at 1280 pixels; below that the board
  scrolls sideways. `orientation="vertical"` stacks the columns, and a board narrower than `36rem`
  stacks them whatever its orientation. An agent reads the columns and their cards, moves a card
  to another card's place or to a column's end, and opens a card.

  It renders in React, Vue, Svelte, Solid, Angular and as `<poly-board>`. Angular's `change`
  output carries the value alone, as every Angular output carries a callback's first argument.

  The engine exports `attachBoard`, `moveBoardCard`, `chooseBoardCard`, `boardPlacement` and
  `BOARD_REST`, with the
  types `BoardStep`, `BoardMove`, `BoardPhase` and `BoardValue`, which each foundation re-exports.
  SortableList's convention now shares its drag measures with Board's, and behaves as before.

  The native contracts declare `PMBoardProps`, in Swift with `PMBoardRendering` and in Kotlin.
  On iOS, `PMBoard` draws each column as a `List` in edit mode, where a card reorders by the
  system's reorder control and moves to another column by the system's drag, and its context menu
  and VoiceOver offer Move up, Move down and Move to each column. The drag needs no type declared in
  the app's `Info.plist`, no other app reads it, and a board takes only its own cards. `messages.moveTo`
  words the move to a named column on both phones; the web draws no such move.

  Compose draws Board on Android, as stacked sections of one list on a phone and as columns side by side from `PMGeometry.expandedWidth` (840dp), with a drag on a card's handle and a menu of moves that a tap on the handle or a long press on the card opens and TalkBack offers as the card's actions.

- Updated dependencies [bfca0ca]
- Updated dependencies [f902a71]
- Updated dependencies [62186f8]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [a14f47f]
- Updated dependencies [c5145ef]
- Updated dependencies [a8950ae]
- Updated dependencies [66f18ac]
- Updated dependencies [7b2edff]
- Updated dependencies [77ef67c]
- Updated dependencies [c5145ef]
- Updated dependencies [2694e60]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [76d7e00]
- Updated dependencies [0d7f4a2]
- Updated dependencies [ef51ccb]
- Updated dependencies [2a81c1a]
- Updated dependencies [ea9e1de]
- Updated dependencies [3c83bb4]
- Updated dependencies [2e1f556]
- Updated dependencies [c5145ef]
- Updated dependencies [dcbb3ae]
- Updated dependencies [c5145ef]
- Updated dependencies [4e00601]
  - @polymorph/engine@1.0.25
  - @polymorph/elements@1.0.25
  - @polymorph/registry@1.0.25

## 1.0.24

### Patch Changes

- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
- Updated dependencies [947fdf5]
  - @polymorph/engine@1.0.24
  - @polymorph/registry@1.0.24
  - @polymorph/elements@1.0.24

## 1.0.23

### Patch Changes

- Updated dependencies [cc20dc6]
- Updated dependencies [4d44413]
- Updated dependencies [d37bbe7]
  - @polymorph/engine@1.0.23
  - @polymorph/elements@1.0.23
  - @polymorph/registry@1.0.23

## 1.0.22

### Patch Changes

- c3eeb2b: Five fixes to how members follow a form reset and a disabled fieldset.

  - **TimeInput (React).** A form's reset puts the first time back while a disabled fieldset holds
    the field. Before, it did nothing there.
  - **Select (React).** A reset is reported once after the viewport crossed the sheet breakpoint.
    Before, it was reported twice, the first time with a value that was not the first one.
  - **TreeSelect.** The popup closes when the member becomes disabled while it is open, by its prop
    or by a disabled fieldset, in Vue, Svelte, Solid, Angular and the elements, as it already did in
    React.
  - **DatePicker, DateRangePicker and TimeInput (React).** A reset empties segments a person half
    filled when the value is already the first one. Before, the half-filled segments stayed.
  - **A password field.** A reset keeps the password a field was drawn with. Before, the browser's
    reset emptied it in Solid, Svelte, Vue and the elements. The password is written back to the
    field's value, never to an attribute.

  React `PasswordInput` no longer puts the password in the input's `value` attribute. It wrote
  `value` and `defaultValue` through React, which mirrors them into the attribute, so the password
  was in the page's markup as it was drawn and as it was typed. The member now writes the field's
  `value` property itself and puts the first password back on a form reset.

  A reset a script starts while a person is typing in a React TimeInput, DatePicker or
  DateRangePicker keeps focus on the segment they were in, where redrawing the segments had moved it
  out of the field.

  A revealed password is no longer written to the field's `value` attribute by a form reset on
  Firefox, in every framework.

- 803d304: A member that holds a value now does what a native control does inside a `<form>`, in every web
  framework and as an element.

  - **A reset.** `form.reset()`, or a pressed reset button, puts back the value the member was
    drawn with and reports it as one change. Before, most members kept the changed value. A reset a
    listener cancels resets nothing, except, in React, the members Radix or React Aria reset.
  - **A disabled fieldset.** A member inside `<fieldset disabled>` is disabled: its look, its tab
    stop, its parts that are not native controls and what it tells an agent. It follows the
    fieldset when the attribute changes, and stays enabled in the fieldset's first `<legend>`.
  - **Required.** `required` leaves a native submit to the page, and a law now holds that: no
    member writes the native `required` attribute.

  `Slider`, `DateRangePicker`, `SegmentedControl`, `ToggleGroup`, `ChoiceCard` and `SignaturePad`
  take a `name` and post their value. A ToggleGroup and a ChoiceCard that takes several post one
  input per chosen value under the name, a range Slider its low end then its high end, and a
  DateRangePicker its start then its end. A SignaturePad posts its strokes as JSON text. The prop reaches the Swift and Kotlin contracts,
  where no rendering draws it. In Kotlin the generated composables take `name` before `messages`
  and `id`, so a call that passes those by position needs their names.

  In React the `Slider` no longer moves focus to its thumb when its form resets.

  `RadioGroup` and a single `ChoiceCard` no longer report `null` or an empty string when a reset
  puts back nothing chosen: their handler takes a chosen value, and they report nothing then. A
  `Select` in React reports `null`, not an empty string, when a reset leaves nothing chosen. The
  generated `NumberInput` no longer writes the native `required` attribute.

  The engine exports `followForm`, `followFieldset` and `inDisabledFieldset`, and `@polymorph/react`
  exports `useFormControl`, `useFormReset` and `useFormResetting`, for a vendored or bespoke control
  that should follow its form the same way. The engine's `followFormReset` now hears the reset as it
  bubbles, in the field's document or shadow root, and does nothing for a cancelled reset.
  `docs/consuming.md` states what each member posts and what a reset and a fieldset do.

- Updated dependencies [539a6e9]
- Updated dependencies [c3eeb2b]
- Updated dependencies [0166d29]
- Updated dependencies [803d304]
  - @polymorph/engine@1.0.22
  - @polymorph/registry@1.0.22
  - @polymorph/elements@1.0.22

## 1.0.21

### Patch Changes

- Updated dependencies [45dcd2d]
- Updated dependencies [95cfc9a]
- Updated dependencies [45dcd2d]
- Updated dependencies [c1c0b14]
- Updated dependencies [5979afe]
- Updated dependencies [f32f180]
- Updated dependencies [1083124]
- Updated dependencies [d0eeeba]
  - @polymorph/engine@1.0.21
  - @polymorph/elements@1.0.21
  - @polymorph/registry@1.0.21

## 1.0.20

### Patch Changes

- Updated dependencies [534dcbf]
- Updated dependencies [2b3d4f4]
- Updated dependencies [0f14224]
- Updated dependencies [3fb034f]
- Updated dependencies [a9904b4]
- Updated dependencies [80cecda]
- Updated dependencies [25390f0]
- Updated dependencies [d6d223e]
- Updated dependencies [7cfba95]
- Updated dependencies [be42291]
- Updated dependencies [d8fbdb5]
- Updated dependencies [2a63c41]
- Updated dependencies [a1135e7]
- Updated dependencies [914864d]
- Updated dependencies [18b7907]
- Updated dependencies [e3b1237]
- Updated dependencies [b5ef618]
- Updated dependencies [019a84e]
- Updated dependencies [a13c382]
- Updated dependencies [2a5139a]
- Updated dependencies [73c129a]
- Updated dependencies [accb494]
- Updated dependencies [b2a0e3c]
- Updated dependencies [ffb1d31]
- Updated dependencies [d6d223e]
- Updated dependencies [287f7de]
- Updated dependencies [41ba7b5]
- Updated dependencies [97dd176]
- Updated dependencies [1647dae]
- Updated dependencies [35c0818]
- Updated dependencies [c98d15e]
- Updated dependencies [fba7856]
- Updated dependencies [fb2cea4]
- Updated dependencies [5e97eb7]
- Updated dependencies [31e6f21]
- Updated dependencies [22f3c91]
- Updated dependencies [3abe699]
- Updated dependencies [9fb9eb1]
- Updated dependencies [d5b648e]
- Updated dependencies [a3450fc]
- Updated dependencies [a5790f7]
- Updated dependencies [c87f593]
- Updated dependencies [414f1f0]
- Updated dependencies [c8ed0d9]
- Updated dependencies [851879a]
- Updated dependencies [ba05429]
- Updated dependencies [6203ad6]
- Updated dependencies [da3ba20]
- Updated dependencies [56a5dce]
- Updated dependencies [2f4b2bb]
- Updated dependencies [eeedc3d]
- Updated dependencies [d0def88]
- Updated dependencies [c339eed]
- Updated dependencies [fd0f0b6]
- Updated dependencies [d784a78]
  - @polymorph/engine@1.0.20
  - @polymorph/registry@1.0.20
  - @polymorph/elements@1.0.20

## 1.0.19

### Patch Changes

- Updated dependencies [27d84a9]
- Updated dependencies [de9bd89]
- Updated dependencies [2ddbed9]
- Updated dependencies [dc9a804]
- Updated dependencies [d67d9c6]
- Updated dependencies [9a7d54b]
- Updated dependencies [6ed8546]
- Updated dependencies [a61a8a5]
- Updated dependencies [57dc0a9]
- Updated dependencies [9ae43eb]
  - @polymorph/engine@1.0.19
  - @polymorph/registry@1.0.19
  - @polymorph/elements@1.0.19

## 1.0.18

### Patch Changes

- Updated dependencies [b40ece2]
- Updated dependencies [786c025]
- Updated dependencies [5b73195]
- Updated dependencies [ee95409]
- Updated dependencies [4571e3b]
- Updated dependencies [53294c6]
- Updated dependencies [203668b]
- Updated dependencies [41606c8]
- Updated dependencies [2186c5c]
- Updated dependencies [49eed56]
- Updated dependencies [ddbd1d4]
  - @polymorph/engine@1.0.18
  - @polymorph/elements@1.0.18
  - @polymorph/registry@1.0.18

## 1.0.17

### Patch Changes

- Updated dependencies [a0081dc]
- Updated dependencies [b33e18c]
- Updated dependencies [a749193]
- Updated dependencies [f525c25]
- Updated dependencies [0619f1f]
- Updated dependencies [5dc8255]
  - @polymorph/elements@1.0.17
  - @polymorph/engine@1.0.17
  - @polymorph/registry@1.0.17

## 1.0.16

### Patch Changes

- Updated dependencies [2f0ddd2]
- Updated dependencies [eadf74f]
- Updated dependencies [860e60b]
  - @polymorph/engine@1.0.16
  - @polymorph/registry@1.0.16
  - @polymorph/elements@1.0.16

## 1.0.15

### Patch Changes

- 57db696: **An `Alert` with nothing to say draws nothing.** An Alert given no title and no content drew an
  empty tinted panel with its tone's glyph. It now renders nothing: no root, no panel and no glyph,
  in every web framework, as an element, in SwiftUI and in Compose. A screen can therefore draw an
  Alert always and bind its `title` to a message that is empty while there is none, as an
  `ErrorSummary` with no errors already renders nothing.

  - A title counts when it is not absent and not empty. An empty title with content draws the
    content alone, where before it drew an empty title line above it.
  - Content counts in React when `children` is a value React draws: not `undefined`, `null`, a
    boolean or `''`. In Vue, Svelte, Solid, Angular and the elements it counts when the default
    slot has content. In SwiftUI and Compose it counts when `children` is not `nil` or `null`.
  - `action`, `secondaryAction` and `onDismiss` are not content: an Alert with only those renders
    nothing too.
  - `children` is optional: `AlertProps.children` in every web framework, and `PMAlertProps.children`
    in the Swift and Kotlin contracts, which now default to `nil` and `null`. A title with no
    content draws the title alone, with no gap under it.
  - An Alert that draws nothing is not listed for an agent. Once its title or content arrives it is
    drawn with its role on its root from that first render, so it is announced as an Alert mounted
    in response to an event is, and it is listed.

  An Alert with content, and a title that is absent or not empty, draws as before.
  - @polymorph/elements@1.0.15
  - @polymorph/engine@1.0.15
  - @polymorph/registry@1.0.15

## 1.0.14

### Patch Changes

- 9b60a94: **`ScatterChart` reports nothing where it draws no point.** A row whose x, y or bubble value is
  `null` draws no point for that series. The arrow keys still reach that position, and the live
  region still says it, but Enter, Space and a click there no longer call `onSelect`. Before, they
  called it with `{ index, key, datum }` for a point the plot did not draw. An agent does not list
  such a position among the chart's `items`, and its `choose` refuses one. The engine's
  `scatterChartSelection` returns `null` there, as `heatmapSelection` does at an absent cell.

  **`BarChart` reports nothing at a walked bar that is not drawn.** With the reading walked to one
  series (Up and Down) at a band where that series' value is `null`, Enter, Space or a click called
  `onSelect` for a bar the plot does not draw. `barChartSelection` returns `null` there. A whole-band
  reading reports the band as before.

  **An agent action names the list it chooses among.** The agent fence's grammar has an optional
  clause, `action <name> <id|ids> among <state> …`, which names the `choices` state whose choices
  the argument names. A handle's action may carry it (`{ argument: 'id', among: 'series', run }`),
  and so may a description's `agent` block, which every renderer hands to `agentMember` as written.
  With `among`, the bridge checks the value, and whether a choice is marked destructive, against
  that state's choices only, and refuses an id of another list with `invalid-value`. The snapshot
  lists it beside the argument (`{ name: 'toggle', argument: 'id', among: 'series' }`). Without it
  nothing changes, and no existing fence, handle or description changes meaning.

  - `pnpm registry` fails on `among` on an action that takes no id, on `among` naming a state that
    is not one of the fence's `choices` states, and on an `id` or `ids` action with no `among` in a
    fence that declares more than one `choices` state.
  - The staleness law holds the React member's and the description's `among` to the fence's.
  - The agent conformance law draws an action's probe from the state it chooses among, checks that
    the snapshot lists the same `among`, and checks that an id of another `choices` state is
    refused and changes nothing.

  **An agent hides and shows a chart's series with its legend.** `AreaChart`, `BarChart`,
  `LineChart`, `RadarChart` and `ScatterChart` draw a legend whose keys hide and show a series. An
  agent now reads them as two states and runs one action, in every web framework:

  - `series` lists the legend's keys in the legend's order, each `{ id, label }`: the id is the
    series' `key`, and the label is what its key says. `hidden` lists the ids of the series now
    hidden. A chart with one series draws no legend, so both are empty there.
  - `toggle` takes the id of one of `series` (`among series`) and presses its key with the key's own
    click, as a person does, so the chart refits its domains as it does for a person.
  - `choose` takes the id of one of `items` (`among items`), so a series' id is refused there, and
    a mark's id is refused by `toggle`.
  - Such a chart is listed for an agent while a person has something to operate in it: `onSelect`,
    or a legend. A chart with a legend and no `onSelect` is listed now, with `items` empty and
    `choose` refused, where before it registered nothing. `DonutChart` and `Treemap` draw a legend
    that only labels, so nothing changes for them.

  The engine exports `chartSeries`, `chartHiddenSeries` and `toggleChartSeries`, which read a
  chart's legend keys from its element and press one, for every renderer, and the types
  `ChartSeriesChoice` and `ChartLegendSeries`; each web framework's foundation re-exports them.

  **An agent brushes a range on a `LineChart` or an `AreaChart`.** A chart with `onBrushEnd` on an
  x it brushes (`time` or `linear` for `LineChart`, `time` for `AreaChart`) has a brush, and an agent
  now reads and uses it through the machine a person's keys drive:

  - `range-start` and `range-end` are the range a person sees drawn, in rows, the unit `position`
    uses: the row the range was begun on and the row it ends on, or `null` while there is none.
  - `brush` takes the row the range ends on, presses Shift and the arrow toward it once per row,
    as a person does, and commits with Enter, so `onBrushEnd` receives what a person's committed
    range reports. The range starts where a person's would: at the start of a range a person has
    begun, else at the reading position, which `read` sets, else at an end of the chart.
  - A chart without a brush lists both states as `null`, and `brush` throws, saying why. A number
    that is not a row, and a range of one row, are refused too.
  - A chart with a brush is listed for an agent with no `onSelect` and no legend.

  The engine exports `chartRange` and `brushChartRange`, and the types `ChartRange` and
  `ChartRangeSource`; each web framework's foundation re-exports them. `LineChart` and `AreaChart`
  have a states fixture entry `brushable`.

- Updated dependencies [9b60a94]
  - @polymorph/engine@1.0.14
  - @polymorph/registry@1.0.14
  - @polymorph/elements@1.0.14

## 1.0.13

### Patch Changes

- d84171d: An agent on a running page can read and operate the mounted members through an API, instead of
  clicking or reading screenshots. A member's spec declares what an agent may read and do in an
  `## Agent` section, and nothing else grants access. The bridge is opt-in: a page that does not
  import `@polymorph/engine/agent` does not ship it. `docs/agents.md` describes the bridge for an
  application and the section for a member's author.

  **The bridge.**

  `@polymorph/engine/agent` is a new entry point. `createAgentBridge({ confirm, policy, settleMs })`
  returns a bridge with `snapshot()`, `query({ name, text, member })`, `act(steps)`,
  `subscribe(listener)`, `acting` and `dispose()`.

  - An action the spec does not declare is refused, and the error lists the actions that are
    allowed.
  - A secret value is reported as `{ secret: true }`, and so is any value that holds the text of a
    password field.
  - An action of a destructive instance runs only after `confirm` resolves true. Without a
    `confirm`, it is refused.
  - A policy can hide a member or deny an action. It cannot add either.
  - A member is listed only while its element is in the document, so a closed Dialog, Drawer,
    Popover or ConfirmDialog is not listed, and a step on it answers `unknown-member`. A member in
    content marked `hidden` is not listed either, so a closed panel a renderer keeps in the
    document gives an agent what a removed one does. A step that removes its member's element
    still reports what changed.
  - Each member carries `description`, the text of the elements its control names with
    `aria-describedby`, such as a field's hint and error, when there is any. `query`'s `text`
    matches it. A member that holds a secret, or a password field, gives none.
  - A step that succeeds dispatches `polymorph:agentchange`, bubbling, on the element its member
    names after the step, else on the one it named before if that is still in the document, else
    on the document, with `detail: { id, member, action, changed, source: 'agent' }`, and
    `bridge.acting` is true while its action runs, so a handler can tell an agent's change from a
    person's.
  - `agentTools(bridge)` returns the bridge as three tools, `polymorph_snapshot`,
    `polymorph_query` and `polymorph_act`, for an application's own agent.
    `registerWebMCP(bridge)` registers them with the browser's WebMCP API on
    `document.modelContext` or `navigator.modelContext` and returns the function that unregisters
    them. Where the API is absent it does nothing.

  **Registration.**

  `agentMember(handle)`, `agentFill(element, text)` and `agentPress(element)` are new exports of
  `@polymorph/engine` and of every foundation, with the types `AgentHandle`, `AgentAction`,
  `AgentArgumentType` and `AgentArgumentValues`. A member registers a handle while it is mounted.
  `useAgentMember(handle)` in `@polymorph/react` registers a React member on mount, removes it on
  unmount and calls the latest render's closures; `useAgentMember(handle, { unless })` registers
  nothing while `unless` is true. The engine and every foundation also export
  what several renderers share: `menuChoices`, `chooseMenuEntry`, `menubarChoices` and
  `chooseMenubarEntry`; `railDestinations`, `currentRailDestination` and `goToRailDestination`,
  which read an AppShell's destinations from its navigation in the document and press one, with
  the types `RailClasses` and `RailDestination`; `listItems`, `currentListItem` and
  `chooseListItem`, which read a List's items from its list in the document and press one, with
  the type `ListItemChoice`; `jsonTreeBranches`, `jsonTreeExpanded` and `setJsonTreeBranch`, which
  read a JsonTree's branches from its toggles by their JSON Pointer and press one, with the type
  `JsonTreeBranch`; `chartMarks`, `chartPosition`, `readChartPosition` and `chooseChartMark`,
  which read a window of at most `CHART_MARK_CAP` of a chart's marks through its reading, read and
  move the reading's position, and pick a mark as Enter does, with the types `ChartMarkChoice`,
  `ChartMarkReading` and `ChartMarkSource`; a
  Table's sortable headers and its sort
  (`tableSortColumns`, `tableSort`, `pressTableSort`); the notices of the toast store and an answer to
  one (`toastNotices`, `toastDetails`, `dismissToastNotice`, `actOnToastNotice`); and the readers of
  the text an agent sets on a date or duration field (`agentDate`, `agentDateTime`, `agentTime`,
  `agentMonth`, `agentDateRange`, `agentDuration`).

  A handle may give `withholds`, the element or elements whose registered members are not an
  agent's. The bridge lists, matches and runs none of them, the policy cannot list them, and the
  member is listed in their place. A member that holds a secret withholds its own element.

  A custom element of `@polymorph/elements-ui` renders its Solid member, so the member inside it
  registers too, and a page that builds the elements with a bundler creates a bridge as any
  application does. A page with no build loads the bridge with `loadAgentBridge`, which
  `polymorph.js` and `polymorph-all.js` export: it resolves to `@polymorph/engine/agent`, built with
  the elements so it reads the registry they write to, and `polymorph.js` fetches it as a chunk of
  its own on the first call.

  **Registering before the bridge loads.**

  `@polymorph/engine/webmcp` is a new entry point, an addition that changes no existing one, and
  holds none of the bridge. `registerWebMCPOnCall(load, options)` registers the three tools with the
  browser's WebMCP API at once, and on the first call of any of them calls `load`, a dynamic import
  of `@polymorph/engine/agent`, once, and creates the bridge with `options`. A load that fails
  resolves the call to `{ error: { code: 'failed', message } }`, and the next call loads again.
  `applyAgentSetting(value)` and `AGENT_ATTRIBUTE` (`data-agent`) do what a page's agent setting
  says: nothing without one, `on-call` as `registerWebMCPOnCall`, and `eager`, which loads the
  bridge at once; another value warns, and without a WebMCP API neither registers nor loads
  anything. `agentTools` and the new registration read one list of the tools' names, titles,
  descriptions, schemas and hints.

  One registration of the tools stands on a page at a time. While one does, a second
  `registerWebMCP`, a `registerWebMCPOnCall` or a page's setting registers nothing and warns in the
  console, where before the browser refused the second registration's names without a word.

  A page with no build states `<html data-agent="on-call">` or `data-agent="eager"` and writes no
  script: `polymorph.js` and `polymorph-all.js` read it as they load. `polymorph init --framework
elements` names the setting in the app's `AGENTS.md`, and its example page states none.

  **The members.**

  These members register, in every web vocabulary. Their props, markup and defaults are
  unchanged. The system card lists each one's actions and states.

  - Controls: Button, AvatarButton, ProviderButton, RecordButton, SplitButton, Link, Input,
    Textarea, SearchInput, NumberInput, PhoneInput, PasswordInput, OTPInput, TagInput, InlineEdit,
    ColorInput, Select, Combobox, MultiSelect, TreeSelect, Checkbox, CheckboxGroup, RadioGroup,
    ChoiceCard, SegmentedControl, ModeSwitch, Switch, Slider, Rating, Calendar, DatePicker,
    DateRangePicker, MonthInput, TimeInput, DurationInput, FileUpload and ImageEditor. A Button
    reads `pressed` as `aria-pressed` says it, and as `null` on a Button that is not a toggle, and
    `expanded` as `aria-expanded` says it, and as `null` on a Button that discloses nothing.
  - Overlays: Dialog, ConfirmDialog, Drawer, Popover, Lightbox, Tour, Menu, ContextMenu, Menubar,
    Command, Tabs and Toast. Toast registers on its viewport, which reads the notices on screen
    and dismisses one or runs its action through the toast store.
  - Structure: Accordion, Collapsible, Alert, Banner, Pagination, CursorPagination, Table,
    DataTable, Tree, Stepper, Carousel, FilterBar, SectionNav, TableOfContents, Breadcrumbs, List
    and AudioPlayer. A Table reads its own sortable headers, and its `sort` presses a header's
    control once, so its caller decides the order; the Table a DataTable draws registers nothing. A
    List reads the items that navigate or are picked from its list, with the current one, and its
    `choose` presses an item's link or button, so `onSelect`, `onNavigate` or the browser takes it
    as a person's press; an item that is only read is not a choice.
    A Card with `href` registers its stretched link, which an agent presses as a person clicks
    it, and ErrorSummary lists its errors and follows one to its field with `choose`, reading its
    links with List's `listItems`. A JsonTree reads its open branches and the branches a reader can
    see, each by the JSON Pointer of its value, and its `expand` and `collapse` press a branch's
    toggle.
  - Layout: SplitPane reads its divider's position in percent, as `aria-valuenow` reports it, and
    its `set` moves the divider within the bounds its floors give and commits, as a key press does.
  - Charts: AreaChart, BarChart, DonutChart, FunnelChart, Heatmap, Histogram, LineChart,
    RadarChart, ScatterChart and Treemap, while they have `onSelect`. `items` lists the marks the
    keys reach, labelled with what the live region says there, at most `CHART_MARK_CAP` of them:
    the whole positions around the reading position. `position`, which the figure shows as
    `data-position`, and `count` say where the reading is and how many positions the chart has,
    `read` moves the reading as Left and Right do, and `choose` moves it to a listed mark and
    activates it as Enter does, so `onSelect` receives a person's payload. A chart without
    `onSelect` registers nothing, and Sparkline, which takes none, never does.
  - Conversation: PromptInput, ChatThread, ToolCall, ReasoningDisclosure, AttachmentChip,
    ArtifactPane and ApprovalCard. AppShell registers too: an agent collapses and expands its rail,
    opens and closes its drawer below the breakpoint, reads the application's destinations from
    its navigation, with the current one, and goes to one by pressing its NavItem, so `onNavigate`
    or the browser takes it as a person's press.

  What an agent is not given:

  - A password and a one-time code are secret, and no action writes them. PasswordInput's reveal
    toggle is not an agent's.
  - No action confirms for a person. ConfirmDialog declares `cancel` only and withholds its
    confirm Button, its phrase field and the Dialog it draws. ApprovalCard declares no action and
    withholds its Buttons.
  - A Button with `tone="danger"`, and a `danger`-toned entry of a Menu, ContextMenu, Menubar or
    SplitButton, asks a person to confirm.
  - RecordButton lets an agent stop a recording and never start one. FileUpload lets an agent
    remove or retry a file and never add one. AudioPlayer and ImageEditor are read only.
  - CopyButton, Tooltip, HoverCard and FormField give an agent nothing, and each spec says why.
    Plan and ChatMessage are not registered, so they stay server components.
    Citation and SourceList are not registered either: each of their links opens a new tab,
    which an agent's press cannot open, and their words are on the page.
  - The Popover ColorInput draws for its picker registers nothing, and ColorInput withholds its
    panel, so an agent sees one ColorInput.

  A React member that passed `value` or `defaultValue` straight to its substrate now holds the
  value itself and keeps the substrate controlled, controlled when the prop is given, so an
  agent's action and a person's reach the same handler in both forms: Checkbox, Switch,
  RadioGroup, SegmentedControl, ChoiceCard, Select, Slider, Tabs, ReasoningDisclosure and
  ToolCall. A native `form.reset()` now resets a Checkbox row's state attribute too.

  **The tooling.**

  - `@polymorph/registry`: each member carries an `agent` field, the statements of its spec's
    `agent` fence, or `null` for a member agents cannot see. `@polymorph/registry/agent` exports
    the grammar, in which a `number` state reads `null` while the member holds none, as an `id`
    state does, and an action may say `presses <part>`, the part whose element it presses with the
    element's own click. The coverage law fails on a control or an overlay whose spec has no decided
    `## Agent` section, and the staleness law on a fence the code does not match.
  - `@polymorph/shells`: a description takes an `agent` block (`on` or `element`, `state`,
    `actions`, `secret`, `destructive`, `withholds`), which each renderer writes as a mount effect
    that registers the instance. A compound part may give the block instead, which registers under
    its member's name (Toast's viewport). A member that lends its identity reads the element the member it
    lends to hands back, as `borrowed`; the Solid foundation exports `BORROWED` and
    `BorrowedHolder`, and the Angular foundation `BORROWED`, `BorrowedHolder`, `handBack`,
    `borrowedHolder`, `lenderHolder` and `KEEPS_HOLDER`.
  - `@polymorph/conformance`: the runner executes every statement of an agent fence against every
    renderer, with a bridge installed; `agentConformanceLaw` holds a shell's fences, and
    `conformanceLaw` calls it. `WINDOW_SIZES` lists the fixture entries the runner mounts at a
    window size other than the default, through the harness's new `viewport`, so an action that
    exists only below a breakpoint is checked there.
  - `@polymorph/engine/testing` exports `agentRegistrations()`, every registered member's id, name
    and elements, withheld ones included.
  - `pnpm new:member` writes the `## Agent` section with a placeholder the coverage law refuses.

- Updated dependencies [d84171d]
- Updated dependencies [508275a]
- Updated dependencies [56e7665]
- Updated dependencies [73837b5]
- Updated dependencies [709d7b3]
- Updated dependencies [56e7665]
  - @polymorph/engine@1.0.13
  - @polymorph/elements@1.0.13
  - @polymorph/registry@1.0.13

## 1.0.12

### Patch Changes

- aec76ec: `DataTable` takes `rowDetail`, which lets a row show more under itself. Passing it adds an
  expansion column after the selection column. Each row gets a disclosure button, and an open
  row draws what `rowDetail` returns for it in a full-width row below. Any number of rows can be
  open. The table holds the open rows itself, starting with the rows `defaultExpanded` names, or
  the app holds them with `expanded`, a set of row ids. `onExpandedChange` is called with the next
  set in both cases.

  `rowDetail` is called with one object, `{ row, close }`. `row` is the caller's own row. `close`
  closes that row's detail and returns focus to the row's disclosure when focus was inside the
  detail, so a detail's Save or Done calls it. In Vue `rowDetail` is a scoped slot
  (`#rowDetail="{ row, close }"`), in Svelte a snippet that takes the object, in Solid a function
  prop, and in Angular an input that takes an `ng-template`
  (`<ng-template #detail let-row="row" let-close="close">`).

  `isRowExpandable` says whether a row has a detail. A row it refuses has an empty cell in the
  expansion column and never draws a detail.

  `getRowName` returns a row's own name, "Invoice 12". `messages` gains an optional
  `detailsLabel`, which names each row's disclosure from it, "Details for Invoice 12", and names
  the expansion column's header. A localized app that passes `rowDetail` passes it as well.
  `getRowLabel` keeps its meaning, the whole name of the row's checkbox, and the disclosure does
  not read it.

  In a narrow container the table pans, and the detail stays as wide as the part of the table
  a reader sees.

  The grid's arrow keys reach a detail. ArrowDown from a cell of an open row moves to the
  row's detail cell, and ArrowDown again to the next row, in the column the reader was in.
  ArrowUp is the reverse. ArrowLeft, ArrowRight, Home and End do nothing in a detail cell. What
  a detail holds stays in the page's tab order, so Tab from the detail cell goes into it. The
  expansion column's header draws nothing and is never the grid's first tab stop. In a table
  without selection the first stop is the first data column's header.

  The detail adds content and hides no column. Choosing which columns to show stays with the
  app, which filters the `columns` it passes.

  A table without `rowDetail` is unchanged.

  The SwiftUI and Compose members draw the detail too, in the list and in the table. Each row's
  disclosure is an icon-only Button after the row's Checkbox, with the platform's expanded or
  collapsed state, named by `detailsLabel` from `getRowName`. An open row's detail is a row of its
  own under it. `expanded`, `defaultExpanded`, `onExpandedChange` and `isRowExpandable` behave as
  on the web. The expansion column has no header on either platform. `close` closes the row. In
  Compose it moves keyboard focus that is inside the detail to the disclosure, and in SwiftUI it
  leaves focus to the system.

  On both platforms `getRowName` also names the row itself, so VoiceOver and TalkBack announce
  "Invoice 12" for a row that opens and the row's Checkbox stays "Select Invoice 12". A table
  without `getRowName` names its rows as before: by `getRowLabel` when the app passes it, else by
  each column's header and value.

  `@polymorph/angular` gains `bindSlot`, which binds a scoped slot's template to the slot's
  props and gives the template each prop as a variable of that name. A generated Angular member
  calls it for a slot outlet that has `props`.

- Updated dependencies [6d714a7]
- Updated dependencies [28aeda0]
- Updated dependencies [f918ed3]
- Updated dependencies [b209e98]
- Updated dependencies [51e8566]
- Updated dependencies [e708348]
- Updated dependencies [f69f55e]
- Updated dependencies [766b5fd]
- Updated dependencies [982e684]
- Updated dependencies [2ffb66b]
- Updated dependencies [d9713d4]
- Updated dependencies [49ab024]
- Updated dependencies [b9e5208]
- Updated dependencies [3dc5f0f]
- Updated dependencies [9f8c97f]
- Updated dependencies [9f8c97f]
- Updated dependencies [96daa65]
- Updated dependencies [3b0b47f]
- Updated dependencies [0936316]
- Updated dependencies [b88e331]
- Updated dependencies [00bce31]
- Updated dependencies [59658db]
- Updated dependencies [4902f58]
  - @polymorph/engine@1.0.12
  - @polymorph/registry@1.0.12

## 1.0.10

### Patch Changes

- Updated dependencies [7019d6f]
- Updated dependencies [cb0d0a3]
  - @polymorph/engine@1.0.10
  - @polymorph/registry@1.0.10

## 1.0.9

### Patch Changes

- @polymorph/engine@1.0.9
- @polymorph/registry@1.0.9

## 1.0.8

### Patch Changes

- 820c836: Every package now carries the release's version, and the release tag is `v` and that version.
  Until this release each package kept its own number, so one release installed the engine at one
  version, the foundations at another and the tag named a third. From this release on, pin every
  `@polymorph/*` package you install at the same version, and check the native packages out at the
  tag of that version.

  This package's version jumps to the release's number. The jump carries no change of its own: the
  versions it skips were never published.

- Updated dependencies [820c836]
- Updated dependencies [e1c80b3]
  - @polymorph/engine@1.0.8
  - @polymorph/registry@1.0.8

## 1.0.4

### Patch Changes

- Updated dependencies [22f607b]
  - @polymorph/engine@1.0.6
  - @polymorph/registry@1.0.4

## 1.0.3

### Patch Changes

- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
  - @polymorph/registry@1.0.3
  - @polymorph/engine@1.0.5

## 1.0.2

### Patch Changes

- Updated dependencies [192c31c]
  - @polymorph/registry@1.0.2

## 1.0.1

### Patch Changes

- Updated dependencies [700e130]
- Updated dependencies [700e130]
  - @polymorph/engine@1.0.4
  - @polymorph/registry@1.0.1
