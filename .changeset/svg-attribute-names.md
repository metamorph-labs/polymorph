---
'@polymorph/engine': patch
'@polymorph/svelte': patch
'@polymorph/angular': patch
---

The Svelte and Angular foundations' `normalizeProps` give an SVG attribute a machine names as
React does its DOM name from one table: `viewBox`, `preserveAspectRatio`, `pathLength` and the
other names SVG keeps in camelCase stay as they are, and a presentation attribute is hyphenated
(`strokeWidth` is `stroke-width`). Svelte's lower-cased all but two of them and Angular's kept
React's spelling of the presentation attributes, so neither drew them. The engine exports the
table as `SVG_ATTRIBUTES` and the lookup as `svgAttributeName(name)`.
