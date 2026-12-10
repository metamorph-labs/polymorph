---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react': patch
'@polymorph/react-ui': patch
'@polymorph/vue': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid': patch
'@polymorph/solid-ui': patch
'@polymorph/angular': patch
'@polymorph/angular-ui': patch
'@polymorph/elements': patch
'@polymorph/elements-ui': patch
---

A new motion pattern, `swap`, for content that changes in place in a control-sized slot. The old
content leaves as a copy, `aria-hidden` and inert, fading out over the control exit duration as it
rises by the `sm` distance, while the new content rises into the same slot over the control
duration, starting halfway through. A glyph's slot is one grid cell, so it keeps the wider of the
two while both show and takes the new width at once. A Button's label takes the new width from the
first frame, with the old label drawn over it. No width is animated. Reduced motion keeps
the fade without the rise, and the `none` temperament shows the change at once.

- `swapContent(slot, value, ...cue)` in `@polymorph/engine` (and every foundation's root) runs it
  from the motion tokens, with no motion data, so a member that calls it does not bundle the motion
  engine. `resolveBinding` resolves the three new `swap` bindings as `SwapMotion`, a seventh
  shape, exported with the other motion types.
- `button.label`: a Button's label swaps when it changes in the same update as `loading` (Save,
  Saving, Saved). Any other change of the label shows at once. The label is now a slot holding
  its text, and the leading glyph is a slot too; both look the same at rest.
- `codeblock.glyph`: CodeBlock's copy control swaps its glyph between `copy` and `confirm`, both
  ways.
- `toolcall.status`: ToolCall's status glyph swaps when the status changes, the old glyph leaving
  in its own colour. A status glyph drawn with the call no longer fades in.
- The motion convention gains a `swap` class, the slot's one grid cell. The recipes lose the
  `code-block-swap` and `pm-tool-call-status` keyframes.

The native members are unchanged.
