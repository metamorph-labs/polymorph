---
'@polymorph/engine': patch
---

`@polymorph/engine/testing` gains three helpers for a consumer's tests in a browser:

- `overlayOpenedBy(action)` runs an action and returns the dialog, menu, listbox or tooltip it
  opened once its entrance has ended and it holds focus; `overlayClosedBy(action)` returns the
  element focus is given back to once every open overlay has gone. Each throws, with what it
  found, when the overlay has not settled after two seconds (`{ timeout }`).
- `resetToasts()` takes every toast off the page, whatever framework raised it, and calls no
  toast's `onDismiss`: `afterEach(resetToasts)`.
- `accessibilityFaults(target?, { skip? })` runs axe and returns one line per broken rule.
  `axe-core` is a new optional peer of the engine, imported only when the check runs; install it
  beside the tests to use the check. `color-contrast` and `aria-hidden-focus` are left out
  (`ACCESSIBILITY_SKIPPED`), each for the reason in `docs/consuming.md`.
