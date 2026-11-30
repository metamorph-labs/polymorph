---
'@polymorph/native': major
'@polymorph/registry': minor
'@polymorph/rules': minor
'@polymorph/spec': minor
---

The SwiftUI and Compose members take their props in a meaningful order. This changes the native
API: every Swift call that passes more than one prop to a member writes its labels in the new
order, and the compiler names each argument that must move ("argument 'gap' must precede
argument 'children'").

**Props in the spec's order.** A generated initialiser, constructor or composable takes a
member's props in the contract order: a page archetype's `loadStatus` and `onRetry`, then the
props the web's type requires, then the optional ones, each in the order the member's spec names
them, and `children` last. It was the props' names in alphabetical order.

```swift
// Before
PMButton(props: .init(label: "Save", onClick: save, size: .sm, appearance: .outlineNeutral))
PMStack(props: .init(children: AnyView(rows), gap: .s4))
// After
PMButton(props: .init(label: "Save", appearance: .outlineNeutral, size: .sm, onClick: save))
PMStack(props: .init(gap: .s4, children: AnyView(rows)))
```

Kotlin calls name their arguments and need no change; a call that passed props by position binds
them in the new order. The registry publishes each member's `specOrder`, the props its spec names
in the order it names them, and `@polymorph/rules/spec-api` exports `specPropOrder`, which reads
it from a spec's text.

**A controlled value is the app's own state.** No native type has two levels of optionality any
more, and no value is wrapped: Swift's `T??` and Kotlin's `PMSome` are gone. A member whose
`value` may be empty (Select, Combobox, Tree, TreeSelect, Calendar, DatePicker, DateRangePicker,
TimeInput, MonthInput, NumberInput, DurationInput, Rating) has two initialisers, or two
composables: without `value` the member holds its own from `defaultValue`, and with `value: T?`
the app holds it and `nil` or `null` is no value. `defaultValue`, and Diff's `before` and `after`,
are one optional `T?`. Slider, Accordion and ChoiceCard take their value as their mode's own type,
and the call no longer writes the mode: `range`, `type` and `mode` are set by the initialiser
the value's type picks.

```swift
// Before
PMSelect(props: .init(onChange: { store.currency = $0 }, options: currencies, value: .some(store.currency)))
PMSlider(props: .init(onChange: { if case .single(let v) = $0 { store.price = v } }, value: .single(store.price)))
PMChoiceCard(props: .init(label: "Add-ons", mode: .multiple, options: addOns, value: .multiple(store.addOns)))
// After
PMSelect(props: .init(options: currencies, value: store.currency, onChange: { store.currency = $0 }))
PMSlider(props: .init(value: store.price, onChange: { store.price = $0 }))
PMChoiceCard(props: .init(options: addOns, label: "Add-ons", value: store.addOns))
```

```kotlin
// Before
PMSelect(options = currencies, value = PMSome(state.currency), onChange = { store.setCurrency(it) })
PMSlider(value = PMSliderValue.Single(state.price), onChange = { (it as? PMSliderValue.Single)?.let { v -> store.setPrice(v.value) } })
// After
PMSelect(options = currencies, value = state.currency, onChange = { store.setCurrency(it) })
PMSlider(value = state.price, onChange = { store.setPrice(it) })
```

A ChoiceCard in `multiple` mode, or an Accordion of `type` `multiple`, that starts with nothing
chosen passes `defaultValue: []`; a range Slider passes its pair as `value` or `defaultValue`. A
member's own rendering reads a held value with `props.value.or(own)` (`PMHeld`). A screen spec
that typed an input `ChoiceValue` types it `string` or `string[]`, as its mode takes.

**SwiftUI reads like SwiftUI.** Every member and part with a view has initialisers generated from
its contract (`Generated/Members.swift`) that take its props as arguments: words first and
unlabelled, each content slot a view builder, and `children` the trailing one. Text, Alert,
Banner and Collapsible also take their words as a string. The `props:` initialiser stays, and the
screen emitter writes it. In Compose, a member's words now lead its composable, and the same four
members have a composable that takes their words as `text`. This is additive in use, though the
Compose parameter order changes with the rest.

```swift
// Before
PMStack(props: .init(children: AnyView(Group {
  PMHeading(props: .init(children: "Inbox", level: .level2))
  PMText(props: .init(children: AnyView(Text(verbatim: summary)), tone: .secondary))
}), gap: .s4))
// After
PMStack(gap: .s4) {
  PMHeading("Inbox", level: .level2)
  PMText(summary, tone: .secondary)
}
```

```kotlin
// Before
PMText(tone = PMTextTone.Secondary) { Text(summary) }
// After
PMText(summary, tone = PMTextTone.Secondary)
```
