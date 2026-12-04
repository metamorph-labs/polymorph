---
'@polymorph/engine': minor
---

A reader's stored theme choice can be kept under a name, so two applications served from one
origin no longer apply each other's system, palette, mode, density or motion. Pass
`storage: 'cairn'` to `polymorphTheme` and every key is stored as `cairn:pm-system`,
`cairn:pm-mode` and so on, in hydration, in the setters and in the pre-paint script the plugin
inlines. Without the plugin, pass the same option to `hydrateTheme(fallback, installed, { storage })`
or `hydrateMode(modes, { storage })` and to `prepaintScript({ …, storage })`; the setters store
under the name the page hydrated with. The name is a slug of lowercase letters, digits and
hyphens, and the plugin fails the build on any other. An application that passes no name keeps
the keys it has today, and a stored choice under them is unchanged.
