---
'@polymorph/engine': patch
---

`@polymorph/engine/testing` exports `focusAfter(action, { timeout })`. It runs an action, waits
for focus to settle, and returns the element that has focus, so a test states where focus went.
It throws when focus is on the document's body once the wait is over: the element that had focus
left the page and nothing took its place. `docs/consuming.md`, "Lost focus", has an example.

The docs site has a Testing page: for every member whose spec's behaviour contract states a role,
the role and name a test finds each part by, the keys and clicks that drive it, and where focus
goes when it opens and closes. It is read from the registry, so it changes when a spec changes.
