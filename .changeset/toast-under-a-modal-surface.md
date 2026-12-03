---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/svelte': patch
'@polymorph/angular': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A toast raised while a Dialog, a Drawer or another modal surface is open is read, reached and
pressed. The toast viewport is drawn in a layer of its own, which sits at the end of the topmost
open modal surface (an element marked `aria-modal="true"`, or a native `<dialog>` opened with
`showModal()`) while one is open, and at the end of the page while none is. The layer is in the
top layer, so the toasts show above the surface. Before, the surface hid the viewport from assistive
technology with the page behind it, and its focus trap kept F8 and Tab out of it; in Vue, Svelte,
Solid, Angular and the elements its live regions were hidden too. The page behind the surface stays
hidden. Inside a surface, Escape on a toast or one of its own controls dismisses the toast and
leaves the surface open. The viewport is now drawn after it mounts, so a server renders none. The
engine exports `openToastLayer` and `toastEscape`, which every viewport uses.
