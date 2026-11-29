---
'@polymorph/engine': minor
'@polymorph/theme': minor
'@polymorph/elements-ui': minor
'@polymorph/native': minor
'@polymorph/tools': minor
---

Text and tonal colours have moved. The contrast law now holds every pairing to WCAG 2.x AA as
well as APCA, with no role allowed to fall between them, so the colours the platforms' own audits
measure (axe, Apple's accessibility audit, Android's Accessibility Test Framework) pass them.

- **Every text role clears 4.5:1** on every surface it is drawn on, in both modes, at both stops
  of a gradient and on a glass pane: primary, secondary and muted text (placeholders are muted
  text), links, each tone's text on its wash and on the page, and the label on every solid fill.
  `text.disabled` stays exempt, as WCAG exempts inactive components.
- **A control's edge clears 3:1** where it is the only thing that shows the control:
  `border.field` (a field, a checkbox, a radio, a switch's track), `border.strong` (the same edge
  under the pointer, a slider's thumb) and each tone's border (an invalid field's edge).

What moved most. Light mode moved most, because there WCAG's floor is the higher of the two.
Dark-mode text already cleared 4.5:1 and keeps its steps; in dark mode the shared fills, the
edges and the focus ring move.

| Role | Before | After |
| --- | --- | --- |
| solid fills (`accent.bg`, `{tone}.solid`) and their hover and pressed steps | L 0.62 / 0.588 / 0.556; a white label at 3.4:1 and up | L 0.55 / 0.51 / 0.47; a white label at 4.5:1 and up on every hue. The fills are the same in dark mode, so dark-mode buttons and solid badges are darker too |
| `text.secondary` | L 0.556; 3.8 to 4.7:1 on `bg.subtle` | L 0.47; 5.9 to 6.3:1 |
| `text.muted` | L 0.588 (0.62 in a soft system); 3.2 to 3.8:1 on `bg.subtle` | L 0.51; 5.0 to 5.3:1 |
| `accent.text`, `{tone}.text`, `selection.text` | L 0.556; from 3.9:1 on the pressed wash | L 0.47; from 5.6:1 |
| `border.field` | 1.0 to 1.3:1 on `bg.subtle` in light, 1.3 to 2.0:1 in dark | the neutral ladder's step 9 in light (about 4.9:1 on white), white at 42% in dark (4.1:1) |
| `border.strong` | a hairline step, 1.2 to 2.0:1 | step 11 in light, the dark ladder's step 9 in dark |
| `{tone}.border` | a pale hairline step at the tone's hue, 1.2 to 2.9:1 | step 9 of the tone's ramp, 4.8:1 and up |
| `border.focusSolid` | one colour in both modes in most hued systems; mid-grey in an achromatic one | the solid in light mode and a lighter step in dark mode in every hued system; the ink fill (near-black, near-white) in an achromatic one |

A soft contrast temperament no longer draws lighter secondary and muted text: no lighter step
clears 4.5:1, so every temperament shares the text steps and a soft system stays soft in its
hairlines and surfaces. Amber and yellow fills read as ochre at the new lightness.

The law states the new floors (`TEXT_MIN_RATIO`, `NON_TEXT_MIN_RATIO`, `BOUNDARY_ROLES`) and holds
three more groups of pairings members draw: each tone's text on every surface, body copy and links
on each tone's wash, and the control edges above. A report names the floor a pairing missed:
`accent.contrast on accent.bg reached 3.44:1, floor is 4.5:1.`

**A guest pairing derived from the engine moves with it**: a palette in another repository gets
the new colours when it upgrades, with no change to its file. **A palette that pins a colour is
held to the new floors too.** A pinned `accent.bg` whose label cleared Lc 60 and not 4.5:1 is now
refused by admission (`admitTheme`, the Vite plugin, `polymorph theme validate`): darken the pinned
fill until white reaches 4.5:1 on it, and pin its hover and pressed steps darker still.

The native token sources (Swift, Kotlin, Dart) carry the new values. An app takes the release and
regenerates nothing.
