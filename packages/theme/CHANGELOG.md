# @polymorph/theme

## 1.0.31

## 1.0.30

## 1.0.29

## 1.0.28

## 1.0.27

## 1.0.26

## 1.0.25

### Patch Changes

- a14f47f: A page can run under a strict Content Security Policy, and `docs/content-security-policy.md` says
  what each directive needs. `prepaintScriptHash(options)` returns the `'sha256-…'` source of the
  script `prepaintScript(options)` builds, and `prepaintHash(options, root)` from
  `@polymorph/engine/vite` that of the script the theme plugin inlines, for a host that sends one
  policy for every request. `installThemeCSS` and `appendThemeCSS` take `{ nonce }` and write it on
  the `<style>` they add; with none given, they take the nonce of `<meta property="csp-nonce">`,
  which Vite writes when `html.cspNonce` is set. Nothing changes for a page without a policy.
- 7b2edff: The theme's stylesheet writes a fallback face for each web font a pairing names: an `@font-face`
  rule that draws Arial, Times New Roman or Courier New scaled to the web font's mean advance and set
  to its ascent, descent and line gap. Each font stack names it right after its web font, so text
  laid out before the web font arrives keeps its line breaks when it swaps in. A system document's
  font slot takes optional `metrics` (`{ unitsPerEm, ascent, descent, lineGap, xWidthAvg }`, as
  Capsize writes them) for a family the house catalogue does not measure; without them, the slot's
  stack is as it was. The token document and the native sources do not change. A sheet compiled by
  `polymorph add` or `polymorph init` gets the faces from `polymorph update`.
- 2a81c1a: The pre-paint script applies the device's scheme, and the worn system's default mode, where the
  browser blocks storage. It used to read storage and the device's scheme inside one `try`, so a
  browser that throws on `localStorage` (all cookies blocked, some private modes, a sandboxed
  frame) set no mode, and a reader with a dark device saw a light first paint. Each read of storage
  now has its own `try` and reads as nothing stored. `PREPAINT_SCRIPT`, `prepaintScript` and the
  elements' `prepaint.js` all change. An app that inlines a copy written by `polymorph add` or
  `polymorph init` (`prepaint.ts`, or the script in `index.html`) gets the new one from
  `polymorph update`.

## 1.0.24

### Patch Changes

- 843a2c8: A palette can pin a brand's exact colours beyond the accent family. `pins.light` and `pins.dark`
  now also take the page and the surfaces (`bg.app`, `bg.subtle`, `bg.surface`, `bg.raised`,
  `bg.overlay`, `bg.inverse`), the neutral wash (`neutral.subtle`), the text roles (`text.primary`,
  `text.secondary`, `text.muted`, `text.disabled`, `text.inverse`), the link colour (`accent.text`)
  and the neutral borders (`border.subtle`, `border.default`, `border.strong`, `border.field`, each
  opaque or `rgb(r g b / a)`). A pin replaces the derived value exactly, in the stylesheet, the token
  document and the SwiftUI, Compose and Flutter sources. A role left derived follows it: a wash is
  placed past a pinned surface, derived text and edges are kept legible on it, and the link's
  underline is a pinned link colour. The contrast law holds a pin as it holds a derived value, and
  admission refuses a failing pair with its measured value and the pin named.

  `get_theme_axes` lists the roles as `pinRoles`, and the registry carries them. `propose_theme`
  takes `pins`, writes them into the palette as given, and reads the accent hue from the pinned fill
  and the neutral hue and tint from the pinned page; `polymorph theme propose` takes them as
  `--pins <file>`. The system card and the `polymorph-theme` skill say that a brand's existing
  palette is pinned, not approximated. `design/examples/damson/palette.json` is the worked example: a
  cream page and a deep-plum dark mode. The READMEs, the system card, the MCP server's texts, the
  skills, the `AGENTS.md` block and `init`'s output state that a brand's colours are pinned and its
  icons declared, and name the override that draws pill controls
  (`overrides.assign.radius.control`) and the exception that draws pill buttons alone.

- 843a2c8: Admission warns about neutrals nobody chose. A palette that leaves `neutralHue` unset draws its
  page, surfaces, borders and text at the accent's hue, so a plum accent gives lilac greys.
  `admitTheme` now returns `warnings`, and gives one that names `neutralHue` and `neutralTint` where
  a reader sees the hue: at a `neutralTint` of 0.005 or more, or under a system that tints its
  surfaces. A warning never refuses a pairing. `polymorph theme validate` prints it, and
  `propose_theme` and `save_theme` return it as `warnings`. Stating `neutralHue`, the accent's own
  hue included, answers it.

  The shipped palettes `amethyst`, `carmine`, `ember`, `orchid`, `petrol` and `umber` now state
  `neutralHue` as their accent hue. Every colour they resolve is unchanged.

## 1.0.23

## 1.0.22

### Patch Changes

- 539a6e9: The base layer and the theme sheets are in the cascade layer `polymorph-base`, so an app's own
  stylesheets outweigh them.

  `base.css` (every vocabulary's copy, Angular's `@polymorph/angular-ui/base.css`, the copy
  `polymorph add` writes and the no-build `polymorph.css`) and every theme sheet (the Vite plugin's,
  `theme.css` and `pairings/` from `polymorph add`, `polymorph theme emit`, `installThemeCSS` and the
  no-build `themes/*.css`) put their rules in `@layer polymorph-base { … }`. A rule in no layer
  outweighs a rule in a layer, whatever its specificity and wherever it loads. Every member's
  stylesheet is in no layer, so members look as they did.

  - **An app moving to Polymorph one screen at a time** no longer needs a workaround such as
    `html body { … }` or leaving out the base layer: its own rules for `body`, headings, paragraphs,
    lists, `box-sizing`, `::selection` and `color-scheme` win over Polymorph's on the screens not yet
    moved. What those screens leave to the browser's defaults, the base layer still sets.
  - **An app whose stylesheets declare cascade layers**, Tailwind's among them, names
    `polymorph-base` before its own, so the base layer stays under all of them whatever loads first:
    `@layer polymorph-base;` above `@import "tailwindcss";`. Without the line, a layer named before
    Polymorph's sheets load loses to the base layer, as it lost to the unlayered base before.
  - **An app wholly on Polymorph** sees no change unless the page also loads a stylesheet with rules
    for those elements or for `color-scheme`, such as a library's reset or a page's own `<style>` on
    a page with no build. Such a rule used to lose to the base layer or the theme sheet where it
    loaded first or had a lower specificity, and now wins. Remove the rule, or put it in a layer of
    its own named before `polymorph-base`, to keep Polymorph's value.

  A member's title, description, error, hint, list and code block now set their own margin, as
  the base layer set them before, so an app's rule for a bare `p`, `h2`, `ul` or `pre` does not
  reach them. Each theme sheet is 26 bytes larger.

## 1.0.21

## 1.0.20

### Patch Changes

- 914864d: CodeBlock takes an optional `language` (`'ts'`, `'python'`, a fence's info string) and draws the
  code's comments, keywords, strings, numbers, function names and punctuation in the theme's code
  colours. Diff's `lines` form takes the same `language`, ToolCall takes `inputLanguage` for a
  string input, and Markdown and RichTextContent pass a fenced block's language on. A CodeBlock
  with no `language`, or with one the system does not highlight, draws exactly as before.

  The code colours are roles every pairing already has: a comment in `text.muted`, a keyword in
  `danger.text`, a string in `success.text`, a number in `warning.text`, a function's name in
  `info.text` and punctuation in `text.secondary` (`CODE_COLORS` and `CODE_TOKEN_KINDS` in the
  theme). The contrast law holds each on the code surface, so a pairing emits no new custom
  property.

  `@polymorph/engine/syntax` is the highlighter, and each foundation re-exports it:
  `codeLanguage`, `loadCodeLanguage`, `codeTokens`, `codeLines` and `CODE_LANGUAGES`. The
  tokenizer and each language's grammar are fetched the first time that language is asked for, so
  a page that never sets `language` loads neither. The first render is plain, on the server and in
  the browser, and the colours arrive when the grammar does. `useCodeTokens` in `@polymorph/react`
  is the hook the React members read the runs with.

  On iOS and Android, `language` and `inputLanguage` are in the contracts and draw nothing: the
  native members draw code in one colour.

  In Vue, a CodeBlock's code no longer starts with the template's indentation.

- 3abe699: Spacing between regions is one step of the space scale smaller on a narrow screen, so a phone's
  screen spends less of its width on margins and insets. A padding, gap or margin between regions
  of step 6, 7 or 8 goes one step down; step 5 and under, and steps 9 and 10, stay. Sizes and the
  spacing inside a control do not change.

  The members step in a container narrower than `30rem`, the phone register's line, and answer the
  nearest container around them, never the window. A page archetype is that container, and its
  content box is its reading measure, so the line is under every page's measure at every density
  (the smallest is FormPage's at compact density, 518px): a form on a desktop keeps its wide title
  and Card insets, and a page in a narrow region of a wide monitor steps as a phone does. A member
  with no container around it keeps its wide spacing. A page archetype steps its own padding and
  gutter at `40rem` and `28rem` of the region around it.

  This is a visible change on narrow screens. Nothing changes for a member in a container `30rem`
  or wider, or for a page in a region `40rem` or wider. No prop, export or arrangement changes. The values at standard density, with the surface inset
  every shipped system assigns (`space-6`):

  | Where                                                                                                                             | Wide       | Narrow, before | Narrow, after                      |
  | --------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------- | ---------------------------------- |
  | a page's inline padding (ListPage, FormPage, DetailPage, SettingsPage, Dashboard, SearchPage, MasterDetailPage, ConversationPage) | 32         | 24             | 24 below `40rem`, 16 below `28rem` |
  | a page's block padding                                                                                                            | 24         | 16             | 16                                 |
  | a page's content gutter (the first six; the other two are already 16)                                                             | 24         | 24             | 16                                 |
  | AppShell `contentLayout="page"` padding                                                                                           | 48         | 32             | 32, the inline 16 below `28rem`    |
  | AppShell topbar and dock inline padding, window under `28rem`                                                                     | 24         | 24             | 16                                 |
  | a page's title (PageHeader, DetailPage, AuthPage's card), where the page's content is under `30rem`                               | `text.2xl` | `text.2xl`     | `text.xl`                          |
  | PageHeader's padding under it                                                                                                     | 24         | 24             | 16                                 |
  | Card's inset (`size="md"`), and the rows of SettingsRow.Group, in a container under `30rem`                                       | 24         | 24             | 16                                 |
  | Stack, Inline and Grid `gap`, `p`, `px`, `py` of 6, 7, 8, given or patched                                                        | 24, 32, 48 | 24, 32, 48     | 16, 24, 32                         |
  | a full-screen Dialog's and a Dialog sheet's padding, below `30rem`                                                                | 24         | 24             | 16                                 |
  | the room above a phone Dialog's footer                                                                                            | 24         | 24             | 16                                 |
  | the toast stack's bottom inset, below `30rem`                                                                                     | 24         | 24             | 16                                 |
  | Hero's block padding                                                                                                              | 48 / 32    | 48 / 32        | 32 / 24                            |
  | EmptyState's padding                                                                                                              | 48 / 24    | 48 / 24        | 32 / 16                            |
  | AuthPage's card inset (Card's and its own)                                                                                        | 36         | 36             | 16                                 |
  | AuthPage's column and card gaps                                                                                                   | 24         | 24             | 16                                 |
  | AuthPage `layout="illustrated"` below 680px: gutters, masthead padding, card gap                                                  | 24, 32, 32 | 24, 32, 32     | 16, 16, 24                         |
  | DescriptionList's horizontal column gap; SettingsRow's gap beside the control                                                     | 24         | 24             | 16                                 |
  | ChoiceCard's option, FileUpload's zone and ImageEditor's dropzone padding                                                         | 24         | 24             | 16                                 |
  | ChatThread's gap between turns; vertical Tabs' gap; DataTable's empty padding                                                     | 24         | 24             | 16                                 |

  A Dialog's and a Drawer's body is now a container below `30rem` of window, so on a phone what
  they hold measures the body and takes the narrow steps. On a wider window the panel's width is
  its size, a measure as a page's is, so a Card or a Stack in a desktop Dialog keeps its wide
  steps. The columns of a wide page (DetailPage's
  aside, Dashboard's regions, the panes of MasterDetailPage and SplitPane) are not containers, so
  cards side by side keep one inset.

  The theme emits one new token, `--pm-inset-surface-narrow`: the surface inset one step down when
  the system assigns it step 6, 7 or 8, and the same step otherwise. A system's inset exception on
  the surface class moves it with the class. It is a CSS token; the token document and the native
  token sources do not carry it.

  What to check after upgrading: a screen that relied on a Card's or a Stack's wide spacing on a
  phone now has less of it. Nothing needs to change in application code. A screen that needs the
  wide spacing in one place climbs the exception ladder (`docs/rules.md`) as for any other
  spacing decision.

- c8ed0d9: Selected rows, days, commands and navigation items are one step deeper in every light theme that
  has a hue. `selection.bg`, `selection.surface` and their hover steps are now the accent wash
  placed past `bg.subtle` as well as past the surfaces. A navigation rail is `bg.subtle`, and in
  light mode its current item had the rail's own lightness, so an accent with little chroma marked
  nothing: in pebble/umber the selected fill moves from `#f8f4f0` to `#f0eae3`.

  Dark themes do not change, and a system with no hue still selects with its ink. The wash law
  holds `selection.bg` and `selection.bgHover` at least ΔL 0.025 past `bg.subtle`. Text on a
  selected fill keeps its colour and still clears the contrast floors. The Swift, Kotlin and Dart
  token sources carry the new values.

  A guest pairing that pins a colour drawn on a selected fill is judged against the deeper fill and
  may need its pin moved.

- fd0f0b6: Every dark theme looks different: its washes are now lighter than the surfaces they sit on. A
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

  |                                                                                                      | Before                                                | After                                                                                                  |
  | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
  | Dark washes, rest / hover / pressed                                                                  | L 0.205 / 0.245 / 0.285                               | L 0.315 / 0.33 / 0.345 in a quiet system, 0.36 / 0.375 / 0.39 in a stark one (harbor, press, terminal) |
  | Light washes in a tinted or stark system (flint, glassmorphic, pastel, pop, harbor, press, terminal) | L 0.97 / 0.955 / 0.94                                 | one ladder step deeper, so they stand clear of the tinted page                                         |
  | Light washes in any other system                                                                     | unchanged                                             | unchanged                                                                                              |
  | `border.field` in dark mode                                                                          | white at 42%                                          | white at 43.5%, so a field still clears 3:1 on the lighter pressed wash                                |
  | `border.focusSolid` in dark mode with petrol or verdigris                                            | the palette's step that cleared 3:1 on the old washes | a lighter step, the first that clears 3:1 on the new ones                                              |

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

- d784a78: Text and tonal colours have moved. The contrast law now holds every pairing to WCAG 2.x AA as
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

  | Role                                                                        | Before                                                                       | After                                                                                                                                                       |
  | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | solid fills (`accent.bg`, `{tone}.solid`) and their hover and pressed steps | L 0.62 / 0.588 / 0.556; a white label at 3.4:1 and up                        | L 0.55 / 0.51 / 0.47; a white label at 4.5:1 and up on every hue. The fills are the same in dark mode, so dark-mode buttons and solid badges are darker too |
  | `text.secondary`                                                            | L 0.556; 3.8 to 4.7:1 on `bg.subtle`                                         | L 0.47; 5.9 to 6.3:1                                                                                                                                        |
  | `text.muted`                                                                | L 0.588 (0.62 in a soft system); 3.2 to 3.8:1 on `bg.subtle`                 | L 0.51; 5.0 to 5.3:1                                                                                                                                        |
  | `accent.text`, `{tone}.text`, `selection.text`                              | L 0.556; from 3.9:1 on the pressed wash                                      | L 0.47; from 5.6:1                                                                                                                                          |
  | `border.field`                                                              | 1.0 to 1.3:1 on `bg.subtle` in light, 1.3 to 2.0:1 in dark                   | the neutral ladder's step 9 in light (about 4.9:1 on white), white at 42% in dark (4.1:1)                                                                   |
  | `border.strong`                                                             | a hairline step, 1.2 to 2.0:1                                                | step 11 in light, the dark ladder's step 9 in dark                                                                                                          |
  | `{tone}.border`                                                             | a pale hairline step at the tone's hue, 1.2 to 2.9:1                         | step 9 of the tone's ramp, 4.8:1 and up                                                                                                                     |
  | `border.focusSolid`                                                         | one colour in both modes in most hued systems; mid-grey in an achromatic one | the solid in light mode and a lighter step in dark mode in every hued system; the ink fill (near-black, near-white) in an achromatic one                    |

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

## 1.0.19

### Patch Changes

- 9a7d54b: `polymorph emit` and the MCP tool `emit_screen` write a native screen into a native repository. A
  directory with no `package.json` or `polymorph.json` that holds a `Package.swift`, a `.xcodeproj`
  or `.xcworkspace` bundle, or `settings.gradle(.kts)` or `build.gradle(.kts)` is a project for that
  platform's screens: an iOS project takes a `.swift` emit and an Android project a `.kt` one. A web
  screen, the other platform's screen, an install, a theme and a fix are refused there, each with a
  sentence that says where it belongs. Such a repository used to refuse every write, so a native app
  could emit its screens only from a checkout with `pnpm emit`. The `polymorph-native` skill now
  gives the emit command first, and keeps writing a view by hand for what a spec cannot say.

  `polymorph theme propose` and `propose_theme` read `<axis>=<value>`, such as `geometry=crisp`, and
  set the axis to that value, from the axes and values `polymorph axes` lists. It combines with
  ordinary words, and the later of two that name one axis wins. An axis or a value the catalogue
  does not have moves nothing and is reported with the lawful ones. A word of degree (slightly,
  somewhat, bit, little, very, much, less) is reported as not read instead of being skipped without
  a trace: "slightly rounded" still sets the roundest geometry, and the answer now says that
  "slightly" moved nothing. The answer gains `unread`, each word in `unmapped` that the table read
  and could not apply with why; `unmapped` now holds those words too.

  `polymorph theme hue <colour>` prints a colour written as a palette writes one (`#rrggbb`, or
  `rgb(r g b / a)`) in OKLCH, and the `accentHue` a palette takes from it in whole degrees; `--json`
  prints `{ color, l, c, h, accentHue }`. A grey has no hue, and the answer says so. The engine
  exports the reading it uses, `oklchOf`, from `@polymorph/engine` and `@polymorph/theme`.

- 6ed8546: `FONT_ROLES` lists a fourth role, `heading`, and `FontRole` includes it. Code that reads a slot
  for every role, such as `FONT_ROLES.map((role) => system.fonts[role].family)`, no longer
  type-checks, because `fonts.heading` is optional: read the slot with `fontSlot(fonts, role)`,
  which gives the body slot for a heading the system leaves out. A `Record<FontRole, …>` of your
  own needs a `heading` entry.

  A system file may state `fonts.heading`, which takes what the other slots take
  (`{ family, fallback?, style? }`). It is the face of the heading steps, `text.lg` to `text.3xl`:
  every Heading level, the page, dialog and drawer titles, EmptyState's title and Stat's value.
  `HEADING_TEXT_STEPS` lists those steps. `text.xs` to `text.md` stay in the body slot and the
  display steps in the display slot. A system without it draws its headings in the body slot, so
  every system file written before resolves to the same type, and no house system states one.
  `fonts.heading` with an unknown field is refused, and so is a slot the schema does not name.

  - The stylesheet declares `--pm-font-heading` in every pairing, written as
    `var(--pm-font-body)` when the heading stack is the body stack, and the four heading steps'
    `--pm-text-<step>-family` reference it. Each pairing's sheet grows by about 50 bytes, the
    no-build theme sheets of the elements included.
  - Heading's level 4, ArtifactPane's title and RichTextInput's level 3 heading draw at `text.md`
    in `text.xl`'s weight and now also its family, so every heading level is in one face. Hero's
    lede and Avatar's `lg` initials are at `text.lg` and are not headings: they take `text.md`'s
    family, the body slot. In a system without a heading slot nothing is drawn differently.
  - `typePersonality` gives a heading slot that names no `fallback` the class it gives body and
    display: serif under `editorial`, sans under the others.
  - A heading weight (`overrides.type.titleWeight`) is drawn in the heading family, so
    `pnpm registry` checks it against that family once a system states one.
  - `admitTheme` lists the heading role with the family that draws it, the body family when the
    system has no heading slot, and `polymorph theme validate` prints it. The registry's system
    entries do the same, and `propose_theme` carries a heading face of its own into its proposal.
  - The token document has `fonts.heading`, the body slot's values in a system that states none,
    and the heading steps' `family` names `font.heading`. On iOS `PMFonts.heading` is new, and
    `PMFonts(body:display:mono:)` without it takes the body slot. `PMTheme(tokenDocument:)` reads a
    document written before this release, which has no `fonts.heading`, with the body slot as its
    heading slot. In Kotlin `PMFonts.heading` defaults to `body`, and a step's `slot` is
    `"heading"` for the heading steps. In Dart `PMFonts` takes a required `heading`, so a Dart
    program that builds its own `PMFonts` passes one.
  - A native app that bundles font files bundles `theme.fonts.heading.family` too when it differs
    from the body family. The SwiftUI and Compose Heading at level 4, ArtifactPane's title, Hero's
    lede and Avatar's `lg` initials follow the web.

## 1.0.18

### Patch Changes

- b40ece2: **The focus tokens place the ring inside the control's edge.** `--pm-focus-width` is 2px at the
  `soft` and `standard` temperaments and 3px at `stark` (it was 2, 3 and 4px), and
  `--pm-focus-offset` is minus the width at every geometry (it was 0, and 2px at `round`). A new
  flag, `--pm-focus-place`, says which side of the edge the ring is on (`inside` or `outside`, read
  from the offset; `focus.place` in the token document), and the focus convention branches on it.

  **The focus colour meets 3:1.** `border.focusSolid`, the colour the ring is drawn in, is held to
  3:1 by the WCAG contrast ratio on every background, on the accent and status washes at rest,
  hovered and pressed, and on the selected surfaces, in both modes. It was held to a lightness
  difference of 0.08, which let a 2px line reach 2.56:1. A hued palette takes the accent's step 9
  where that passes, and otherwise the first later step of the solid ladder that passes in both
  modes; an ink palette draws it in the reference's two ring greys swapped, L 0.556 in light mode
  and L 0.708 in dark mode. Among the shipped palettes the colour moves for `neutral` and `zinc`
  (both modes), and for `cobalt`, `petrol` and `verdigris`, which move one step along the ramp,
  to L 0.588 (`cobalt` keeps step 9 in dark mode in the `stark` systems). A pinned
  `border.focusSolid` under 3:1 is refused at admission with the measured ratio. `border.focus`,
  the half-alpha focus colour, stays a token and a pin with its own floor; nothing in the
  vocabulary draws in it.

  A system file's `overrides.focus.offset` now takes minus the width, which states the default, or
  0 to 4px, which moves every ring outside the control with that much air. It is judged against the
  merged width, the file's or the temperament's: an offset further in than the width, or one between
  minus the width and 0, is refused with the reason. To restore a ring outside the control, set
  `"focus": { "offset": 0 }` or more under `overrides`.

  `GEOMETRY_FOCUS_OFFSET` is removed, because the offset no longer depends on geometry.
  `focusPx(temperament, overrides.focus)` returns the derived width and offset in px. The pairing
  table gains a third kind, `focus`, measured by the WCAG ratio (`minRatio`, `FOCUS_MIN_RATIO`), and
  `pairingMeasure` writes any pair's measure and floor as the reports do.

- 786c025: **A palette can pin the colour the accent gradient runs to.** `pins` takes `accent.gradientTo`,
  an opaque `#rrggbb` per mode, beside the fill pins. `accent.gradient` then runs from `accent.bg`,
  pinned or derived, to the pinned colour, instead of to step 10 of the partner ramp. The stylesheet
  writes it in `--pm-accent-gradient` and as `--pm-accent-gradient-to`, and the token document and
  the SwiftUI, Compose and Flutter themes carry it in the gradient's stops. `bg.wash` does not
  change.

  The contrast law measures the pinned stop as it measures a derived one: `accent.contrast` must
  reach Lc 60 at both stops. Admission refuses a stop under the floor with the measured value, the
  stop and the pin named: `… reached Lc 31.9 at its 'to' stop, floor is 60. The 'to' stop is
accent.gradientTo, which the palette pins in light mode.` A palette that pins a light
  `accent.bg`, such as a cream, and was refused at the `'to'` stop of its partner hue can keep
  `gradientHue` and pin a second stop the label reads on.

  The pin gives `accent.gradient` two stops in a palette with no `gradientHue`, or with
  `chromaBudget: none`, too. A gradient has one shape in both modes, so such a palette pins
  `accent.gradientTo` in both modes or in neither; the palette schema refuses it in one mode only.
  In a palette with `gradientHue`, a mode that pins no stop keeps the derived one.

  `GRADIENT_PINS`, `GRADIENT_STOP_PINS`, `gradientStopPin` and the `GradientPin` type are exported
  beside `PIN_ROLES`, which still lists only colour roles. A palette that pins nothing resolves and
  emits exactly as before.

- 5b73195: **A system file can set its heading weights.** `overrides.type.titleWeight` replaces the type
  personality's title weight on `text.2xl` and `text.3xl`, and `overrides.type.displayWeight` its
  display weight on the display steps. Each takes 300 to 700 in hundreds. Body text and the
  working sizes keep their weights, and no size changes. A title weight under 500 also lightens
  `text.xl`, which is 500 otherwise, as far as its size reads at the lighter weight, so a subheading
  is not heavier than the titles above it. `display.lg` still takes 50 off the display weight, and
  never goes under 300.

  ```json
  { "overrides": { "type": { "titleWeight": 300, "displayWeight": 300 } } }
  ```

  The schema holds each heading step's weight to the size it needs to read at Lc 75, the floor
  `text.primary` is held to, from the Lc 75 row of APCA's font lookup table
  (`BODY_TEXT_MIN_SIZE_PX`, `minSizeForWeight`): 24px at 300, 18px at 400, 16px at 500. It judges
  the size the step derives from the merged base and ratio, so a title weight of 300 under a small
  base or a flat ratio is refused with the step, its size and the size the weight needs. A system
  that sets neither key derives exactly as before. `HEADING_WEIGHT_RANGE` exports the range.

  An application loads its own fonts, so an application that admits a system setting a light
  heading weight must load that weight of the family: the 300 file of a static fontsource package,
  or a variable family whose weight axis reaches 300.

- 41606c8: **A system file chooses which side of its column a numeric column's figures sit on.**
  `overrides.numeric.align` takes `end`, the default, or `start`:

  ```json
  { "overrides": { "numeric": { "align": "start" } } }
  ```

  It applies to every `numeric` header, body cell and total in Table, and to DataTable's `numeric`
  columns, in every web framework and the elements, and in the SwiftUI and Compose Table and
  DataTable. A Markdown table's column whose delimiter ends in `:` is drawn as a `numeric` column,
  so it follows the choice too. Tabular figures stay in both. A system that does not set it renders
  as before.

  A new token carries it in every pairing: `--pm-numeric-align` (`end` or `start`), which
  `table.module.css` sets as a numeric cell's `text-align`, and `numeric.align` in the token
  document's `invariant` section (`NUMERIC_ALIGNS`, `NumericAlign`). The recipe reads the token,
  so a stylesheet emitted by an older engine draws numeric cells at the start: install the engine
  and the recipes at the same version, as every release asks. On native platforms SwiftUI reads
  `theme.numeric.align` (`PMNumericAlign`, `.end` or `.start`; `PMNumeric`'s initialiser defaults it
  to `.end`), and the Kotlin and Dart token packages add `numericAlign` (`"end"` or `"start"`) to
  `PMTheme`, beside `numeric`.

## 1.0.17

## 1.0.16

### Patch Changes

- 2f0ddd2: **The contrast law computes APCA itself.** `@polymorph/engine` and `@polymorph/theme` no longer
  depend on `apca-w3`, whose licence limits it to web content, or on `colorparsley`, which that
  package pulled in under the AGPL. The theme holds the published formula (0.0.98G-4g) in
  `packages/theme/src/color/apca.ts`, and a test pins it to a table of values computed with the
  reference implementation, so every pairing's Lc and every emitted token is unchanged. A consumer
  installs two packages fewer, and every remaining production dependency is under a permissive
  licence.

## 1.0.15

## 1.0.14

## 1.0.13

## 1.0.12

## 1.0.10

## 1.0.9

## 1.0.8

### Patch Changes

- 820c836: Every package now carries the release's version, and the release tag is `v` and that version.
  Until this release each package kept its own number, so one release installed the engine at one
  version, the foundations at another and the tag named a third. From this release on, pin every
  `@polymorph/*` package you install at the same version, and check the native packages out at the
  tag of that version.

  This package's version jumps to the release's number. The jump carries no change of its own: the
  versions it skips were never published.

## 1.0.1

### Patch Changes

- 22f607b: The base type size is a system decision. `overrides.type.base` sets the md step, the paragraph
  size, between 12 and 20px on the half-pixel grid; `overrides.type.sm` and `overrides.type.xs`
  set the two working steps under it (controls, table cells, menus and labels read `sm`; captions
  and badges read `xs`), so a product whose sizes are 12, 13 and 13 says so in three numbers. The
  steps above the base still derive from `type.ratio`, and the merged ladder stays in order with
  `xs` never under 10px.

  A base under 16px is lawful because the focus-zoom floor is now a token of its own. iOS Safari
  zooms the viewport when a focused field's font-size is under 16px, so below `30rem` every
  text-entry recipe (Input, Textarea, TagInput, Combobox, MultiSelect, NumberInput, OTPInput,
  Command and PromptInput) reads `--pm-text-entry-size` and `--pm-text-entry-line-height` instead
  of a type step. The engine derives the size as the md step or 16px, whichever is larger. No
  application needs a viewport `maximum-scale` or a CSS `zoom` to keep a small field from
  zooming. The recipes read the new tokens, so this release of `@polymorph/recipes` needs this release of the engine or later; a vendored member's recipe picks them up through `polymorph update`.

## 1.0.0

The first versioned release. Earlier history is in git.
