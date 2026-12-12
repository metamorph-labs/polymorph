---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/tools': patch
---

A system file decides four more things, each with the look every system had as its default:

- `overrides.chip.on: "solid"` fills a ToggleGroup chip that is on, and a person's own reaction in
  Reactions, with the accent, as a solid Button is drawn. The check stays.
- `overrides.type.labelWeight` (400 to 700) sets how heavy the labels of Buttons, chips, segments,
  tabs and navigation items are.
- `overrides.type.overline: "none"` draws badges, table headers and group labels without capitals.
- `overrides.type.titleWeight` and `overrides.type.displayWeight` may be 800 or 900.

The SwiftUI and Compose members do not read `chip.on`, `labelWeight` or `overline`.

On a phone, a Dialog's and a Drawer's footer actions stack and each fills the width, and a
full-screen Dialog's footer sits at the bottom of the screen. PhoneInput gives the row's room to
the number in a narrow container, and its country part keeps its least width. A ChoiceCard's corner
follows `assign.radius.surface`, as a Card's does.

The system card, the theme and screen skills and the theme tools name settings an agent looks for
by its own words: a full-width Button, taller controls, heading and label weights, a bottom tab bar,
a bottom sheet, card padding and shadows. `theme propose` reads "pill" as pill controls
(`overrides.assign.radius.control`) and "bold headings" as a heavier `titleWeight`.
