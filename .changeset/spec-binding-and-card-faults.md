---
'@polymorph/spec': patch
'@polymorph/screen': patch
---

The spec check, and `checkScreen` and `checkAnswer` with it, refuse two more mistakes. A binding
whose input has a type the prop does not hold is a fault at the prop: a `number` bound to Text's
`tone`, data bound to an event, or a callback input bound to a prop that holds data. A Card inside a
Card, or inside a ListPage's body panel, is a fault at the inner Card, because cards do not nest;
group inside the Card with a Stack, or give the ListPage `"body": "bare"`. A fault about a name or a
value now offers the nearest lawful one, found by spelling and by what other systems call it
(`Modal` → `Dialog`, `padding` → `p`, `red` → `"danger"`, `trash` → `delete`), and a variant ×
tone fault names the tones each variant takes. An icon role in a structured object is reported at
its field (`$.root.props.emptyState.icon`), as the run-time check reports an address there.
