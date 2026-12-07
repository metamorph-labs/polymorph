---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

`SignaturePad` is a new control: a field a person signs with a finger, a pen or a mouse. Its
value is the strokes, in units of the pad's height, so a signature stores as JSON and draws at
any width. Each stroke's width follows the pen's pressure or the speed of the line, and a tap
leaves a dot. Undo and Clear are Buttons. `signaturePng` and `signatureSvg` export the strokes
in black on a transparent ground. A canvas cannot be signed by keyboard, so a product that needs
another way offers a typed name as its own field.
