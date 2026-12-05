---
'@polymorph/engine': minor
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/recipes': minor
'@polymorph/native': minor
---

AppShell takes `resizable`, default `false`. With it, the rail's end edge carries a handle at
frame widths with the rail layout. A drag on the handle sets the rail's width between
`--pm-shell-sidebar-width-min` (three quarters of the rail's width) and
`--pm-shell-sidebar-width-max` (twice the rail's width, at most half the window), and a press folds
the rail or opens it through the same state as the collapse button, so a controlled shell hears
`onCollapsedChange`. The handle is a focusable separator named by `messages.resizeSidebar`
(default "Resize sidebar") with the rail's width as its value: the arrows step it by two
hundredths of the frame, PageUp and PageDown by a tenth, Home and End go to the least and the most
width, and Enter folds or opens the rail. The width lasts as long as the shell is mounted, and the
shell takes no width prop and reports none. A shell without `resizable` is unchanged, and no
handle is drawn below the drawer breakpoint or with `navigation="top"`.

The engine exports `beginRailDrag`, `endRailDrag`, `markRailHandle`, `railDragWidth`,
`railPress`, `railSpan` and `railWidthForKey`. On iOS and Android `resizable` is a field of the
contract the SwiftUI and Compose shells do not draw: the platform's own sidebar keeps its width.
