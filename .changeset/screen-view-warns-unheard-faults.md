---
'@polymorph/react': patch
---

`ScreenView` (and `useScreen`) given no `onFault` warns in a development build, once for each
fault as the screen tells it: a component it may not draw, a prop a member does not take, text
that stops being JSON. A host that gives `onFault` is told as before and sees no warning. A
production build says nothing.
