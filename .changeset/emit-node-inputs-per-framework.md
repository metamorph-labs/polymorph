---
'@polymorph/spec': patch
'@polymorph/tools': patch
---

A screen emitted for Vue, Svelte, Solid or Angular types an input that is a node (`ReactNode` or
`ReactElement` from `react` in the spec) with the framework's own node type and imports it from
there: `VNode` from `vue`, `Snippet` from `svelte`, `JSX.Element` from `solid-js`, and
`NodeTemplate` from `@polymorph/angular-ui`. Each draws the node where the spec binds it: Vue as
`<component :is>`, Svelte with `{@render}`, Angular through `NgTemplateOutlet`. These screens
imported the type from `react`, which those apps do not install, and Vue and Svelte wrote the node
out as text.

An Angular screen whose member has a node-typed prop and text between its tags is emitted; the
emitter threw on it.

A SwiftUI screen writes a table's body as `PMTableBody`, the view the member package declares. It
wrote `PMTable.Body`, which does not exist, because SwiftUI's `View` reserves the name `Body`.
