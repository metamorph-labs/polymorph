---
"@polymorph/engine": patch
"@polymorph/react-ui": patch
"@polymorph/vue-ui": patch
"@polymorph/svelte-ui": patch
"@polymorph/solid-ui": patch
"@polymorph/angular-ui": patch
"@polymorph/elements-ui": patch
---

A horizontal stacked or diverging BarChart takes each segment's 2px surface gap at its baseline
end, as a vertical one does. Before, the gap was taken at the data end, so the first two segments
of a stack touched and the outermost ended 2px short of the stack's total.
