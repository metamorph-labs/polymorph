---
"@polymorph/engine": patch
"@polymorph/react": patch
"@polymorph/vue": patch
"@polymorph/svelte": patch
"@polymorph/solid": patch
"@polymorph/angular": patch
"@polymorph/elements": patch
"@polymorph/native": patch
---

Two icon roles: `signout`, which ends the person's session (lucide's `log-out`), and `location`, a
place such as an address or a store (lucide's `map-pin`). On iOS they draw
`rectangle.portrait.and.arrow.right` and `mappin.and.ellipse`; on Android, `logout` (mirrored in a
right-to-left layout) and `location_on`. `signin` is not the opposite of `signout`: it is the agent
runtime's saved sign-in. The site's page for Icon now draws every role with its name.
