# The system and palette documents

A theme is two JSON documents. This file covers the fields a hand edit usually touches. The JSON
Schema is the whole contract. Write it beside the documents, and an editor checks each field of a
document whose `$schema` names it. `theme validate` and the Vite plugin ignore that key:

```sh
npx -y @metamorph-labs/polymorph@1.0.29 theme schema system --out src/theme/system.schema.json
npx -y @metamorph-labs/polymorph@1.0.29 theme schema palette --out src/theme/palette.schema.json
```

Check every edit with `theme validate` (the skill's step 5).

## The system

```json
{
  "$schema": "./system.schema.json",
  "name": "acme",
  "axes": {
    "geometry": "soft",
    "depth": "borders",
    "density": "standard",
    "contrastTemperament": "standard",
    "typePersonality": "grotesque",
    "colorStrategy": "quiet",
    "motionTemperament": "standard",
    "ornament": "minimal"
  },
  "fonts": {
    "body": { "family": "Geist Variable" },
    "display": { "family": "Fraunces Variable", "fallback": "serif" },
    "mono": { "family": "Geist Mono Variable" }
  },
  "defaultPalette": "acme-blue",
  "defaultMode": "system",
  "kind": "designed",
  "overrides": {
    "type": { "base": 14, "sm": 13, "xs": 12 },
    "radius": { "md": 10 }
  }
}
```

`name` is kebab-case and becomes `data-system`. `defaultPalette` is the palette worn with the
system unless another is chosen. `defaultMode` (`light`, `dark` or `system`) is the mode of a
reader who has not chosen one: a first visit on the web opens in it, and on iOS and Android it is
the theme's preferred mode. `light` and `dark` are that mode, and `system` follows the device.
A reader's own choice is stored and wins. `kind` is
`designed`. A system holds no colour: a colour seed
in it is refused.

| Axis | Values | Decides |
| --- | --- | --- |
| `geometry` | `sharp`, `crisp`, `soft`, `round` | corner radii |
| `depth` | `flat`, `borders`, `outlined`, `elevated`, `glass` | how surfaces separate: shadows, borders, translucent panes |
| `density` | `compact`, `standard`, `comfortable` | space, control heights and the type ratio |
| `contrastTemperament` | `soft`, `standard`, `stark` | how strong edges and supporting text are |
| `typePersonality` | `grotesque`, `humanist`, `mono`, `editorial`, `rounded` | weights, tracking, icon stroke and a font slot’s fallback (below) |
| `colorStrategy` | `quiet`, `tinted` | `tinted` washes surfaces with the neutral hue |
| `motionTemperament` | `none`, `subtle`, `standard`, `expressive` | durations and springs; `none` stops motion |
| `ornament` | `none`, `minimal`, `grain`, `grid` | halos and page texture |

`fonts` has four slots, `body`, `heading`, `display` and `mono`, each
`{ family, fallback?, style? }`. `heading` is optional and the other three are required.

| Slot | Draws |
| --- | --- |
| `body` | the body steps, `text.xs` to `text.md`: paragraphs, controls, labels, table cells |
| `heading` | the heading steps, `text.lg` to `text.3xl`: every `Heading` level, `PageHeader`'s and `Dialog`'s titles, `Stat`'s value. Left out, they draw in `body` |
| `display` | only the display steps, which `Hero`'s title uses |
| `mono` | code |

A serif for headings is therefore a serif `heading` slot, and it leaves paragraphs in `body`.
A serif `display` changes `Hero`'s title only, and a serif `body` changes every
paragraph, and every heading too while the system has no `heading` slot. Say which one the
request gets.

`typePersonality` picks no typeface. It sets the weights (`editorial` draws titles at 700), the
tracking, the icon stroke, and the fallback of a `body`, `heading` or `display` slot that
names none: serif under `editorial`, sans under the others. Give a serif slot
`"fallback": "serif"`, so the page shows a serif while the font loads. A system's
`overrides.type.titleWeight` is drawn in the `heading` slot's family, so that family must ship
the weight.

`family` is a Fontsource family name: `Inter Variable` is the package
`@fontsource-variable/inter`, and a name that does not end in Variable is `@fontsource/<name>`. `fallback`
is `sans`, `serif` or `mono`, and `style` `italic` applies to `display` only.
`theme validate` names each package. Install them: the Vite plugin imports them. A typeface
Fontsource does not publish has no lawful way to load, so report it to whoever owns the design
system rather than writing an `@font-face`.

`overrides` changes the value a derived step resolves to. Every field is optional, and each
scale's law is checked on the result.

| Field | Accepts | Changes |
| --- | --- | --- |
| `overrides.type.base` | 12 to 20 px | the paragraph size; every step not set derives from it |
| `overrides.type.ratio` | 1.125 to 1.4 | the step between text sizes |
| `overrides.type.sm` | 10 to 20 px | controls, table cells, menus and labels |
| `overrides.type.xs` | 10 to 20 px | captions and badges |
| `overrides.type.titleWeight` | 300 to 900 | how heavy (bold) headings are: the title steps, in hundreds |
| `overrides.type.displayWeight` | 300 to 900 | the display steps, in hundreds |
| `overrides.type.labelWeight` | 400 to 700 | how heavy the labels of buttons, chips, segments, tabs and nav items are, in hundreds; the body weight unless set |
| `overrides.type.overline` | `uppercase`, `none` | `none` draws badges, table headers and group labels as written instead of in capitals |
| `overrides.radius.md` | 0 to 64 px | one corner step; `sm` and `lg` likewise |
| `overrides.assign.radius.control` | `none`, `sm`, `md`, `lg`, `pill` | the corner step every control takes: buttons, fields, selects and toggles. `pill` draws them as pills; `surface` (cards, dialogs) and `detail` (badges, tags) are assigned likewise |
| `overrides.assign.inset.surface` | 0 to 10 | the padding of cards and dialogs, a space step; `pane` (popovers, toasts) and `list` (menus) likewise |
| `overrides.assign.shadow.resting` | `control`, `raised`, `overlay` | the shadow cards rest on; `seat` (controls) and `transient` (menus, dialogs) likewise |
| `overrides.shadow.throw` | 0.5 to 1.75 | how far every shadow reaches, never how dark it is |
| `overrides.exceptions` | array | one member on another step than its class: `[{ "component": "button", "family": "radius", "class": "control", "step": "pill", "because": "the brand's buttons are capsules" }]` draws pill buttons and leaves fields alone |
| `overrides.space.5` | 2 to 128 px | one spacing step at standard density; steps 1 to 10 likewise |
| `overrides.controlHeight.md` | 24 to 64 px | one control height at standard density; `sm` and `lg` likewise, in order, so 48px buttons and fields are `{ "md": 48, "lg": 56 }` |
| `overrides.focus.width` | 2 to 6 px | the focus ring |
| `overrides.focus.offset` | -6 to 4 px | minus the width keeps the ring inside the edge; 0 to 4 moves it outside |
| `overrides.focus.field` | `ring`, `border` | `border` keeps a focused field’s ring inside its edge when the offset moves it outside |
| `overrides.hover.unfilled` | `wash`, `none` | `none` takes the hover wash off outline and ghost Buttons |
| `overrides.chip.on` | `wash`, `solid` | `solid` fills a ToggleGroup chip that is on with the accent, in place of the wash |
| `overrides.nav.current` | `selection`, `neutral`, `solid` | `solid` fills the current item of AppShell, SectionNav, SiteHeader and TableOfContents with the accent; `neutral` with a grey one step from the rail, and hover then changes text only |
| `overrides.shell.rail` | `subtle`, `surface`, `inverse` | `surface` puts AppShell’s rail on the surface; `inverse` draws it dark on a light page and light on a dark one |
| `overrides.numeric.align` | `end`, `start` | which side numeric table columns sit on |

## The palette

"One brand colour in both modes", below, is a whole palette document.

| Field | Accepts | Holds |
| --- | --- | --- |
| `accentHue` | 0 to 360 | the accent hue in OKLCH degrees; the first chart colour follows it |
| `gradientHue` | 0 to 360 | optional: a second hue for the two gradient roles; absent, they are solid |
| `neutralHue` | 0 to 360 | optional: the hue of the greys; absent, they take the accent hue and `theme validate` warns |
| `neutralTint` | 0 to 0.03 | how much hue the greys carry |
| `chromaBudget` | `none`, `ink`, `low`, `medium`, `high` | how loud colour is; `none` makes the accent ink |
| `pins` | object | optional: a brand’s exact colours, per mode (below) |
| `moreContrast` | string | optional: the palette a reader who asks for more contrast gets (below) |

A shipped palette also carries `chartCaps`, a record its own laws measure. Leave it out of a
palette the app owns.

## Colour roles, the two modes and the chart colours

A palette holds seeds, and the exact colours a brand states as `pins` (below). The engine derives every colour role the palette does not pin (`background`, `accent`, `neutral`, `text`, `border`, `status`, `selection`, `gradient` and `chart`) twice, once for light mode and once for dark, and holds every text and
focus colour to its contrast floor in both. There is no separate dark palette: a brand's dark colours are the same palette's `pins.dark`.
`axes --properties` lists the `--pm-*` properties a theme emits, and no app sets one.

The eight chart series colours rotate with `accentHue`, and a `chromaBudget` of `none` or
`ink` keeps the reference hues. The sequential ramp takes the first series colour's hue, and the
diverging pair is the same in every palette. No field sets a chart colour.
`theme validate` prints the chart cap: how many series `ScatterChart` and
`RadarChart` can tell apart.

## Pins

A pin replaces one derived colour with an exact one, in one mode. Given a brand's existing
palette, pin its colours. Do not approximate them with a hue: the engine keeps a pin exactly and
derives only what the brand did not state. Pins live in the palette's `pins`, as
`{ "light": { … }, "dark": { … } }`, and take these roles: `accent.bg`, `accent.bgHover`, `accent.bgActive`, `accent.contrast`, `border.focus`, `border.focusSolid`, `accent.text`, `bg.app`, `bg.subtle`, `bg.surface`, `bg.raised`, `bg.overlay`, `bg.inverse`, `neutral.subtle`, `text.primary`, `text.secondary`, `text.muted`, `text.disabled`, `text.inverse`, `border.subtle`, `border.default`, `border.strong`, `border.field` and `accent.gradientTo`.

- A value is an opaque `#rrggbb`. `border.focus` and the four neutral borders
  (`border.subtle`, `border.default`, `border.strong`, `border.field`) may be
  `rgb(r g b / a)`.
- A mode the palette does not name keeps every derived colour.
- A role left derived follows a pin: a wash is placed past the pinned surfaces, derived text is
  kept legible on a pinned page, and a derived label is chosen against a pinned fill. The status
  colours, the washes and the selection are never pinned.
- A pinned surface does not move the other surfaces: one left unpinned is lawful and is drawn
  from `neutralHue` and `neutralTint`, so it sits beside the pin when those are read from
  it. When the brand states its cards and dialogs too, pin `bg.app`, `bg.surface`,
  `bg.raised` and `bg.overlay` together, and in dark mode each lighter than the one under
  it.
- A pinned pair under its floor is refused with the measured value and the pin named: body text
  reaches Lc 75 and 4.5:1 on every surface, `border.default` stands ΔL 0.04 from each.
- The contrast law holds a pin and never moves it. A pinned fill answers to the label on it:
  `accent.contrast` reaches Lc 60 on `accent.bg`, `accent.bgHover` and `accent.bgActive`, in
  each mode. A pinned focus colour answers to its floor on each surface. No law reads a pin's hue,
  or how far apart the three fills are.
- `accent.gradientTo` is the gradient's second stop. Pin it when a refusal names the `'to'`
  stop. A palette that derives no second stop (no `gradientHue`, or `chromaBudget` `none`)
  pins it in both modes or in neither.

### One brand colour in both modes

The brand's blue `#1F4FD8` on the main button, in light and dark mode. `theme validate` admits
this palette:

```json
{
  "$schema": "./palette.schema.json",
  "name": "acme-blue",
  "accentHue": 265,
  "neutralHue": 265,
  "neutralTint": 0.006,
  "chromaBudget": "high",
  "pins": {
    "light": {
      "accent.bg": "#1f4fd8",
      "accent.bgHover": "#1744cd",
      "accent.bgActive": "#0f39c2",
      "accent.contrast": "#ffffff"
    },
    "dark": {
      "accent.bg": "#1f4fd8",
      "accent.bgHover": "#1744cd",
      "accent.bgActive": "#0f39c2",
      "accent.contrast": "#ffffff"
    }
  }
}
```

- Pin the three fills together. Hover and pressed derive from `accentHue`, not from the pin, so
  they keep the lightness its ladder gives them: beside `#1F4FD8` they are lighter. The derived fills step OKLCH lightness down
  by about 0.03 (0.62, 0.588, 0.556): `#1744cd` and `#0f39c2` are `#1F4FD8` with its lightness
  0.032 and 0.064 lower.
- Pin `accent.contrast` when the brand states the label's colour. Unpinned, it is chosen against
  the pinned `accent.bg`.
- Pin the same values in `dark` when the brand has one fill for both modes, or the brand's dark
  fill when it has its own. A mode with no pins draws the fill `accentHue` derives, not the
  brand's.
- Set `accentHue` to the colour's OKLCH hue in whole degrees, which
  `npx -y @metamorph-labs/polymorph@1.0.29 theme hue "#1F4FD8"` prints: `#1F4FD8` is `oklch(0.491 0.216 264.5)`, and its
  `accentHue` is 265. `accentHue` colours what surrounds the button: the washes, links,
  selection, focus ring and chart colours.
- `neutralHue` is stated, here as the accent's hue: the greys lean blue on purpose. Unset, they
  would lean the same way and `theme validate` would warn that nobody chose it.
- Under `chromaBudget` `none`, which `neutral` has, the pins hold and the links,
  washes and focus ring stay grey. Raise it for them to take the hue.

### A brand's whole palette

A brand with a cream page, a deep-plum dark mode and a plum button. `theme validate` admits this
palette with any system:

```json
{
  "name": "damson",
  "accentHue": 338,
  "neutralHue": 88,
  "neutralTint": 0.012,
  "chromaBudget": "medium",
  "pins": {
    "light": {
      "bg.app": "#f7f1e3",
      "bg.surface": "#fffaf0",
      "bg.raised": "#fffaf0",
      "bg.overlay": "#fffdf7",
      "text.primary": "#2b1b2e",
      "text.secondary": "#5a4a5c",
      "border.default": "#e2d6bf",
      "accent.bg": "#6b2d5c",
      "accent.bgHover": "#5c264f",
      "accent.bgActive": "#4d1f42",
      "accent.contrast": "#fff8ec"
    },
    "dark": {
      "bg.app": "#1e0f1f",
      "bg.surface": "#2b1830",
      "bg.raised": "#33203a",
      "bg.overlay": "#3b2643",
      "text.primary": "#f6ecdf",
      "text.secondary": "#cdbfcd",
      "border.default": "rgb(246 236 223 / 0.14)",
      "accent.bg": "#e3b5d6",
      "accent.bgHover": "#ebc3df",
      "accent.bgActive": "#f2d1e9",
      "accent.contrast": "#2b1230"
    }
  }
}
```

- Pin each colour the brand states, in each mode it states it for. Dark mode is not derived from
  the light pins: a mode with no pins is drawn from the seeds.
- Set `accentHue` to the pinned fill's hue and `neutralHue` to the pinned page's, which
  `npx -y @metamorph-labs/polymorph@1.0.29 theme hue "#f7f1e3"` prints (88 for this cream), and `neutralTint` near the page's chroma, at most
  0.03. The
  derived greys, washes and links then sit beside the brand's colours. Left unset, `neutralHue`
  is the accent's hue: a plum accent gives lilac greys, and `theme validate` prints a
  `warning` that names the field.
- `npx -y @metamorph-labs/polymorph@1.0.29 theme propose "<words>" --pins pins.json` does both: it writes the pins into the
  palette as given and reads the two hues and the tint from them.
- In dark mode a pale fill takes a dark label, and its hover and pressed fills go lighter, not
  darker, so the label stays over Lc 60 on all three.

## The more-contrast partner

`moreContrast` names another palette document. Its colours replace this palette's for a reader
whose system asks for more contrast or forces colours. The system's other tokens stay. Give it to
`theme validate` and `theme emit` as the third path, or save it as `<name>.json` beside the
palette. In `vite.config`, list it among `palettes`. It reaches web pages only.

## A guest pairing

A system or palette the app wrote is a guest. It answers to the laws a shipped pairing answers to:
`schema`, `resolution`, `coherence`, `contrast`, `gradient`, and `glass` when
`depth` is `glass`, in both modes and on the partner too. `theme validate` lists as
`exempt` the catalogue's own laws, which keep the shipped systems and palettes apart, and adds a
`note` when a name is also a shipped one: rename it, because names are attributes on the page.

## Refusals and their answers

| The message says | Change |
| --- | --- |
| `system.axes.density: Invalid option: expected one of …` | Use one of the values it lists. |
| `system: Unrecognized key: "accentHue"` | Move the key to the other document, or remove it. |
| `the merged ladder puts xs at 9.5px, under the 10px floor — set type.xs` | Set the field the message names. |
| `text.2xl is 20.5px at weight 300 … set a heavier titleWeight, or raise type.base or type.ratio` | Take one of the two answers it gives. |
| `accent.contrast on accent.bgHover reached Lc 34.0, floor is 60. … which the palette pins in light mode` | Pin `accent.bgHover` and `accent.bgActive` near the pinned fill. |
| `text.primary on bg.app reached Lc 33.8, floor is 75 … The palette pins text.primary and bg.app in light mode` | Darken the pinned text or lighten the pinned page until the pair clears its floor. |
| `warning    palette "…" leaves neutralHue unset …` | Set `neutralHue` to the hue of the brand's greys, or to `accentHue` to keep the tint on purpose. |
| `accent.contrast on accent.gradient reached Lc 29.2 at its 'to' stop` | Pin `accent.gradientTo` near the fill, or drop `gradientHue`. |
| `moreContrast: … admission was not given that palette` | Pass the partner as the third path, or put it beside the palette. |
