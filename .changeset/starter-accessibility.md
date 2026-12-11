---
'@polymorph/tools': patch
---

The app `polymorph init --template app` writes, in every framework, tests each page with axe as
well as the layout measure: `accessibilityFaults()` from `@polymorph/engine/testing` must answer
with no fault, and `resetToasts` runs after each test. The app's dev dependencies gain
`axe-core`.
