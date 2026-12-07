---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

`PricingTable` is new: a product's plans side by side, each with its name, an optional badge
and description, its price as a figure that steps down to fit, the features it includes and
lacks, and an action that is a `Button` or a `Link` drawn as one. Prices, feature lists and
actions line up across the plans. The featured plan has an accent edge and a solid action, and
the plans stack in their order on a narrow page. A lacking feature is read as "Not included",
which `excludedLabel` replaces.
