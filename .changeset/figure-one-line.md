---
"@polymorph/engine": patch
"@polymorph/recipes": patch
"@polymorph/react-ui": patch
"@polymorph/vue-ui": patch
"@polymorph/svelte-ui": patch
"@polymorph/solid-ui": patch
"@polymorph/angular-ui": patch
"@polymorph/elements-ui": patch
"@polymorph/native": patch
---

A figure never breaks inside itself. A Stat's value, and the value in a DonutChart's centre, is
one line in every renderer: when it is wider than its box at its size, it is drawn a step of the
type scale smaller (Stat: `text.3xl`, `2xl`, `xl`, `lg`; DonutChart's centre: `text.2xl`, `xl`,
`lg`), and when even the last step is too wide, at that step scaled down to the box. Before, a
Stat in a narrow card inside AppShell broke "JP¥158,460" into "JP¥158,46" and "0", and SwiftUI
and Compose wrapped a long value onto a second line.

What changes for a consumer: a value that fits draws as before. A value that did not fit is now
smaller and on one line, and the stat keeps the height of one whose value fits. A delta's value
no longer wraps. DonutChart's centre is now text laid out over the ring, in the square inscribed
in its hole, with the label under the value, where the label could be drawn over a tall value
before. The engine's `DonutCenterDrawing` gains `width`, that square's side; `labelY` is kept and
no member reads it. No prop is added.
