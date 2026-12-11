---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`PricingTable` marks the plan the customer is on. A plan with `current: true` shows a
`Current plan` Badge in place of its `badge`, and its action is a disabled Button with the same
words, whatever `action` holds, so the plan is never offered for purchase again. The words come
from the new `currentLabel` prop. A current plan that is also `featured` keeps its edge and draws
the current-plan Badge in place of the featured one, with no solid primary action. The plan's
item carries `data-current`. The agent bridge lists the current plan as a disabled choice, reads
its id as `current`, and refuses `choose` on it.
