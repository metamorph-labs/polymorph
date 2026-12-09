---
'@polymorph/native': patch
---

Compose members: a TagInput or MultiSelect inside a SettingsRow no longer crashes, because a
field whose chips flow answers an unbounded measure; EmptyState's two actions wrap and centre;
Table's list form names each value by its column, keeps figures at the line's end and skips an
empty cell; Stepper's number keeps its size inside its disc at a large font scale; FormField's
`labelEnd` moves under the label when the two do not fit on one line; Button's and
ProviderButton's label wraps from a font scale of 1.5, as Material's Button does
(`PMGeometry.largeFontScale`); a chart's top y label is drawn inside its frame; AppShell's rail
draws a wide brand whole on a line of its own; DataTable's phone sort bar is one line that
scrolls sideways; an ErrorSummary link moves focus into the FormField drawn with its `fieldId`.

**Card with `href` and no `label` now throws `IllegalArgumentException` when it is drawn**, as
the web's types refuse it. Pass `label`, the link's accessible name, with every `href`.
