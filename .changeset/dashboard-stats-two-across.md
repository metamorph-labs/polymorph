---
"@polymorph/recipes": minor
"@polymorph/react-ui": minor
"@polymorph/vue-ui": minor
"@polymorph/svelte-ui": minor
"@polymorph/solid-ui": minor
"@polymorph/angular-ui": minor
"@polymorph/elements-ui": minor
"@polymorph/native": minor
---

Dashboard's stat row is two across below `44rem`, on every renderer, where it followed Grid's
rule and fell to one stat per row below `28rem`. Three stats no longer fill a phone's first
screen before the first panel. A stat's figure steps down to fit its half-width card rather than
break, so the numbers stay whole. What changes for a consumer: a Dashboard on a phone, or in any
page narrower than `44rem`, draws its stats two to a row (two side by side, three as two and one,
four as two and two). Nothing else moves, and Grid itself is unchanged.
