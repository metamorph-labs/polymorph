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
