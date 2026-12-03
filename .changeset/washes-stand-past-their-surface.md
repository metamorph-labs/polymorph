---
'@polymorph/engine': patch
'@polymorph/theme': patch
'@polymorph/recipes': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
'@polymorph/tools': patch
---

Every dark theme looks different: its washes are now lighter than the surfaces they sit on. A
wash is the tinted fill of a soft badge, an avatar's initials, an alert, a banner, a soft button,
a selected row and a selected list item (`accent.subtle`, `{tone}.subtle`, their hover and
pressed steps, and `selection.bg` and `selection.surface` with their hover steps). In dark mode
they were drawn at the ladder's steps 3 to 5, so the resting wash had the lightness of a card and
was darker than a raised surface or a popover: a soft badge or an avatar on a card looked like a
hole in it.

A wash's lightness is now derived from the surfaces it is drawn on (`bg.app`, `bg.surface`,
`bg.raised` and `bg.overlay`). In dark mode the resting wash is 0.03 lighter in OKLCH than the
lightest of them, and the hover and pressed steps are 0.015 and 0.03 lighter again. In light mode
the wash is the same distance darker than the deepest of them. Its hue and chroma are the ramp's
at that lightness. A law holds every pairing to it: each wash stands at least 0.025 past each of
those surfaces, darker in light mode and lighter in dark.

| | Before | After |
| --- | --- | --- |
| Dark washes, rest / hover / pressed | L 0.205 / 0.245 / 0.285 | L 0.315 / 0.33 / 0.345 in a quiet system, 0.36 / 0.375 / 0.39 in a stark one (harbor, press, terminal) |
| Light washes in a tinted or stark system (flint, glassmorphic, pastel, pop, harbor, press, terminal) | L 0.97 / 0.955 / 0.94 | one ladder step deeper, so they stand clear of the tinted page |
| Light washes in any other system | unchanged | unchanged |
| `border.field` in dark mode | white at 42% | white at 43.5%, so a field still clears 3:1 on the lighter pressed wash |
| `border.focusSolid` in dark mode with petrol or verdigris | the palette's step that cleared 3:1 on the old washes | a lighter step, the first that clears 3:1 on the new ones |

Text on a wash keeps its colour and still clears the contrast floors.

**A new colour role, `neutral.subtle` (`--pm-neutral-subtle`), is the neutral wash**, derived by
the same rule and held by the same law. The members that draw a neutral mark on a surface read it
instead of `bg.subtle`: a neutral soft `Badge`, an `Avatar` with no tone and an avatar group's
surplus chip, `Kbd`, inline `Code` (and inline code in `Markdown` and `RichTextContent`), the chips
of `TagInput` and `MultiSelect`, `EmptyState`'s icon well and a neutral icon mark in `Timeline`, on
the web, in SwiftUI and in Compose. In light mode `neutral.subtle` is `bg.subtle`'s colour in every
pairing, so these members look the same. In dark mode they stand lighter than the card under them.
`bg.subtle` itself does not move: it stays the rail, the wells, a track and the hover fill of a row
or a ghost button. `PMColors` has a `neutralSubtle` field in Swift, Kotlin and Dart: code that
builds a `PMColors` by hand passes it. `PMTheme(tokenDocument:)` reads a document from a server
that has not upgraded, which has no `neutral.subtle`, with its `bg.subtle` as the neutral wash.

**A guest pairing derived from the engine moves with it** when it upgrades, with no change to its
file. **A palette that pins `border.focusSolid` may now be refused** by admission (`admitTheme`,
the Vite plugin, `polymorph theme validate`): a mid-grey ring that cleared 3:1 on the old dark
washes can miss it on the lighter ones. The report names the wash and the ratio. Pin a lighter
ring for dark mode and a deeper one for light, or remove the pin.

The native token sources (Swift, Kotlin, Dart) carry the new values. An app takes the release and
regenerates nothing.
