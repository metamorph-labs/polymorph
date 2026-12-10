---
'@polymorph/rules': patch
---

Adds `polymorph/bespoke-motion-tokens`, in `stageTwoRules` and so in `allRules`, as a warning. Inside a
`<Bespoke>` zone, and inside a `<ThirdParty>` boundary that hosts its library, a duration in
`transition`, `transition-duration`, `animation` or `animation-duration` is a
`var(--pm-motion-duration-*)`, and an easing in `transition`, `transition-timing-function`,
`animation` or `animation-timing-function` is a `var(--pm-motion-easing-*)`. A literal one is
reported with the token to read: the duration class nearest by value, or the easing's role
(`enter`, `exit` or `standard`). The rule reads `style` in TSX, Vue templates, Svelte markup, Solid
and Angular templates. It has no fix and no rung, and a warning does not fail a lint run, so an app
that upgrades keeps building. A zone that animates with literal values sees the reports.
