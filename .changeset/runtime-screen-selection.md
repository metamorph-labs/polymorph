---
"@polymorph/screen": patch
"@polymorph/engine": patch
"@polymorph/react": patch
"@polymorph/react-ui": patch
"@polymorph/elements-ui": patch
"@polymorph/cli": patch
"@polymorph/tools": patch
---

Run-time screens now load only the members and generated vocabulary fragments their host admits. React hosts select tree-shakeable definitions from `@polymorph/react-ui/screen` with `createScreenMembers`; that selection is the renderer's default allowlist. Existing namespace or custom component maps must migrate to that API or pass the full `vocabulary` explicitly. `<poly-screen members="…">` dynamically loads the same selective metadata. Streaming text updates are coalesced to one render per animation frame and the final update still flushes immediately. React member handles now enter the agent registry only while a bridge exists, and name tips share one delegated page controller instead of installing listeners per control.
