# @polymorph/engine

## 1.0.19

### Patch Changes

- 27d84a9: A disabled member holds no tab stop. A disabled FileUpload disables each row's retry and remove
  Button with the field, where they still took Tab and a press. A link in a disabled RichTextInput's
  text is out of the tab order, where the browser made it a stop that did nothing. The rule is
  stated in `design/components/README.md` (Disabled): a disabled control is never a tab stop, no
  member has a mode that keeps one focusable, and the reason is written beside the control. A law
  holds it over every state of every member in every web framework.
- de9bd89: **A system's `defaultMode` now decides the mode of a reader who has not chosen one.** A guest
  system whose document says `"defaultMode": "light"` or `"dark"` opens a first visit in that mode,
  where it followed the device before. To keep following the device, write
  `"defaultMode": "system"` in the system document. A reader's own choice (`setMode`, a
  `ModeSwitch`) is stored and wins, as before.

  - Every house system that said `light` now says `system`, so it follows the device on a first
    visit, as it did. `terminal` says `dark`, and a first visit to a page wearing it opens dark.
  - `hydrateTheme(fallbackSystem, installed)` applies the worn system's default when no mode is
    stored, and no longer stores a mode on the first hydration. `InstalledCatalogue` takes an
    optional `modes`, each system's `defaultMode`; without it every system follows the device. A
    reader for whom an earlier release stored `system` on the first hydration keeps following the
    device. `setSystem` moves an unchosen mode to the new system's default. `getModePreference`,
    `readMode`, `useMode` and `ModeSwitch` show the default as the current preference.
  - `prepaintScript({ modes, system })` in `@polymorph/engine/runtime` builds the pre-paint script
    for a page that knows its systems' default modes, so a system that opens dark does not paint
    light first. `PREPAINT_SCRIPT` stays the script that follows the device. The Vite plugin
    (`@polymorph/engine/vite`) inlines the built script, and `virtual:polymorph/theme`'s `catalogue`
    carries `modes`.
  - `polymorph add theme:<system>` and `polymorph update` build the script from the installed
    systems' documents, patch it into `index.html`, and write it as `themes/prepaint.ts`, which a
    Next.js root layout imports in place of `PREPAINT_SCRIPT`. The theme module's catalogue carries
    `modes`. Run `polymorph update` to take both.
  - `prepaint.js` for a page with no build, and the page `polymorph init --framework elements`
    writes, carry the house systems' default modes.
  - On iOS and Android, `theme.preferredColorScheme` and `theme.preferredDark` read the same field,
    so they are `nil` and null for every house pairing but `terminal_petrol`. An app that passes the
    preferred mode for one of them follows the device where it was held light.

- 2ddbed9: A page names a member for its agent policy with a key that stays the same in every language and
  on every mount. The page writes `data-agent-key` on an element around the member, or on a
  `poly-*` element itself, and the policy reads `keys`: the key of that element and of each element
  around it, the nearest first. `policy.hide`, `policy.deny`, `confirm`'s request and the change
  event's detail carry `keys`; no snapshot, query, step result or tool output does. No member takes
  a new prop, so every renderer reads keys alike. `AGENT_KEY_ATTRIBUTE` from
  `@polymorph/engine/agent` names the attribute.

  `registerWebMCPOnCall({ bridge })` runs the WebMCP tools on a bridge the page already has, such as
  its assistant's, or on the one a function returns when the first tool call arrives, so the page
  can load that bridge on its first use. Unregistering removes the tools and leaves that bridge as it
  is. `registerWebMCPOnCall(load, options)` creates and disposes of its own bridge as before.

  `@polymorph/engine/webmcp` exports `AGENT_TOOL_DEFINITIONS`, the three tools' names, titles,
  descriptions, input schemas and hints, so a page's assistant can send its model the tools before
  it loads the bridge.

  The `polymorph-agent-bridge` skill uses all three: a policy that names a member by its key, one
  bridge shared by the assistant and WebMCP with no stand-in module, and the definitions sent before
  the bridge loads.

- dc9a804: A Select returns to nothing chosen when its application sets `value` to `null`, with or without
  `emptyOption`. Without it, the trigger shows the placeholder, in the anchored list and in the
  phone's sheet, and the hidden field submits the empty string. A React Select given `null` without
  `emptyOption` drew a blank trigger and warned in development; `null` is now how a form clears a
  choice, as when it resets after a save. Hold an unchosen Select's value as `string | null`, not
  `undefined`: a Select given `undefined` holds the choice itself, and the React member keeps showing
  its last pick, so it now warns in development when `value` goes from a value to `undefined`.

  `y.label` on BarChart, LineChart, AreaChart and ScatterChart names the measure the values are in,
  and a ScatterChart's `x.label` names its other measure. The chart says each once, in its summary
  sentence ("Weekday load showing Opened and Resolved, 3 points. Values: Tickets handled."), where
  nothing read `y.label` before. A host catalog's `summary` receives them as the optional facts
  `measure` and `xMeasure`; a catalog that does not read them keeps its own sentence. The SwiftUI
  charts say the measure in their summary too, and name it as the value axis of their audio graph.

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

- a61a8a5: `MultiSelect`'s open list has the field's own name on every web framework and as
  `<poly-multi-select>`. Inside a `FormField`, and under any `<label for>` that names the field, the
  list had no accessible name, because it took its name only from the `aria-label` or
  `aria-labelledby` the host passed. It now takes the field's `aria-labelledby`, else its
  `aria-label`, else the labels that name the field, which it refers to by id. A label with no id is
  given one the first time the list opens, and FormField's required mark is left out of the name, as it is
  left out of the field's. A host that passes both `aria-label` and `aria-labelledby` now hears the
  React list named by `aria-labelledby` alone, as the field is named and as the generated members
  already named it. Nothing to change in an app.

  `@polymorph/engine` exports `fieldLabelIds`, the ids of the labels that name a field, which every
  framework's member calls; each foundation re-exports it.

- 57dc0a9: **On a page with no build, `<poly-mode-switch>` shows the mode the page wears.** On a first
  visit to a page wearing `terminal`, which opens dark, it shows Dark where it showed System. On a
  page wearing a system that follows the device it shows System, and after a reader's choice it
  shows that choice, as before. A page whose preference is System now follows the device's mode
  when it changes, where it kept the mode it loaded with until the next load. A page needs no
  change: `polymorph update` copies the new `polymorph.js` and `polymorph-all.js`.

  - `hydrateMode(modes)` in `@polymorph/engine/runtime` is the mode step of `hydrateTheme` alone.
    It takes each system's `defaultMode`, applies the stored choice or else the worn system's
    default, which it does not store, and follows the device while the preference is `system`. It
    reads no stored system or palette and judges none stale. `hydrateTheme` is unchanged.
  - `polymorph.js` and `polymorph-all.js` call it as they run, with the house systems' default
    modes, the map `prepaint.js` carries. A system the house catalogue does not hold follows the
    device on such a page, in the pre-paint script and in the switch.
  - A page that loads `polymorph.js` now fetches the theme runtime's mode code at load, about 1 kB
    gzipped, which only a page with a `<poly-mode-switch>` fetched before.

- 9ae43eb: A toast raised under the id of a toast that is still leaving is drawn as a card of its own. The
  two records shared one list key, so Svelte did not draw the new toast, Vue and Angular kept the
  leaving card on the page, and React and Solid drew the new toast in the leaving card. Each record
  of the toast store now has a `key`, which every viewport keys its cards by: the id, or the id
  with its raise while a leaving card holds the id. An application that draws the store's records
  itself keys them by `key`.
- Updated dependencies [9a7d54b]
- Updated dependencies [6ed8546]
  - @polymorph/theme@1.0.19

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

- ee95409: **Every icon-only Button shows its label on hover and keyboard focus.** A Button with `iconOnly`
  shows its `label` in a bubble that looks like a Tooltip's: after the Tooltip's delay when the mouse
  rests on it, and at once when the reader moves focus to it with Tab or an arrow key. Touch, pen and
  focus a script gives after Enter or a press do not open it, so a Dialog that focuses its icon-only
  close button shows no tip there. It is a name tip, not a Tooltip: the bubble is hidden from
  assistive technology, adds no `aria-describedby`, and the button's name is unchanged. It is drawn
  in the top layer, so it shows over a Dialog, Drawer, Popover or Menu, takes no pointer events, and
  adds nothing inside or around the button. Escape closes the tip and nothing else, so a Dialog
  around the button stays open until the next Escape.

  SplitButton's chevron, CopyButton, AvatarButton and Pagination's arrows drawn as links show their
  names the same way. CopyButton shows none while its confirmation shows.

  A Button already inside a `<Tooltip>` is unchanged: it shows the Tooltip and no tip. A Tooltip
  around an icon-only Button that repeats only its label can be removed.

  The engine exports `nameTip(control, label, className)`, and each foundation re-exports it, for
  the members that call it. Button's recipe adds the `tip` class, which composes the Tooltip's
  `bubble`, and the Tooltip's trigger anchor carries `data-tooltip-part="trigger"`.

- 4571e3b: Keyboard and focus fixes for overlays and for members that leave the page.

  - **Toast.** In React the viewport no longer uses `@radix-ui/react-toast`: it draws the same
    region, list, cards and live regions as every other framework, so `@polymorph/react-ui`
    drops that dependency. What a reader notices:
    - Tab moves through the toasts in document order, oldest first, as in every other
      framework. Radix moved newest first.
    - A toast with an `action` whose call sets neither `durationMs` nor `retained` stays until it
      is dismissed, whatever its tone, so a reader has the time to reach the action. Set
      `durationMs` to keep a timer. The SwiftUI and Compose Toast follow the same rule.
    - When a toast that holds focus leaves, by any route (its close control, its action,
      Escape, `toast.dismiss`, its owner removing it, or a newer toast evicting it), focus moves
      to the next toast, else the previous one, else back to the element focus came from as it
      entered the notifications (F8 or Tab), else to the list.
    - Escape reaches a toast only while focus is in it, so a toast raised while a Dialog is open
      no longer takes Escape from the dialog. An Escape that closed a Select, Menu or Tooltip in
      a toast's content, or that an input method was handling, leaves the toast open.
    - The live regions say a toast when it is raised, and again when an update in place changes
      its words, and say nothing when one leaves. Only a danger toast interrupts a screen reader
      (the assertive region); a warning toast now waits its turn in the polite region, as the
      SwiftUI and Compose Toast and Banner already did. They read the content's text and the action's
      label too, and two toasts with the same words in a row are each said.
    - The timers wait while the window is in the background (its page is hidden, or another
      window or application has focus), as well as while the reader is on the notifications.
      Focus in a frame on the page does not hold them. When the hold ends, a toast resumes with
      the time that was left in every framework, as React's did; Vue, Svelte, Solid, Angular and
      the elements started a whole new window.
    - A toast raised again under the id of one whose card is still playing its exit stays: the
      card takes out its own record only (`removeToast(id, raised)`).
  - **Focus return when the trigger is gone.** Dialog, ConfirmDialog, Drawer, Lightbox, Command
    and Tour return focus to the focusable element nearest where their trigger was when the
    trigger has left the page while they were open (a confirm that deletes its row), instead of
    dropping it to the body. The rule is the engine's `focusReturnTarget`.
  - **Alert, Banner and ArtifactPane.** When one of them leaves the page while it holds focus,
    after its own close control for one, focus moves to the focusable element nearest where it
    was (`focusAfterRemoval`), also when the framework removes it only after a leave animation
    (Vue's `Transition`, Angular's animations).
  - **The phone-width sheet inside a Dialog (React).** Select, Menu and the other members that
    draw the bottom sheet below `30rem` keep focus in the sheet when they open inside a Dialog
    or a Drawer, and Escape and a press on the sheet's scrim close the sheet and leave the Dialog
    open. An Escape that closes a Tooltip or a Menu inside the sheet leaves the sheet open. While
    a sheet that holds focus is open, the rest of the page is hidden from assistive software.
    `@polymorph/react-ui` adds `@radix-ui/react-focus-scope` and
    `@radix-ui/react-dismissable-layer` as dependencies; both already came with
    `@radix-ui/react-dialog`.
  - **Solid's `watchEffect`.** It reads the watched value as the member is set up, as Vue's
    `watch` does, so a change made between setup and the mount runs the effect again after the
    mount, once Solid has drawn it. With it, the Solid and elements Toast viewport says a toast
    raised in the same render as the viewport.
  - The engine exports `focusPlace`, `nearestFocusable`, `focusReturnTarget`, `returnFocusTo`,
    `focusAfterRemoval`, `focusAfterToast`, `followToastFocus`, `holdToastTimers`,
    `toastClock`, `toastTimeLeft`, `announceToasts` and `TOAST_QUIET`, and a toast record carries `raised`, which a toast raised
    again under the same id renews.

- 53294c6: Keyboard and focus fixes for page structure, tooltips, reading direction and the grid, in every
  web framework and in the elements.

  - **Tooltip** stays open while its control holds the focus the keyboard gave it: focus that a key,
    not a press of the pointer, came before. A Tab to a control below the fold scrolls the page, and
    the scroll used to close the tooltip and take its description away. In Vue, Svelte, Solid,
    Angular and the elements the pointer passing over the control and leaving no longer closes it
    then either, as in React. Escape, focus leaving, a press and another tooltip opening still close
    it, and a scroll or the pointer leaving still closes a tooltip on a control the pointer focused,
    a clicked text field included. The engine exports `keyboardHolds`, `trackFocusOrigin`,
    `closeTooltipOnScroll` and `holdTooltipFromPointer` for it.
  - **AppShell's drawer** below the breakpoint: its `menu` button carries `aria-expanded` and
    `aria-controls`, Escape closes the drawer and returns focus to the button, the skip link, the
    banner, the topbar, the content region and the dock are `inert` while it is open, and a window
    that grows past the breakpoint closes it.
  - **AppShell on a page change**: a new `transitionKey` moves focus to the new page's `<h1>`, or
    to `<main>` when it has none. A screen reader reads the heading that takes focus, so a polite
    `role="status"` region after the content region says the page's title only when focus does not
    land on the `<h1>`: when it moves to `<main>`, or stays where it is. Focus stays where it is when
    it is already inside the new page, and when the reader moved it while a `pending` page loaded.
    Nothing happens for the first page, and a `pending` page arrives when it is drawn. The skip link
    moves focus into `<main>`, which takes `tabindex="-1"` only while it holds that focus, so a click
    on the page's empty space still leaves focus on the body. The engine exports `arriveAtPage` and
    `focusFromScript`. A test that expected focus on the drawer's button after a page change now
    finds it on the new page, and one that reads the status region after a page change finds it
    empty when the new page has an `<h1>`. A Next.js App Router app also hears its router's own
    announcement of the new page's title.
  - **Reading direction** is read from the place a member is in: a section that says `dir="rtl"`
    on a left-to-right page turns the members inside it, and a member follows a change to that
    section's `dir`. `readDirection` takes an optional element, `watchDirection` takes a second
    argument to hear `dir` changes on any element, and each foundation's `useDirection` takes the
    member's element (a ref in React, a getter elsewhere). Called with no argument, all three still
    read the document. An element that is a Zag machine's own part is read from its parent, so
    Calendar, whose root is its machine's content part, turns with its section. A member whose
    element is drawn only in some layouts (Menubar's bar, which a phone's width replaces with one
    button) reads its section when the element appears.
  - **DataTable and Table's grid** keep focus when the row that holds it leaves the document: focus
    goes to the same column of the row that takes its place, or of the last row.

- 203668b: Text fields leave the keys an input method is handling to it. In TagInput, MultiSelect,
  InlineEdit, PromptInput, PhoneInput and ColorInput, the Enter that confirms a Japanese or Chinese
  candidate, including the one Safari sends after the composition has ended, no longer commits,
  toggles, saves or sends half-typed text. An Escape that abandons a composition no longer clears
  TagInput's or MultiSelect's text, cancels InlineEdit, or clears the query of the Vue, Svelte,
  Solid, Angular and elements Command. Inside a Dialog, that Escape still closes the Dialog, as it
  did before: the dialog's layer does not ask whether a composition is in progress. The engine
  exports the check as `composingKey`.

  Escape that clears TagInput's uncommitted text, clears a closed MultiSelect's text or cancels an
  open InlineEdit no longer closes a Dialog around the field as well; the next Escape closes it.
  The engine exports the hold as `holdFieldEscape`.

  TagInput's and MultiSelect's arrow keys between the field and the chips follow the writing
  direction: in a right-to-left page → moves back into the chips and ← forward to the field. The
  engine exports the key as `lineStartKey`.

  FileUpload and PromptInput move focus once the app has removed a file or an attachment whose
  remove control was pressed: to the next item's remove control, else the previous one's, else the
  dropzone or the field. Focus no longer falls to the page. The engine exports the rule as
  `focusAfterListRemoval`.

  In RichTextInput, Shift+Tab on an item of a top-level list moves focus out of the field and no
  longer turns the item into a paragraph, and after an Escape with nothing to close, the next Tab or
  Shift+Tab moves focus out from any list item without changing the text.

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

- ddbd1d4: **Three usage rules for Button, and a destructive Button never takes focus first.**

  - `@polymorph/rules` gains three red rules, in `stageTwoRules` and so in `allRules`, which
    `polymorph add` applies. An app that upgrades may see new reports from them:
    - `polymorph/one-main-button`: a second main Button (`solid`/`accent`, the defaults) in one
      Dialog, Drawer, Popover, Card or `Dashboard.Panel`.
    - `polymorph/danger-last`: within one group of Buttons placed together, a danger Button
      before another Button.
    - `polymorph/trailing-icon`: a `trailingIcon` that is not a direction or a disclosure. The fix
      moves the role to `icon` when the Button has none.

    The groups report them as warnings, so a build that passed still passes. Spread the new
    `usageRulesAsErrors` after the groups to make them errors. The rules read TSX, Vue, Svelte,
    Solid and Angular. `@polymorph/rules/usage` holds what they count.

  - A warning stays a warning past ESLint. `verify`'s `Diagnostic` gains an optional `severity`
    (`error` or `warning`), which `verify` always writes from the linter's result, with
    `isWarning`, `errorsOf` and `warningsOf` beside it. `polymorph check` marks a warning, counts it
    apart and exits 1 on errors only. The MCP server's `validate`, `fix` and `fix_file` return
    warnings in `warnings`, apart from `violations`, and `ok` reads the violations alone.
    `emitCheckedScreen` returns `warnings` beside `violations`, and `emit_screen`, `pnpm emit` and
    the screen scripts write a screen whose code has only warnings. Every existing rule is an
    error, so nothing else changes.
  - `danger-last` reads the Buttons one element holds side by side, up to a `Separator`, as one
    group. A destructive action in a group of its own, apart from the group that holds the main
    Button, may come first.
  - `design/icons.json` marks the roles a trailing icon may take `trailing`: `collapse`, `down`,
    `expand`, `forward`, `next` and `open-external`. The registry publishes it as `icons.trailing`.
  - The validation of a screen spec (`@polymorph/spec/validate`, and `checkScreen` in
    `@polymorph/screen`) reports the same three as faults.
  - `@polymorph/engine`: `modalFocusTarget` never puts focus on a destructive Button when a
    Dialog or a Drawer opens, in any framework. A footer whose rightmost action is destructive
    starts on its leftmost safe action. A footer whose every action is destructive starts in the
    body, else on close. A Dialog with a `tone="danger"` primary used to start on it.
  - `@polymorph/recipes`: a disabled control fades its glyph with its label where it did not:
    Accordion's chevron at rest, a checked and disabled entry's check in Menu, ContextMenu,
    Menubar, SplitButton, Select, Combobox and MultiSelect, a disabled submenu row's chevron, and
    the text of ImageEditor's and FileUpload's drop zones. A danger row's icon in Menu,
    ContextMenu, Menubar and SplitButton takes the row's danger colour, as its spec says.

- Updated dependencies [b40ece2]
- Updated dependencies [786c025]
- Updated dependencies [5b73195]
- Updated dependencies [41606c8]
  - @polymorph/theme@1.0.18

## 1.0.17

### Patch Changes

- b33e18c: Each package's registry listing has `keywords`, which it had none of, and a description that
  names the Polymorph design system. A vocabulary's description says it holds the system's
  components for its framework. A search of the registry for a design system or for components in
  a framework matches the packages by those words. No file a consumer imports changes.
- f525c25: `RichTextContent` in Vue, Svelte, Solid and Angular, and as `<poly-rich-text-content>`, generated
  from one description and held to the React member's contract.

  - Its `entity` function is each framework's slot that takes an argument: a scoped slot in Vue, a
    snippet in Svelte, a function in Solid, an `ng-template` in Angular and a function property on
    the element. Where it draws nothing for an entity, the member draws the entity's token.
  - `@polymorph/engine/rich-text` exports `richTextDrawing`, which reads a document into the blocks
    and inlines each framework's member draws, with the highlights nested and the positions of
    the plain text. It reads no DOM, so it runs on a server. `@polymorph/engine` exports the
    reading of a selection and of a press or key on a highlight (`mapRichTextSelection`,
    `richTextSelectionBox`, `richTextPressedAnnotation`, `richTextKeyedAnnotation`). The React
    member draws from the same functions, and its markup is unchanged.
  - Each foundation exports `slotDraws`, which says whether a slot that takes an argument draws
    anything for one.

- 0619f1f: `RichTextInput` in Vue, Svelte, Solid and Angular, and as `<poly-rich-text-input>`, generated from
  one description and held to the React member's contract.

  - Its `toolbar`, `selectionActions` and `footer` functions are each framework's slot that takes
    an argument: a scoped slot in Vue, a snippet in Svelte, a function in Solid, an `ng-template` in
    Angular and a function property on the element. The argument is the field's handle.
  - An Angular output and an element's event carry one value, so `submit` there carries the
    document and not the handle; the slots receive the handle.
  - `@polymorph/engine` exports the keyboard of a toolbar with one tab stop (`toolbarKeydown`,
    `syncToolbarStop` and the functions beside them) and the places of a bar at the selected text
    and of a list at a token (`placeSelectionBar`, `followSelectionBar`, `placeTokenList`), which
    every framework's member calls. The React member calls the same functions.
  - `@polymorph/engine` also exports what makes a field of several parts behave as one control:
    `followFieldFocus` (focus entering and leaving the field as a whole), `followFormReset` and
    `focusOnLabelPress`.
  - A states fixture entry can select words once they are drawn: the Svelte foundation's `Held`
    takes `selects`, and the Angular foundation exports `selectOnce`.

- 5dc8255: Rich text. Two members and a document format, described in `docs/rich-text.md`.

  - `@polymorph/engine/rich-text` is the document: plain JSON with the format
    `polymorph-rich-text/1`, a reader that accepts any value and never throws, a normal form, plain
    text, a length in code points, the entities a document names, and annotations. It has no
    dependency and no DOM, so a server reads and checks a document with the code the members use.
  - `RichTextInput` (`controls`) is the field: a toolbar or a bar at the selection, keys, links,
    lists, quotes and code blocks, entities a person inserts by a trigger such as `@` from options
    the application supplies, a soft character limit, and slots for the application's controls and
    footer. It uploads, fetches and stores nothing.
  - `RichTextContent` (`structure`) draws a document read-only through the vocabulary's members. It
    writes no HTML from the document.
  - An `annotation` mark anchors something the application keeps about a stretch of text, such as a
    comment thread. Both members draw the highlight and report a press on it, and both offer the
    application's controls at the selected text.
  - `@polymorph/engine/rich-text-editor` is the editor `RichTextInput` is built on. The engine now
    depends on ProseMirror's packages, which only that entry imports: a page with no field loads
    none of it.

  Markdown's link check removes control characters before it trims, so a target that hid
  `javascript:` behind a leading control character and a space is no longer followed.
  - @polymorph/theme@1.0.17

## 1.0.16

### Patch Changes

- 2f0ddd2: **The contrast law computes APCA itself.** `@polymorph/engine` and `@polymorph/theme` no longer
  depend on `apca-w3`, whose licence limits it to web content, or on `colorparsley`, which that
  package pulled in under the AGPL. The theme holds the published formula (0.0.98G-4g) in
  `packages/theme/src/color/apca.ts`, and a test pins it to a table of values computed with the
  reference implementation, so every pairing's Lc and every emitted token is unchanged. A consumer
  installs two packages fewer, and every remaining production dependency is under a permissive
  licence.
- Updated dependencies [2f0ddd2]
  - @polymorph/theme@1.0.16

## 1.0.15

### Patch Changes

- @polymorph/theme@1.0.15

## 1.0.14

### Patch Changes

- 9b60a94: **`ScatterChart` reports nothing where it draws no point.** A row whose x, y or bubble value is
  `null` draws no point for that series. The arrow keys still reach that position, and the live
  region still says it, but Enter, Space and a click there no longer call `onSelect`. Before, they
  called it with `{ index, key, datum }` for a point the plot did not draw. An agent does not list
  such a position among the chart's `items`, and its `choose` refuses one. The engine's
  `scatterChartSelection` returns `null` there, as `heatmapSelection` does at an absent cell.

  **`BarChart` reports nothing at a walked bar that is not drawn.** With the reading walked to one
  series (Up and Down) at a band where that series' value is `null`, Enter, Space or a click called
  `onSelect` for a bar the plot does not draw. `barChartSelection` returns `null` there. A whole-band
  reading reports the band as before.

  **An agent action names the list it chooses among.** The agent fence's grammar has an optional
  clause, `action <name> <id|ids> among <state> …`, which names the `choices` state whose choices
  the argument names. A handle's action may carry it (`{ argument: 'id', among: 'series', run }`),
  and so may a description's `agent` block, which every renderer hands to `agentMember` as written.
  With `among`, the bridge checks the value, and whether a choice is marked destructive, against
  that state's choices only, and refuses an id of another list with `invalid-value`. The snapshot
  lists it beside the argument (`{ name: 'toggle', argument: 'id', among: 'series' }`). Without it
  nothing changes, and no existing fence, handle or description changes meaning.

  - `pnpm registry` fails on `among` on an action that takes no id, on `among` naming a state that
    is not one of the fence's `choices` states, and on an `id` or `ids` action with no `among` in a
    fence that declares more than one `choices` state.
  - The staleness law holds the React member's and the description's `among` to the fence's.
  - The agent conformance law draws an action's probe from the state it chooses among, checks that
    the snapshot lists the same `among`, and checks that an id of another `choices` state is
    refused and changes nothing.

  **An agent hides and shows a chart's series with its legend.** `AreaChart`, `BarChart`,
  `LineChart`, `RadarChart` and `ScatterChart` draw a legend whose keys hide and show a series. An
  agent now reads them as two states and runs one action, in every web framework:

  - `series` lists the legend's keys in the legend's order, each `{ id, label }`: the id is the
    series' `key`, and the label is what its key says. `hidden` lists the ids of the series now
    hidden. A chart with one series draws no legend, so both are empty there.
  - `toggle` takes the id of one of `series` (`among series`) and presses its key with the key's own
    click, as a person does, so the chart refits its domains as it does for a person.
  - `choose` takes the id of one of `items` (`among items`), so a series' id is refused there, and
    a mark's id is refused by `toggle`.
  - Such a chart is listed for an agent while a person has something to operate in it: `onSelect`,
    or a legend. A chart with a legend and no `onSelect` is listed now, with `items` empty and
    `choose` refused, where before it registered nothing. `DonutChart` and `Treemap` draw a legend
    that only labels, so nothing changes for them.

  The engine exports `chartSeries`, `chartHiddenSeries` and `toggleChartSeries`, which read a
  chart's legend keys from its element and press one, for every renderer, and the types
  `ChartSeriesChoice` and `ChartLegendSeries`; each web framework's foundation re-exports them.

  **An agent brushes a range on a `LineChart` or an `AreaChart`.** A chart with `onBrushEnd` on an
  x it brushes (`time` or `linear` for `LineChart`, `time` for `AreaChart`) has a brush, and an agent
  now reads and uses it through the machine a person's keys drive:

  - `range-start` and `range-end` are the range a person sees drawn, in rows, the unit `position`
    uses: the row the range was begun on and the row it ends on, or `null` while there is none.
  - `brush` takes the row the range ends on, presses Shift and the arrow toward it once per row,
    as a person does, and commits with Enter, so `onBrushEnd` receives what a person's committed
    range reports. The range starts where a person's would: at the start of a range a person has
    begun, else at the reading position, which `read` sets, else at an end of the chart.
  - A chart without a brush lists both states as `null`, and `brush` throws, saying why. A number
    that is not a row, and a range of one row, are refused too.
  - A chart with a brush is listed for an agent with no `onSelect` and no legend.

  The engine exports `chartRange` and `brushChartRange`, and the types `ChartRange` and
  `ChartRangeSource`; each web framework's foundation re-exports them. `LineChart` and `AreaChart`
  have a states fixture entry `brushable`.
  - @polymorph/theme@1.0.14

## 1.0.13

### Patch Changes

- d84171d: An agent on a running page can read and operate the mounted members through an API, instead of
  clicking or reading screenshots. A member's spec declares what an agent may read and do in an
  `## Agent` section, and nothing else grants access. The bridge is opt-in: a page that does not
  import `@polymorph/engine/agent` does not ship it. `docs/agents.md` describes the bridge for an
  application and the section for a member's author.

  **The bridge.**

  `@polymorph/engine/agent` is a new entry point. `createAgentBridge({ confirm, policy, settleMs })`
  returns a bridge with `snapshot()`, `query({ name, text, member })`, `act(steps)`,
  `subscribe(listener)`, `acting` and `dispose()`.

  - An action the spec does not declare is refused, and the error lists the actions that are
    allowed.
  - A secret value is reported as `{ secret: true }`, and so is any value that holds the text of a
    password field.
  - An action of a destructive instance runs only after `confirm` resolves true. Without a
    `confirm`, it is refused.
  - A policy can hide a member or deny an action. It cannot add either.
  - A member is listed only while its element is in the document, so a closed Dialog, Drawer,
    Popover or ConfirmDialog is not listed, and a step on it answers `unknown-member`. A member in
    content marked `hidden` is not listed either, so a closed panel a renderer keeps in the
    document gives an agent what a removed one does. A step that removes its member's element
    still reports what changed.
  - Each member carries `description`, the text of the elements its control names with
    `aria-describedby`, such as a field's hint and error, when there is any. `query`'s `text`
    matches it. A member that holds a secret, or a password field, gives none.
  - A step that succeeds dispatches `polymorph:agentchange`, bubbling, on the element its member
    names after the step, else on the one it named before if that is still in the document, else
    on the document, with `detail: { id, member, action, changed, source: 'agent' }`, and
    `bridge.acting` is true while its action runs, so a handler can tell an agent's change from a
    person's.
  - `agentTools(bridge)` returns the bridge as three tools, `polymorph_snapshot`,
    `polymorph_query` and `polymorph_act`, for an application's own agent.
    `registerWebMCP(bridge)` registers them with the browser's WebMCP API on
    `document.modelContext` or `navigator.modelContext` and returns the function that unregisters
    them. Where the API is absent it does nothing.

  **Registration.**

  `agentMember(handle)`, `agentFill(element, text)` and `agentPress(element)` are new exports of
  `@polymorph/engine` and of every foundation, with the types `AgentHandle`, `AgentAction`,
  `AgentArgumentType` and `AgentArgumentValues`. A member registers a handle while it is mounted.
  `useAgentMember(handle)` in `@polymorph/react` registers a React member on mount, removes it on
  unmount and calls the latest render's closures; `useAgentMember(handle, { unless })` registers
  nothing while `unless` is true. The engine and every foundation also export
  what several renderers share: `menuChoices`, `chooseMenuEntry`, `menubarChoices` and
  `chooseMenubarEntry`; `railDestinations`, `currentRailDestination` and `goToRailDestination`,
  which read an AppShell's destinations from its navigation in the document and press one, with
  the types `RailClasses` and `RailDestination`; `listItems`, `currentListItem` and
  `chooseListItem`, which read a List's items from its list in the document and press one, with
  the type `ListItemChoice`; `jsonTreeBranches`, `jsonTreeExpanded` and `setJsonTreeBranch`, which
  read a JsonTree's branches from its toggles by their JSON Pointer and press one, with the type
  `JsonTreeBranch`; `chartMarks`, `chartPosition`, `readChartPosition` and `chooseChartMark`,
  which read a window of at most `CHART_MARK_CAP` of a chart's marks through its reading, read and
  move the reading's position, and pick a mark as Enter does, with the types `ChartMarkChoice`,
  `ChartMarkReading` and `ChartMarkSource`; a
  Table's sortable headers and its sort
  (`tableSortColumns`, `tableSort`, `pressTableSort`); the notices of the toast store and an answer to
  one (`toastNotices`, `toastDetails`, `dismissToastNotice`, `actOnToastNotice`); and the readers of
  the text an agent sets on a date or duration field (`agentDate`, `agentDateTime`, `agentTime`,
  `agentMonth`, `agentDateRange`, `agentDuration`).

  A handle may give `withholds`, the element or elements whose registered members are not an
  agent's. The bridge lists, matches and runs none of them, the policy cannot list them, and the
  member is listed in their place. A member that holds a secret withholds its own element.

  A custom element of `@polymorph/elements-ui` renders its Solid member, so the member inside it
  registers too, and a page that builds the elements with a bundler creates a bridge as any
  application does. A page with no build loads the bridge with `loadAgentBridge`, which
  `polymorph.js` and `polymorph-all.js` export: it resolves to `@polymorph/engine/agent`, built with
  the elements so it reads the registry they write to, and `polymorph.js` fetches it as a chunk of
  its own on the first call.

  **Registering before the bridge loads.**

  `@polymorph/engine/webmcp` is a new entry point, an addition that changes no existing one, and
  holds none of the bridge. `registerWebMCPOnCall(load, options)` registers the three tools with the
  browser's WebMCP API at once, and on the first call of any of them calls `load`, a dynamic import
  of `@polymorph/engine/agent`, once, and creates the bridge with `options`. A load that fails
  resolves the call to `{ error: { code: 'failed', message } }`, and the next call loads again.
  `applyAgentSetting(value)` and `AGENT_ATTRIBUTE` (`data-agent`) do what a page's agent setting
  says: nothing without one, `on-call` as `registerWebMCPOnCall`, and `eager`, which loads the
  bridge at once; another value warns, and without a WebMCP API neither registers nor loads
  anything. `agentTools` and the new registration read one list of the tools' names, titles,
  descriptions, schemas and hints.

  One registration of the tools stands on a page at a time. While one does, a second
  `registerWebMCP`, a `registerWebMCPOnCall` or a page's setting registers nothing and warns in the
  console, where before the browser refused the second registration's names without a word.

  A page with no build states `<html data-agent="on-call">` or `data-agent="eager"` and writes no
  script: `polymorph.js` and `polymorph-all.js` read it as they load. `polymorph init --framework
elements` names the setting in the app's `AGENTS.md`, and its example page states none.

  **The members.**

  These members register, in every web vocabulary. Their props, markup and defaults are
  unchanged. The system card lists each one's actions and states.

  - Controls: Button, AvatarButton, ProviderButton, RecordButton, SplitButton, Link, Input,
    Textarea, SearchInput, NumberInput, PhoneInput, PasswordInput, OTPInput, TagInput, InlineEdit,
    ColorInput, Select, Combobox, MultiSelect, TreeSelect, Checkbox, CheckboxGroup, RadioGroup,
    ChoiceCard, SegmentedControl, ModeSwitch, Switch, Slider, Rating, Calendar, DatePicker,
    DateRangePicker, MonthInput, TimeInput, DurationInput, FileUpload and ImageEditor. A Button
    reads `pressed` as `aria-pressed` says it, and as `null` on a Button that is not a toggle, and
    `expanded` as `aria-expanded` says it, and as `null` on a Button that discloses nothing.
  - Overlays: Dialog, ConfirmDialog, Drawer, Popover, Lightbox, Tour, Menu, ContextMenu, Menubar,
    Command, Tabs and Toast. Toast registers on its viewport, which reads the notices on screen
    and dismisses one or runs its action through the toast store.
  - Structure: Accordion, Collapsible, Alert, Banner, Pagination, CursorPagination, Table,
    DataTable, Tree, Stepper, Carousel, FilterBar, SectionNav, TableOfContents, Breadcrumbs, List
    and AudioPlayer. A Table reads its own sortable headers, and its `sort` presses a header's
    control once, so its caller decides the order; the Table a DataTable draws registers nothing. A
    List reads the items that navigate or are picked from its list, with the current one, and its
    `choose` presses an item's link or button, so `onSelect`, `onNavigate` or the browser takes it
    as a person's press; an item that is only read is not a choice.
    A Card with `href` registers its stretched link, which an agent presses as a person clicks
    it, and ErrorSummary lists its errors and follows one to its field with `choose`, reading its
    links with List's `listItems`. A JsonTree reads its open branches and the branches a reader can
    see, each by the JSON Pointer of its value, and its `expand` and `collapse` press a branch's
    toggle.
  - Layout: SplitPane reads its divider's position in percent, as `aria-valuenow` reports it, and
    its `set` moves the divider within the bounds its floors give and commits, as a key press does.
  - Charts: AreaChart, BarChart, DonutChart, FunnelChart, Heatmap, Histogram, LineChart,
    RadarChart, ScatterChart and Treemap, while they have `onSelect`. `items` lists the marks the
    keys reach, labelled with what the live region says there, at most `CHART_MARK_CAP` of them:
    the whole positions around the reading position. `position`, which the figure shows as
    `data-position`, and `count` say where the reading is and how many positions the chart has,
    `read` moves the reading as Left and Right do, and `choose` moves it to a listed mark and
    activates it as Enter does, so `onSelect` receives a person's payload. A chart without
    `onSelect` registers nothing, and Sparkline, which takes none, never does.
  - Conversation: PromptInput, ChatThread, ToolCall, ReasoningDisclosure, AttachmentChip,
    ArtifactPane and ApprovalCard. AppShell registers too: an agent collapses and expands its rail,
    opens and closes its drawer below the breakpoint, reads the application's destinations from
    its navigation, with the current one, and goes to one by pressing its NavItem, so `onNavigate`
    or the browser takes it as a person's press.

  What an agent is not given:

  - A password and a one-time code are secret, and no action writes them. PasswordInput's reveal
    toggle is not an agent's.
  - No action confirms for a person. ConfirmDialog declares `cancel` only and withholds its
    confirm Button, its phrase field and the Dialog it draws. ApprovalCard declares no action and
    withholds its Buttons.
  - A Button with `tone="danger"`, and a `danger`-toned entry of a Menu, ContextMenu, Menubar or
    SplitButton, asks a person to confirm.
  - RecordButton lets an agent stop a recording and never start one. FileUpload lets an agent
    remove or retry a file and never add one. AudioPlayer and ImageEditor are read only.
  - CopyButton, Tooltip, HoverCard and FormField give an agent nothing, and each spec says why.
    Plan and ChatMessage are not registered, so they stay server components.
    Citation and SourceList are not registered either: each of their links opens a new tab,
    which an agent's press cannot open, and their words are on the page.
  - The Popover ColorInput draws for its picker registers nothing, and ColorInput withholds its
    panel, so an agent sees one ColorInput.

  A React member that passed `value` or `defaultValue` straight to its substrate now holds the
  value itself and keeps the substrate controlled, controlled when the prop is given, so an
  agent's action and a person's reach the same handler in both forms: Checkbox, Switch,
  RadioGroup, SegmentedControl, ChoiceCard, Select, Slider, Tabs, ReasoningDisclosure and
  ToolCall. A native `form.reset()` now resets a Checkbox row's state attribute too.

  **The tooling.**

  - `@polymorph/registry`: each member carries an `agent` field, the statements of its spec's
    `agent` fence, or `null` for a member agents cannot see. `@polymorph/registry/agent` exports
    the grammar, in which a `number` state reads `null` while the member holds none, as an `id`
    state does, and an action may say `presses <part>`, the part whose element it presses with the
    element's own click. The coverage law fails on a control or an overlay whose spec has no decided
    `## Agent` section, and the staleness law on a fence the code does not match.
  - `@polymorph/shells`: a description takes an `agent` block (`on` or `element`, `state`,
    `actions`, `secret`, `destructive`, `withholds`), which each renderer writes as a mount effect
    that registers the instance. A compound part may give the block instead, which registers under
    its member's name (Toast's viewport). A member that lends its identity reads the element the member it
    lends to hands back, as `borrowed`; the Solid foundation exports `BORROWED` and
    `BorrowedHolder`, and the Angular foundation `BORROWED`, `BorrowedHolder`, `handBack`,
    `borrowedHolder`, `lenderHolder` and `KEEPS_HOLDER`.
  - `@polymorph/conformance`: the runner executes every statement of an agent fence against every
    renderer, with a bridge installed; `agentConformanceLaw` holds a shell's fences, and
    `conformanceLaw` calls it. `WINDOW_SIZES` lists the fixture entries the runner mounts at a
    window size other than the default, through the harness's new `viewport`, so an action that
    exists only below a breakpoint is checked there.
  - `@polymorph/engine/testing` exports `agentRegistrations()`, every registered member's id, name
    and elements, withheld ones included.
  - `pnpm new:member` writes the `## Agent` section with a placeholder the coverage law refuses.

- 508275a: No chart draws an x-axis label past its own box. A label is centred on its tick, and the labels
  on a tick at either end of the plot were drawn half outside the chart: the last value label of a
  horizontal or diverging `BarChart`, the last x label of `LineChart`, `AreaChart`, `ScatterChart`
  and `Histogram`, and in a right-to-left document the first. A band label wider than the room
  beside its band did the same on `BarChart` and `Heatmap`. Such a label is now anchored at its end
  of the plot: its start sits on a tick at the plot's start and its end on a tick at the plot's
  end. Ticks, gridlines and marks do not move. The label beside an anchored one gives way when the
  two would come nearer than the gap that keeps two labels from reading as one. On an axis that
  drops whole labels to keep them apart (a band axis, `Histogram`'s edges) its tick is dropped with
  it. On a value or a time axis the tick and its gridline stay, and the tick draws no label.

  The engine's `AxisTick` has an optional `align` (`'start' | 'end'`), which the chart frame of
  every web framework renders as `data-align` on the tick, and the chart axis recipe anchors the
  label from it.

  Band labels thinned to fit no longer put the last label one band after the label before it, where
  the two touched or overlapped. The last label takes the place of the one before it instead.

- 73837b5: `MasterDetailPage` is a new page archetype: a list of items of one kind beside the detail of the
  selected one, for an inbox, a notifications page, an audit log or a file browser. It takes
  `title`, `description` and `actions` as PageHeader does, the `list` (a List, Table or Tree with its
  FilterBar and pagination, the selected item marked `current`) named by `listLabel`, the selected
  item's `detail`, an `emptyState` for the detail pane while nothing is selected, and `backLabel`
  and `onBack` for the way back on a phone. It fills AppShell's content region, as ConversationPage
  does, and the list and the detail scroll on their own. At or above a 48rem page the two sit side
  by side in a SplitPane; below it the page draws the list, or the detail under the way back, and
  `onBack` is where the application clears its selection. Focus moves only when the element that
  held it is no longer drawn. A page that draws the selected item under a table can move to it.

  The engine and every foundation export `masterDetailFocus`, `masterDetailHolds` and
  `MASTER_DETAIL_PART`, the focus rule every renderer's MasterDetailPage shares. The SwiftUI and
  Compose contracts gain `PMMasterDetailPageProps` and its rendering protocol, and both platforms
  draw the page: two panes from a 48rem page, and below it the list, or the detail under the way
  back. On iOS the way back is the page's own button and no system gesture. The elements vocabulary
  has it as `<poly-master-detail-page>`.

- 709d7b3: A `TableOfContents` marks a section that is drawn after the list without waiting for a scroll.
  `watchSections` now watches the document while an item's section is missing, and decides the
  current section again when it appears. Before, a list drawn ahead of its page's sections marked
  nothing until the reader scrolled, which is what a page of `<poly-table-of-contents>` and
  `<poly-heading id>` elements showed. A list whose sections are all in the document is unchanged.
  - @polymorph/theme@1.0.13

## 1.0.12

### Patch Changes

- 6d714a7: `clockTime(seconds, locale?)`, `spokenDuration(seconds, locale?)` and
  `pauseOtherPlayers(audio)` are new exports of the engine, and of every foundation, which
  re-exports the engine.

  `clockTime` writes a length as a media clock: `65` is `1:05`, and from an hour on the hours come
  first, `3725` is `1:02:05`. The digits are the locale's numerals. `spokenDuration` writes the
  same length in the locale's words, from `Intl`'s unit names joined as a list: `65` is
  `1 minute, 5 seconds` in English. Both drop the fraction of a second, and both read a value that
  is not a finite length above zero as zero.

  `pauseOtherPlayers` pauses every other AudioPlayer's recording in the document, in whatever
  framework it is drawn. Media the application plays itself is left alone. AudioPlayer calls it
  when it starts, so one recording plays at a time.

- 28aeda0: `BarChart` takes `lines`: series drawn as lines over the bars, on the bars' value axis and in
  their unit, such as a moving average of the bars' own measure that the app computes. Each line
  is LineChart's 2px stroke through the categories' centres, with a ringed point at every value,
  drawn over the bars and the annotation ink. A `null` breaks the line.

  The lines take the slots after the bars' and count toward the eight. They join the legend with a
  line key, the tooltip, the live region, the Up/Down walk after the bar series, `onSelect`, the
  table twin and the summary, all in the chart's `y.format`. `mode` stacks the bars only, and a
  line reads against the stack's total. A horizontal chart draws no lines and warns.

  A chart has one value axis. A second measure in another unit, such as a rate beside counts, is a
  second chart over the same rows (`docs/charts.md`). A constant target is still `baseline`.

  A chart without `lines` draws exactly what it drew before. The engine exports `barLinePoints`,
  the line's points over the band axis, and the `BarLine` and `BarLinePoint` types. The SwiftUI
  `PMBarChart` draws the lines with Swift Charts. Android has no chart rendering, as before.

- f918ed3: A chart label is no longer cut by the top edge of its plot.

  - A `LineChart` end label sits above its endpoint, and below it where the plot has no room above. Before, a series that ended at the top of its domain lost its end label: the plot cut it.
  - The label of a `line`, `band` or `point` annotation, and of a `baseline`, follows the same rule in `LineChart`, `AreaChart`, `BarChart` and `ScatterChart`. A band that reaches the top of the domain now carries its label inside the band.
  - End labels are still dropped together when two would collide. The collision is now decided between the labels' positions, so a label drawn below its endpoint that meets the next series' label drops the set.
  - `endLabelsFor` returns one more field on each label, `baseline`, the text's baseline in px. `y` is still the endpoint.

  Every web renderer draws these labels from the engine's model, so the change reaches React, Vue, Svelte, Solid and Angular.

- b209e98: `Countdown` is a new member in every web vocabulary: the time left until a moment, ticking each
  second, for a code that expires, a session that ends, or a retry or a resend that unlocks. It
  writes `4:59`, then `1:02:05` from an hour, in tabular figures and the locale's numerals, until
  `0:00`, and calls `onEnd` once when the moment is reached, or once after mount when the moment
  has already passed. It is not RelativeTime, which writes a moment as words and never refreshes.

  `Countdown` takes `until` (an ISO-8601 instant, not a number of seconds), `label` (what it counts
  to, the timer's accessible name), `onEnd`, `announce`, `locale` and `messages`. The timer is
  `role="timer"` and says the time in words, so a screen reader does not hear every second. With
  `announce`, a polite line says the time left at one minute and at ten seconds. The member holds
  no button: the control that waits for the end is the application's, enabled from `onEnd`.

  Every Countdown on a page shares one clock with one timer, which wakes on the second of each
  countdown's time left, waits only for an end while the document is hidden, and reads the time
  again when the document is shown. The engine exports what the members use: `countdownMoment`,
  `countdownLeft`, `countdownClock`, `countdownSpoken` and `followCountdown`.

  The SwiftUI and Compose renderings of `Countdown` are not written yet. `Countdown` is in both
  platforms' pending lists, and both contracts are generated.

- 51e8566: `diffLines(before, after)` and `diffRuns(rows, context)` are new exports of the engine, and of
  every foundation, which re-exports the engine.

  `diffLines` compares two texts line by line and returns one row for each line:
  `{ kind: 'same' | 'added' | 'removed', text, beforeLine?, afterLine? }`. A missing, `null` or
  empty text has no lines. `\r\n` ends a line as `\n` does, and a final line ending adds no empty
  line. The rows are a longest common subsequence of the lines, so the same texts always give the
  same rows. Within one change, the removed lines come before the added ones. The comparison
  between the lines the two texts start and end with is bounded: past `DIFF_LINES_LIMIT`
  (1,000,000) old lines × new lines, every old line there is removed and every new line added.

  `diffRuns` groups those rows for a reader. It keeps `context` unchanged lines beside each change
  (3 by default) and returns the rest as collapsed runs, each `{ key, collapsed, rows }`. A run
  collapses only when it hides two lines or more. `Infinity` collapses nothing.

  `Diff` draws both. An application that needs the rows for something else, such as a count of
  changed lines, calls them directly. The types are `DiffRow`, `DiffRowKind` and `DiffRun`.

- e708348: `DurationInput` is a new member in every web vocabulary: a field for a length of time, such as
  a session lifetime, a retention period or a timeout. It holds whole seconds and shows them as
  counts of days, hours, minutes or seconds, each a spinbutton with its unit's word beside it,
  so a reader sees "7 days" where a number field labelled "(seconds)" shows 604800.

  `value`, `defaultValue` and `onChange` are whole seconds, and `null` is the empty field.
  `onChange` reports committed values, as NumberInput's does: an arrow key commits at once, and
  typed digits commit when focus leaves the field or on Enter. `min` (0 by default) and `max`
  hold every commit, and the arrows stop at them. `units` chooses the counts, days, hours and
  minutes by default. The largest count shown has no ceiling, so 36 hours is lawful when hours
  are the largest. An arrow carries into the next count: one minute more than 59 minutes is an
  hour. A typed count stays under the next unit: 90 cannot be typed into the minutes while hours
  show. A value the counts cannot write exactly is drawn rounded to the smallest unit and kept
  as it was until the reader changes it. `name` posts whole seconds as a decimal string. The
  unit words, the digits and each count's name come from `Intl` in `locale`, and the one word
  the member writes itself, what an empty count says, is `messages.empty`. The label, the
  description and the error are FormField's.

  It is not TimeInput, which holds a time of day, and it has no presets: a screen that offers a
  few fixed lengths uses `Select` or `RadioGroup`.

  The arithmetic is new in the engine, and so in every foundation, which re-exports it:
  `durationKey` (what a key does in a count), `durationSegments` (the counts a draft draws),
  `durationDraft` (seconds as counts), `typeIntoDuration` and `commitDuration`, with the types
  `DurationUnit`, `DurationDraft`, `DurationFieldOptions`, `DurationSegment`, `DurationKey`,
  `DurationKeyResult` and `DurationMessages`.

  The SwiftUI and Compose renderings are not written yet. `DurationInput` is in both platforms'
  pending lists, and both contracts are generated.

- f69f55e: `followEnd(region, content, report)` and `jumpToEnd(region)` are new exports of the engine, and
  of every foundation, which re-exports the engine. `ChatThread` follows its newest turn with them
  in every web vocabulary, and `LogView` follows its newest line with them.

  `followEnd` keeps a scroll container at its end while the element inside it grows, for as long
  as the reader is at the end: within `FOLLOW_SLACK_PX` (24) of it. A reader who scrolls away is
  left where they scrolled. `report` receives `{ detached, overflowing }` once at the start and
  again each time either changes, and `overflowing` counts both axes. It returns the function that
  stops following. Without a container, without content or without `ResizeObserver` it does
  nothing. `jumpToEnd` moves the container to its end and follows again from that call, which is
  what a "Jump to latest" control does.

  `ChatThread`'s jump control now follows from the press, so a turn that grows in the frame
  before the browser reports the jump's scroll is followed too. A thread that is wider than its
  box is a tab stop, as a taller one already was.

- 766b5fd: `FunnelChart` is a new chart member in every web vocabulary: the count that survives each stage
  of an ordered process, such as a signup, a checkout or a ticket from opened to resolved. It
  takes `label` and `stages`, where a `FunnelStage` is `{ key, label, value }`, and the tier's
  `format`, `size`, `locale`, `tooltip`, `onSelect`, `loading` and `messages`.

  Each stage is one horizontal bar from the inline start, its length its value against the
  largest stage, with its label in a column before it and its value and share of the first stage
  after it. Between two bars it writes the share of the stage above that reached the stage below:
  "62% continued". Stages are drawn as given. A stage larger than the one before it dev-warns and
  is not clamped or reordered. A first stage of zero has no shares, and a stage of zero has no
  step after it. The tooltip, the live region and the table twin (stage, value, share,
  continued) state every number the plot has no room for. It is one series, so it has one colour
  and no legend.

  `funnelChartModel`, `funnelChartReadout` and `funnelChartSelection` are new exports of
  `@polymorph/engine/charts`, and of every foundation, which re-exports it, with the types
  `FunnelStage`, `FunnelChartInput`, `FunnelChartModel`, `FunnelPlot`, `FunnelBar` and
  `FunnelText`.

  `ChartMessages` has four new keys, with English defaults in `DEFAULT_CHART_MESSAGES`:
  `funnelSummary`, `stageColumn`, `continuedColumn` and `continued`. A host that spreads the
  defaults is unaffected. A host that writes its own whole catalog adds the four keys, because the
  catalog takes all keys or none.

  On iOS, `PMChartMessages` takes the same four, and `PMSpecDefault.chartMessages` gives their
  English. `FunnelChart` is native on iOS and its SwiftUI rendering is not written yet: it is in
  the pending list, and its contract is generated. Android marks it absent, with `Table`, as it
  does every chart member.

- 982e684: `Highlight` is a new member: the parts of a text that match a search, marked. It is phrasing
  content, so it sits inside a Text, a table cell or a description's detail and takes the font
  around it. The app passes `text` and either `query`, one term or several, matched as written and
  never as a pattern, with case folded by `locale`, or `ranges`, the `[start, end]` offsets its
  search engine returned, which take the query's place. Marks that overlap or touch are one mark,
  and a range is cut at the text's end. An app that printed its search engine's highlight data as
  JSON, because nothing drew it, passes it here.

  A mark is a `<mark>` in `warning.text` on `warning.subtle`, a pair the contrast law measures in
  every pairing, at the emphasis weight, so it is marked by more than colour. A screen reader reads
  the text once, as it is, and hears no mark.

  `highlightRuns(text, { query, ranges, locale })` is a new export of the engine, and of every
  foundation, which re-exports the engine. It returns the text as runs, `{ text, marked }`, which
  every framework's Highlight draws.

  The SwiftUI and Compose renderings are pending.

- 2ffb66b: `Menubar` is a new member in every web vocabulary: an application's command menus in one row, as
  a desktop application's File, Edit and View. It is for an editor, a canvas or a document tool
  whose commands are too many for one Menu. It is not navigation: a title never links.

  `Menubar` takes `label`, which names the bar, `menus`, each a `MenubarMenu` with a `label`, Menu's
  `entries` and an optional `disabled`, and `defaultOpen`, the title whose menu is open on mount.
  Each menu is Menu's panel with Menu's entries, and each entry reports through its own handler, as
  in Menu. The bar is one tab stop. ArrowRight and ArrowLeft move along the row in the reading
  direction and stop at the ends, Home and End go to the first and the last title, and a letter
  goes to the title that starts with it. ArrowDown, Enter and Space open a menu on its first entry
  and ArrowUp on its last. In an open menu, ArrowRight and ArrowLeft open the neighbour's menu.
  While a menu is open, the title a mouse moves onto opens its own. A long row scrolls inside its
  box. Below `30rem` the bar is one Menu behind one overflow Button named by `label`, each menu a
  group under its title. The member is absent on iOS and Android, where the substitute is Menu.

  The engine exports the model every framework's Menubar runs: `menubarStep`, `menubarStop`,
  `menubarOpens`, `menubarHandOff`, `menubarEntries`, `roveMenubar`, `menubarNeighbour` and
  `menubarEdge`, with their types. Each foundation re-exports them.

  In the Vue, Svelte, Solid and Angular vocabularies, a Menu's, a ContextMenu's and a SplitButton's
  submenu row now takes focus when the keys highlight it, as every other row does, and closing the
  submenu returns focus to its row when focus is still in the submenu, as Radix's submenu does.

- d9713d4: `monthDraft(value)`, `monthFieldValue(draft)`, `monthOutOfBounds(value, { min, max })` and
  `segmentValueText(segment, locale, empty)` are new exports of the engine, and of every
  foundation, which re-exports the engine. The first three read and write a month field's
  `YYYY-MM` text over the segmented field's draft, and compare it with its bounds. The last is what
  a segment says as its value: its text, a month's number and name (`7 – July`), or the caller's
  word for an empty segment.
- 49ab024: The React packages render on a server and run in Next.js's App Router, built by Turbopack or by webpack. `docs/consuming.md` has a section for a Next.js application, and `pnpm gate:next` builds one from the published builds as the last step of `pnpm gate`.

  - **Each module is built once.** `@polymorph/react-ui` no longer ships a second copy of its modules without their stylesheet imports under `dist/node/`, and its `exports` have no `node` condition. A built module imports its stylesheet through the package's `imports` map (`#stylesheet/controls/button.css`), which hands a bundler the stylesheet and Node an empty module. Before, Next.js resolved a client component by the `node` condition while it built its server and carried that copy to the browser. A page whose members only server components imported then shipped no member CSS, and a page could hold two copies of a member and of its context. Vitest, jsdom and a plain server render load the package as they did, with no configuration.
  - **An entry point has no side effect.** Each member's stylesheet module imports the base layer, and `Icon` imports its own stylesheet, so no entry point imports one and a bundler that follows a name to its module loads nothing else. No application needs to import `@polymorph/react/style.css`. The entry stays, and an application that imports it loads the same file once.
  - **Every state of every member renders on a server.** The presence components behind the overlays read the theme from the document during render, and `MultiSelect` read its list's elements. The presence components now render without motion on a server and for the hydration of that markup, and read the theme once mounted, and `MultiSelect` reads its list in an effect. `@polymorph/engine/motion` exports `stillMotionEnvironment`, the environment they render with, and `readMotionEnvironment` returns it where there is no document.
  - **A server component reads a compound member's parts.** `Tabs.Content`, `Table.Row` and Table's other parts, `Avatar.Group`, `SettingsRow.Group` and AppShell's parts were `undefined` in a server component, because the member attached them in a client module. Each of these members is now two modules: the member, which a server component can read, and its parts (`overlays/tabs-parts.tsx`), which carry `'use client'`. A vendored install receives the parts modules on `polymorph update`.
  - **A member reads an element a server component passed it.** A FormField's control, a Dialog's `trigger` and a SettingsRow's `control` arrive in a client member as a reference React may still be loading. Reading one threw in Next.js's development server, and could in production while a client module loaded. `@polymorph/react` exports `useSupplied`, which returns the element once it has loaded. A member of your own that reads or clones an element it is passed calls it first.

  A Next.js application that builds with webpack lists the vocabulary in `experimental.optimizePackageImports`. Without it the pages render correctly and each loads the whole vocabulary.

- b9e5208: `PhoneInput` is a new member in every web vocabulary: a phone number, entered as a country and
  a national number and reported as one E.164 string (`+442079460958`). It takes `value`,
  `defaultValue` and `onChange`, `defaultCountry` (ISO 3166-1 alpha-2), `countries` to restrict
  and order the list, `locale` for the country names, and Input's `size`, `disabled`,
  `readOnly`, `invalid`, `name` and `id`. FormField names, describes and marks it, as it does
  TimeInput. The words it writes itself are in `messages` (`country`, `showCountries`,
  `countriesShown`, `noCountry`), with English defaults.

  `onChange` reports commits, never drafts, as NumberInput does: the reader leaving the number or
  pressing Enter in it, choosing a country, or pasting a number written with its calling code. It
  reports the empty string while the national number has no digits. The national field keeps
  digits within the E.164 limit of fifteen, and one leading trunk zero is dropped in a region
  that dials one, so "020 7946 0958" in the United Kingdom is `+442079460958`. A pasted
  `+44 20 7946 0958` sets the country and the number. A calling code that several regions share
  keeps the field's country when it has the code, else takes the first of `countries` with it,
  else the code's main region. `name` serializes the E.164 value, and the number carries
  `autocomplete="tel-national"`.

  The country is a Combobox of every region's calling code and name, in `locale`, from
  `Intl.DisplayNames`; no flag is drawn. PhoneInput checks the form of a number only: whether it
  exists, and its length in its country, are the application's to check.

  `@polymorph/engine` exports the model every framework's PhoneInput calls: `phoneCallingCode`,
  `phoneCountries`, `phoneCountryOptions`, `phoneDefaultCountry`, `phoneDraft`, `phoneNational`,
  `phoneValue`, `splitPhone`, `readPhone`, `commitPhone`, `isPhoneValue` and
  `PHONE_MAX_DIGITS`. An application can call `splitPhone` and `phoneValue` to read and build an
  E.164 string the way the member does.

  The SwiftUI and Compose renderings are not written yet. `PhoneInput` is in both platforms'
  pending lists, and both contracts are generated.

- 3dc5f0f: `PromptInput` takes `triggers`, in every web vocabulary: characters that open a list of the app's
  suggestions, such as `@` for people and `/` for commands. A composer without `triggers` is
  unchanged.

  ```tsx
  <PromptInput
    label="Message"
    onSubmit={send}
    triggers={[
      {
        char: '@',
        label: 'People',
        options: people,
        onSelect: (person) => mention(person.id),
      },
      { char: '/', label: 'Commands', at: 'start', options: commands },
    ]}
  />
  ```

  A trigger is `{ char, label, options, at?, filter?, loading?, onQueryChange?, onSelect? }`, and
  an option `{ id, label, description?, icon?, insert? }`. The list opens while the caret is in a
  token: the character at the start of the prompt or after whitespace (`at: 'word'`, the default),
  or only as the prompt's first character (`at: 'start'`), followed by the query, which holds no
  whitespace. The member filters the options by the query as Combobox does; `filter: false` shows
  the app's own results, which it loads from `onQueryChange` while `loading` is set.

  The prompt stays plain text. Enter, Tab or a press picks the active option: the typed token is
  replaced by the option's `insert`, or by the character and the label (`@Ada Lovelace`), and a
  space, and the trigger's `onSelect` is called with the option. `insert: ''` removes the token and
  writes nothing, for a command the app runs at once. The composer reports picks only: an app that
  sends mentions checks, when the prompt is sent, which picked options' text is still in it.

  While the list is open, ArrowUp and ArrowDown move the active option. Enter does nothing while the
  trigger is `loading` with no option shown, and sends the prompt when nothing matches, as with the
  list closed. Escape closes the list and keeps the text; inside a Dialog the dialog stays open until
  the next Escape. Focus stays in the field, which carries
  `aria-autocomplete="list"`, `aria-haspopup="listbox"`, and, while the list is open,
  `aria-controls` and `aria-activedescendant`. A polite live region says how many options there
  are. `PromptInputMessages` gains three optional strings: `suggestions(count)`,
  `loadingSuggestions` and `noSuggestions`. The list opens above the composer, or below it when the
  viewport has more room below, at the composer's width at every width. It is drawn in the
  composer's root, so the composer's container must not clip it. The types are `PromptTrigger` and
  `PromptTriggerOption`.

  A composer focused on mount by `autoFocus` now has its caret at the end of its prompt in React,
  as it already had in the other vocabularies.

  `promptToken(text, caret, triggers)` and `promptPick(text, token, caret, insertion)` are new
  exports of the engine, and of every foundation, which re-exports the engine: the token the caret
  is in, and the text and caret a pick leaves. The types are `PromptToken` and
  `PromptTokenTrigger`.

  The SwiftUI and Compose contracts carry `triggers`, `PMPromptTrigger` and
  `PMPromptTriggerOption`, and neither rendering draws a list: an `@` or a `/` stays text in the
  prompt on iOS and Android.

- 9f8c97f: `rating` is a new icon role: one mark of a score. It draws lucide's `star`, and on Apple and
  Android platforms the `star` symbol. It shares the glyph with `favorite`, as `close` and
  `clear` share theirs: marking a thing to keep is not scoring it, and either can change glyph
  without the other. `IconRole` includes it and every foundation's `Icon` draws it. The icon
  rule no longer rewrites an import of the star glyph, because two roles draw it: it reports the
  import and names both. Rating draws it.
- 9f8c97f: `Rating` is a new member in every web vocabulary: a score out of a few marks, five stars by
  default, that a reader sets ("Rate this answer") or reads ("Average rating: 4.3 out of 5").

  Set, it is a radio group with one radio per mark, named for the value it sets ("3 stars").
  `value`, `defaultValue` and `onChange` are a whole number from 1 to `max`, and `null` for no
  rating. A press on the chosen mark clears it, unless the rating is required (`aria-required`,
  which FormField sets). The arrows move and choose, following the document's direction, Home
  and End choose the first and the last mark, and the arrows stop at the ends. `name` posts the
  value. Shown (`readOnly`), it is one image named by a sentence, and it draws any value to one
  decimal place, with the mark the fraction lands in part filled. `max` is 2 to 10, `size` is the
  marks' icon size, and `messages` with `locale` writes the marks' names and the sentence. Filled
  and empty marks differ in shape, a solid star against an outline.

  It is not RadioGroup, whose options are labelled rows, and not Meter, which measures against a
  limit. Thumbs up and down under a reply are two pressed Buttons.

  Its model is new in the engine, and so in every foundation, which re-exports it: `ratingModel`
  (the marks, their fills and names, and the shown sentence), `ratingPress` (the clear rule),
  `ratingStep` and `roveRating` (the keys), `ratingMax` and `RATING_DEFAULT_MAX`, with the types
  `RatingModel`, `RatingMark`, `RatingFill`, `RatingOptions`, `RatingWords` and
  `RatingKeyEvent`.

  The SwiftUI and Compose renderings are not written yet. `Rating` is in both platforms' pending
  lists, and both contracts are generated.

- 96daa65: `record` is a new icon role: start a recording of the reader's voice. It draws lucide's `mic`,
  and on Apple and Android platforms the `mic` symbol. `IconRole` includes it, every foundation's
  `Icon` draws it, and the icon rule's fix names it for an import of the microphone glyph.
  RecordButton draws it at rest.
- 3b0b47f: A selected table row can be read in a system with no hue. `plain`, and any system on the
  `neutral` or `zinc` palette, draws `selection.bg` as its ink, the colour of primary text. Table
  filled a selected row with it and left the cells their own colours, so the row's text, its links
  and the box of its checkbox could not be seen. DataTable's bulk bar had the same fill under its
  buttons.

  The selection family has two more roles, `selection.surface` and `selection.surfaceHover`
  (`--pm-selection-surface`, `--pm-selection-surface-hover`). They are the fill of a selected part
  that holds content of its own, and the contrast law holds `text.primary`, `text.secondary`,
  `text.muted` and `accent.text` on them, as on a background. With a hue they are the colours
  `selection.bg` and `selection.bgHover` already have, so nothing drawn changes. With none they are
  a neutral wash past the deepest background of the mode, two steps in light and one in dark, the
  same at rest and under the pointer. A law holds the wash a lightness step (ΔL ≥ 0.025) from every
  background, so a selected row can be told from a hovered one. The wash goes no deeper than the
  temperament's text can be read on, which leaves a `soft` and `tinted` system (`flint`,
  `glassmorphic`) one step from its hover fill on the `neutral` and `zinc` palettes in light mode.
  `selection.bg` stays the fill of a part that holds one label in `selection.text`: a
  calendar day, a nav item, a command.

  - Table's selected row, DataTable's bulk bar, List's current item and a chart's brushed range
    fill with the selected surface. The bulk bar's count takes `accent.text`. The SwiftUI and
    Compose Table, DataTable and LineChart do the same, and their cells no longer switch to
    `selection.text`.
  - Selected text (`::selection`) takes `selection.text` on `selection.bg`. Before, it kept its own
    colour, which is the fill's colour in a system with no hue. In a system with a hue, selected
    text is now drawn in the selection's text colour.
  - Because the new fills bear text, the engine moves `text.secondary` where it would fall under
    its floor on them. On the `neutral` and `zinc` palettes in light mode it is darker by two or
    three hundredths of lightness in `flint`, `glassmorphic`, `harbor`, `journal`, `pastel`, `pop`,
    `press` and `terminal`. In `journal` it is darker by one hundredth on every other palette in
    light mode. In dark mode `text.secondary` and `text.muted` are lighter by one or two hundredths
    on `neutral` and `zinc` in `flint`, `glassmorphic` and `journal`. `plain`, `desktop`, `dew` and
    `pebble` keep every text colour on every palette.
  - A native theme written by `pnpm emit:native` or `polymorph emit` has two more colours. Emit it
    again with this release: `PMColors` takes `selectionSurface` and `selectionSurfaceHover` on
    SwiftUI, Compose and Dart.

  A recipe that fills with `--pm-selection-bg` must set `--pm-selection-text` in the same rule. A
  law reads every recipe for it.

- 0936316: `TableOfContents` is a new member in every web vocabulary: the list of links to the sections of
  one long page ("On this page"), with the section the reader is in marked. It takes `label` (the
  landmark's name, drawn above the list), `items` (`{ id, label, level? }`, where `id` is the id of
  the section's element in the document and `level: 2` draws a subsection one step in, in a list
  inside its section's item) and `onCurrentChange`, called with the current section's id or
  `null`. Each item is a real `<a href="#id">`; the current one carries `aria-current="location"`
  and the selection treatment SectionNav gives its current item.

  The current section is the last one whose top has reached a line a quarter of the way down the
  page that scrolls around the sections, or the last section when the page is scrolled to its end.
  A click marks its item at once, holds the mark while the browser scrolls to the section, and
  moves focus to the section, which takes `tabindex="-1"` only while it has focus. An item whose
  section is not in the document is drawn and never marked. The member does not scroll and does
  not stay in view on its own: the page's CSS owns `scroll-behavior`, and the app places the list.

  It is not SectionNav, whose items are pages the router marks.

  `watchSections(owner, ids, report)` and `jumpToSection(owner, id, event)` are new exports of the
  engine, and of every foundation, which re-exports the engine, with `SECTION_LINE` (0.25), the
  line's place as a fraction of the page's height. Every framework's TableOfContents follows the
  page with them.

  The SwiftUI and Compose renderings are not written yet. `TableOfContents` is in both platforms'
  pending lists, and both contracts are generated, with the item's shape.

- b88e331: The theme is readable as data. `readThemeValues(element?)` in `@polymorph/engine` returns what
  an element resolves a pairing's tokens to, as the values a JavaScript API takes: a colour role
  as `#rrggbb` (or `rgba()` when translucent) and as channels, a space step, a radius and a control
  height in pixels, a type step, a font slot, a duration in milliseconds, the colour mode the
  element is drawn in and the document's reading direction. A reading is a snapshot: it keeps each
  value, the mode and the direction as it first read them. An element that is not in the document
  reads as the document root.

  `watchTheme(listener)` calls back when the system, palette, mode, density, motion temperament,
  contrast preference or direction changes, when an element enters or leaves an inverse tone, and
  when a pairing's sheet is installed, installed again or removed. A tone or a mode that a member
  writes for its own variant does not call back. `themeVersion()` grows with each call back and
  when `watchTheme` takes its first listener, so a store that keeps a reading knows when to take
  another. `UNTHEMED_VALUES` is the reading a server render gets: every colour the empty string and
  every number 0.

  Each foundation wraps these as `useThemeValues`: a hook in React, a `ShallowRef` in Vue, a
  `current` getter in Svelte, an accessor in Solid and a signal in Angular. It is for another
  library's component that cannot be styled through CSS, such as a map, a canvas grid or a code
  editor, inside a `<ThirdParty>` boundary (`docs/rules.md`). A value is read where the framework
  renders or in an effect. In React, Vue and Solid the render that hydrates a server's markup gets
  the server's empty values, and the component gets the document's once it has hydrated. React's
  hook takes a ref, reads the ref's element after each commit of the component, and renders the
  component again when the element is another one. Svelte's `current` is a new reading each time it
  is read outside an effect. Outside a component, Vue's follows the theme in an effect scope and
  Solid's under a root.

  `@polymorph/engine/runtime` also exports `cssVarName` and `MORE_CONTRAST_QUERY`. Nothing is
  renamed or removed.

- 00bce31: `Tour` is a new member in every web vocabulary: a short walk through the parts of a page, one
  step at a time, that a reader goes through once and can leave at any step. It takes `steps`,
  where a `TourStep` is `{ id, target?, title, body, side? }`. A step names the part it points at
  by the `name` of a `Tour.Target`, which the application puts around that part and which adds no
  box (`display: contents`). A step with no `target`, or whose target is not drawn when it opens,
  is drawn centred.

  The application opens the tour (`open`, `defaultOpen`) and records that it was seen: the member
  stores nothing, and `onEnd(reason)` says why the reader ended it, `finished` from the last
  step's Done or `dismissed` from Escape or the close control. The step is `step`, `defaultStep`
  and `onStepChange`. The words it writes itself are in `messages` (`next`, `previous`, `done`,
  `close`, `position`), with English defaults.

  Each step's panel is a modal dialog, named by the step's title and described by its body and
  its position ("Step 2 of 3"). Focus moves to the panel when each step opens and returns to where
  it was when the tour ends. The rest of the page is hidden from assistive technology and takes no
  presses, and the target is cut out of the scrim. The page keeps its scroll: the target is
  scrolled into view when its step opens, and the panel and the cut-out follow it.

  The engine, and every foundation, which re-exports it, has five new exports for it:
  `tourTarget(name)` finds a step's target, `tourTargetRect(element)` measures the boxes inside
  it, `revealTourTarget(element)` scrolls it into view, `tourViewport()` is the window's size, and
  `tourPlacement(target, box, viewport, side)` places a panel beside a rectangle and inside the
  window. The types are `TourPlacement`, `TourRect`, `TourSide` and `TourSize`, and the attribute
  a target carries is `TOUR_TARGET_ATTRIBUTE`.

- 59658db: `Treemap` is a new chart member in every web vocabulary: parts of a whole as rectangles that
  tile the plot, each with an area proportional to its value, such as storage by kind or tickets
  by team and channel. It takes `label` and `items`, where a `TreemapItem` is
  `{ key, label, value, children? }`, and the tier's `format`, `size`, `locale`, `tooltip`,
  `onSelect`, `loading` and `messages`.

  The layout is squarified, largest first from the inline start, and the same items and size
  always give the same tiles. An item with `children` is a group, drawn as the sum of its
  children; two levels are drawn, and deeper items are summed into the second with a dev
  warning. With groups, each group takes a chart slot and its items its colour, with a legend of
  the groups and a wider gap between them; with one level every tile is one colour. An item with
  no positive value takes no area: the twin lists it and the summary counts it. A tile shows its
  label and value on a plate of the surface colour, and only where both fit; the tooltip, the
  live region and the twin name every item.

  `squarify`, `treemapModel`, `treemapReadout` and `treemapSelection` are new exports of
  `@polymorph/engine/charts`, and of every foundation, which re-exports it, with the types
  `TreemapItem`, `TreemapInput`, `TreemapModel`, `TreemapPlot`, `TreemapTile`, `TreemapPlate`,
  `TreemapLeaf` and `TreemapRect`.

  `ChartMessages` has three new keys, with English defaults in `DEFAULT_CHART_MESSAGES`:
  `treemapSummary`, `groupColumn` and `itemColumn`. A host that spreads the defaults is
  unaffected. A host that writes its own whole catalog adds the three keys.

  On iOS, `PMChartMessages` takes the same three, and `PMSpecDefault.chartMessages` gives their
  English. `Treemap` is adapted on iOS, drawn with SwiftUI shapes because Swift Charts has no mark
  that tiles a box by area; its rendering is not written yet, so it is in the pending list, and
  its contract is generated. Android marks it absent, with `Table`, as it does every chart member.

- 4902f58: The colour mode is readable and followable. `readMode()` in `@polymorph/engine/runtime` (and the
  engine's root) returns `{ preference, mode }`: the preference, `light`, `dark` or `system`, and
  the mode it resolves to. It returns the same object until one of the two changes.
  `watchMode(listener)` calls back after each `setMode`, from any caller, and each time the
  operating system's mode changes while `system` is applied. `SERVER_MODE` is the reading a server
  render gets, `system` and `light`, because a server stores no preference.

  Each foundation wraps these as `useMode`: a hook in React, a `ShallowRef` in Vue, a `current`
  getter in Svelte, an accessor in Solid and a signal in Angular. An application's Menu or command
  palette reads the preference from it to mark the current choice, and sets the mode with
  `setMode`, which every foundation already re-exports. In React, Vue and Solid the render that
  hydrates a server's markup gets `SERVER_MODE`, and the component reads the document once it has
  hydrated.

  `getModePreference()` now returns the preference the last `setMode` applied to the document, and
  the stored one before any call. It used to read storage each time, so it answered `system` where
  storage refuses writes, and another tab's choice where one had stored it, while the document wore
  something else. `teardownTheme()` also forgets the applied preference. Nothing is renamed or
  removed.
  - @polymorph/theme@1.0.12

## 1.0.10

### Patch Changes

- 7019d6f: Focus returns where it should in Safari and Firefox on the Vue, Svelte, Solid and Angular members, as it already did on the React ones.

  - A Dialog returns focus to the control whose press opened it. Before, it returned focus to where focus was before the press, which is nowhere in Safari, where a press leaves a button unfocused.
  - A ContextMenu opened by a press on a focused button returns focus to that button in Safari. Before, focus was lost when the menu closed, because Safari takes focus off a button on `mousedown`.
  - A Popover, Menu, DatePicker or DateRangePicker that closes within a frame of opening keeps focus on its trigger. Before, the focus the overlay gives its panel could arrive after the close and be lost with the panel.

- cb0d0a3: Members follow a right-to-left document. With `dir="rtl"` on `<html>` or `<body>`, every member built on Radix or Zag now takes that direction: its root says `dir="rtl"`, and the arrow keys, a Slider's track, a submenu's side and a Tabs strip turn with the page. Before, those members wrote `dir="ltr"` on their root and ran left to right inside a right-to-left page. A member already on the page follows a change to the attribute. There is no new prop, and a left-to-right page renders as it did.

  Each foundation exports `useDirection`, which returns the document's direction and keeps it current, and `@polymorph/engine` exports `readDirection` and `watchDirection` beneath it.

  The page-transition indicator's right-to-left rule now reads `dir` instead of `:dir()`, which the published build's minifier had rewritten as a list of languages.
  - @polymorph/theme@1.0.10

## 1.0.9

### Patch Changes

- @polymorph/theme@1.0.9

## 1.0.8

### Patch Changes

- 820c836: Every package now carries the release's version, and the release tag is `v` and that version.
  Until this release each package kept its own number, so one release installed the engine at one
  version, the foundations at another and the tag named a third. From this release on, pin every
  `@polymorph/*` package you install at the same version, and check the native packages out at the
  tag of that version.

  This package's version jumps to the release's number. The jump carries no change of its own: the
  versions it skips were never published.

- e1c80b3: A horizontal `Tabs` list wider than its container now scrolls inside it instead of running past it. There is no new prop, and a list that fits looks as it did.

  - An edge with more tabs beyond it fades out, and an edge with nothing beyond it does not. A browser without scroll-driven animations shows a thin scrollbar instead.
  - The current tab is scrolled inside the list when the list is laid out, when its box changes size and when the value changes. Only the list scrolls, never the page. The move for a new value is smooth unless the motion temperament is `none` or the reader asked for reduced motion.
  - A tab that takes keyboard focus is scrolled into view, clear of the fade, and its focus ring is not clipped.
  - The indicator stays under its tab while the list is scrolled. In React it now also follows a `value` the caller changes without a press.

  Remove any workaround that sets `overflow` on the tablist, such as a `Bespoke` zone around the member. The baseline rule is now drawn by the root, not by the list's border, so a stylesheet that restyled that border no longer reaches it.

  `@polymorph/engine` exports `revealInline`, which every framework's `Tabs` calls, and each foundation re-exports it. A vendored `Tabs` gets the scrolling, the fade and the focus room from the recipe alone, and the scroll to the current tab after `polymorph update`.

- Updated dependencies [820c836]
  - @polymorph/theme@1.0.8

## 1.0.6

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

- Updated dependencies [22f607b]
  - @polymorph/theme@1.0.1

## 1.0.5

### Patch Changes

- 1b900d8: CursorPagination has a "Load more" form, and RelativeTime writes the moment itself as well as the distance from now.

  **`CursorPagination mode="append"` is "Load more".** It draws one `outline` Button, "Load more", that calls `onNext`; the app adds the window it fetches below the ones on screen. While `pending` the Button is busy and ignores presses. When `hasNext` turns false after a press, the list has run out: the Button leaves and an end line says "No more to load" through a status region, so a screen reader hears it. The form remembers that it asked for a window and does not read `hasPrevious`, so pass your query library's flags as they are. A list with no next window that the reader has not paged renders nothing, as one window does in the default form. `position` is what is on screen in your words ("50 shown"). In a DataTable, set the pager's `pending` while the next rows load, not the table's `loading`, which replaces the rows with skeletons. A hand-built "Load more" can be replaced with `<CursorPagination mode="append" hasPrevious={false} hasNext={hasNextPage} pending={isFetchingNextPage} onNext={fetchNextPage} />`; a list started again under a new query takes a new pager (`key={query}`).

  In React the props are a union on `mode`: the default form still requires `onPrevious`, so every pager written before stays valid, and the append form takes none, because it has no previous direction. In Vue, Svelte, Solid and Angular `onPrevious` is an optional event, and the default form warns in development when `hasPrevious` has no `onPrevious`.

  `CursorPaginationMessages` takes two optional words, `more` and `end`; an app that localizes the pager passes them, and the append form warns in development when `messages` leaves them out. Every web framework's CursorPagination takes `mode`, and so do `PMCursorPagination` on iOS and Android.

  The Svelte foundation's `Held` takes `presses`, and the Angular foundation exports `pressOnce`: a states fixture entry presses a control once it is in the document, as the append form's "the list ran out" entry presses "Load more". An app has no use for either.

  `@polymorph/recipes`' `structure/cursor-pagination.module.css` lays `.pagination` out as a column (`display: inline-flex; flex-direction: column`), so the append form's end line takes a line of its own under the row; the default form's one row looks as it did. It adds `.end`, the end line, in the position's type and colour. A vendored CursorPagination takes both with the recipe.

  **`RelativeTime mode="absolute"` and `mode="both"`.** `absolute` writes the moment with `Intl.DateTimeFormat` in the member's `locale`: the medium date and the short time ("Aug 4, 2026, 2:05 PM"), or with `format="long"` the long date. An instant is written in the time zone of whatever renders the member: the reader's in a browser, the server's under server rendering or in a React server component. An app that renders on a server and must show the reader's zone renders the absolute forms in the browser, from a client component once it has mounted. A calendar date (`2026-08-04`) is the date alone, the same day everywhere. `both` writes the moment and the distance joined by `messages.both`, by default the moment, then the distance in parentheses ("Aug 4, 2026, 2:05 PM (2h ago)"); a localized app passes `messages={{ both: (moment, distance) => … }}` from its catalog, so its locale orders and punctuates the two. The default stays `relative`. Replace a hand-formatted timestamp in JSX with the member, which also writes the moment in `dateTime`.

  **`relativeTimePhrase` takes `mode` and `messages`.** `relativeTimePhrase(value, { locale, numeric, format, mode, messages })` from `@polymorph/engine`, which every foundation re-exports, returns the text RelativeTime renders for those props, or `null` for a value that is not a moment. Use it where a member takes app-formatted text, such as Timeline's `time`, so the words match RelativeTime's ([design/components/relative-time.md](../design/components/relative-time.md)).

  **On iOS and Android**, `PMRelativeTimeProps` gains `messages`, the same `both`. **On Android**, `PMRelativeTimeWords` gains `absolute(moment, long, locale)`, which an app implements to write the moment with the platform's formatter in the reader's zone. Without it the member writes Material 3's medium date and an instant's 24-hour time in UTC, said as UTC, because the member module reaches no time zone. The words are `PMStrings.relativeUtc`, a default only Android's `PMStrings` declares, so iOS's string catalog does not carry it; an app translates it through `LocalPMStrings`.

- 1b900d8: A palette can state its brand's exact accent and focus colours, a system can choose how a focused field and an unfilled Button look, and a palette can name the palette a reader who asks for more contrast gets. Each was a stylesheet an application wrote by hand; each is now a field in the system or palette document, held by the laws that hold a derived value.

  **Pins.** A palette document takes `pins`: exact colours per mode for `accent.bg`, `accent.bgHover`, `accent.bgActive`, `accent.contrast`, `border.focus` and `border.focusSolid`. Each is an opaque `#rrggbb`; `border.focus` may also be `rgb(r g b / a)`. The stylesheet carries a pin as stated, an unpinned `accent.contrast` is chosen against a pinned fill, and the contrast law never moves a pin. Admission refuses a pin that fails its floor, with the measured value and the pin named: a label under Lc 60 on a pinned fill, or a pinned focus colour that does not stand out. Move an application's `--pm-accent-*` and `--pm-border-focus*` declarations into the palette's `pins` and delete them.

  **A focus floor.** `border.focus` (composited) and `border.focusSolid` must now separate from every text-bearing background by ΔL 0.08 (`FOCUS_MIN_DELTA_L`), in every pairing. Every house pairing already does. A guest palette whose derived focus colours fall short is repaired like any other role; a pinned one is refused.

  **Two system choices.** `overrides.focus.field: "border"` draws a focused field's focus inside its edge, at the system's focus width, in `border.focusSolid`, over the field's seat shadow, instead of the ring around it; an invalid field keeps the ring. `overrides.hover.unfilled: "none"` gives `outline` and `ghost` Buttons no wash under the pointer; the press and a toggle's on state keep theirs. Both are emitted as flags (`--pm-focus-field`, `--pm-hover-unfilled`) that `@polymorph/recipes`' focus convention and Button recipe read, so every web framework's members follow them with no member change. Delete application CSS that replaced field focus rings or removed outline and ghost hover backgrounds, and set the choice in the system file. The SwiftUI and Compose members do not read either choice, because no native theme has a field for them.

  **More contrast.** A palette document takes `moreContrast`, the name of another palette. Admitted with it (`admitTheme({ system, palette, moreContrast })`, or by listing both palettes in `polymorphTheme`), the pairing's stylesheet carries the partner's colours under `@media (prefers-contrast: more), (forced-colors: active)`, so the switch follows the reader's setting before first paint with no script. `polymorphTheme` fails the build when a palette names a partner that is not in `palettes`, and `admitTheme` refuses a palette that names a partner it is not given, with a `schema` fault. `polymorph theme validate|emit` reads the partner from a third path or from the file named for it beside the palette; a vendored install installs the partner with the palette, and the registry's palette entry names it; the MCP's `save_theme` reads it from the `palettes` directory it saves into, so save the partner first. An app that emits its own catalogue passes `moreContrastOf(system, palette, palettes)` to `emitThemeCSS`. A second system and a hand-mapped palette for high contrast can be replaced by one partner palette. The partner reaches the web only: the token document a native app reads names no partner, and no SwiftUI or Compose member reads the platform's contrast setting. An iOS app that wants it loads a second token document, admitted with the partner palette, and installs it while `colorSchemeContrast` is `.increased` (`docs/native.md`).

  **The base type size stays 16px.** A system document's `overrides.type.base` is refused with its reason: the 16px base is the text-entry floor that stops iOS zooming the page on focus. A steeper `type.ratio` gives smaller `sm` and `xs` steps.

  **Admission reports a hairline in ΔL.** A failing border, underline or focus pairing now reads `reached ΔL 0.031, floor is 0.04` rather than an Lc measured against a floor of 0.

- 1b900d8: A toast tells its owner when it leaves, its tone sets how long it stays, a success notice leaves on its own, and the registry publishes Toast as each framework ships it.

  **`onDismiss` on a toast.** `toast()` takes `onDismiss`, called once when the toast leaves for a reason other than its owner's: the reader dismissed it, its time ran out, `toast.dismiss` closed it, or newer toasts evicted it. Removing a toast and updating it in place do not call it. Every framework's `toast()` takes it, because every foundation's store is the engine's. A declared Toast in Vue, Svelte, Solid and Angular emits `dismiss` (`@dismiss`, `onDismiss`, `(dismiss)`), and `PMToast` on iOS and Android calls `onDismiss` when its card leaves by its close button, a swipe, the escape gesture or its time.

  **A toast takes its lifetime from its tone.** The store every web framework shares gives a toast whose call sets neither `retained` nor `durationMs` its tone's lifetime. A `danger` or `warning` toast is retained and pinned: it stays until it is dismissed or removed, and newer toasts do not evict it. A `success`, `info` or `neutral` toast leaves after `TOAST_DEFAULT_DURATION_MS` and may be evicted, as every toast did before. So `toast.danger(…)`, `toast.warning(…)` and `toast.promise`'s error face now stay until the reader dismisses them; a call that wants the old five seconds passes `durationMs: TOAST_DEFAULT_DURATION_MS`. A call that sets either option keeps what it sets. `ToastNotice` and a declared `Toast` in Vue, Svelte, Solid and Angular follow the same rule, so a `danger` or `warning` notice stays until it is resolved or dismissed, as every notice did before, and a `success`, `info` or `neutral` notice now leaves on its own. A screen that kept a success notice on screen with a button whose only job was to dismiss it can delete the button. `ToastNotice` also takes `onDismiss`, so a screen can clear the state that renders a notice once the notice has left; unmounting a notice does not call it. A notice that must stay whatever its tone takes `dismissible={false}`. `PMToast` on iOS and Android takes the same lifetime from its tone when its props set neither `retained` nor `durationMs`: a native danger or warning toast now stays until it is dismissed, and one that should leave passes `durationMs: 5000`.

  **A notice with nowhere to show warns in development.** A `ToastNotice` rendered while no `ToastHost` or `Toaster` is mounted logs a warning naming it, because nothing draws its toast. A declared `Toast` in Vue, Svelte, Solid and Angular logs the same warning when no `Toast.Viewport` is in the document once it has mounted. The usual cause is an error boundary whose fallback renders outside the viewport: mount `ToastHost`, or `Toast.Viewport`, outside the boundary.

  **The registry and the system card publish Toast's real API and every compound part.** Each component carries `parts`, every compound part its export carries with the part's props (`AppShell.NavItem`, `AppShell.NavGroup`, `AppShell.UserCard`, `Dashboard.Panel`, `Avatar.Group`, `Table.Head`, `Table.Body` and `Table.Foot` among them, which the card left out), and `exports`, the member's other callable exports (Toast's `toast`, `ToastHost`, `ToastNotice` and `ToastViewportTarget`; Tooltip's `TooltipProvider`; FormField's `ToastFormField`). The React card lists Toast as `toast()` with its options and shorthands beside the components a screen mounts, rather than as a `<Toast>` with props; another framework's card lists the parts its shell ships, `Toast.Viewport` included. Toast's purpose reads "Notifications that report the outcome of an action" in place of "The toast viewport". A card rendered for `ios` or `android` lists a member's props and the parts its native contract carries, and none of React's exports: SwiftUI's and Compose's Toast is a member whose props are the options.

  **The spec-staleness law reads every compound part.** `@polymorph/rules/spec-api` compares each part a member's export carries with its spec, reading the parts with `compoundParts`, the function the registry's `parts` come from, in place of the hand list `COMPOUND_PARTS`, which is removed. A part's props table goes in `## API` under a `Component` column, or under a heading with the part's name (`## AppShell.NavItem`).

## 1.0.4

### Patch Changes

- 700e130: `@polymorph/core` is split, and its framework-free half is `@polymorph/engine`, published as `@metamorph-labs/polymorph-engine`. It holds the theme engine with its laws and emitters, the conventions, the icon roles, the motion engine (`./motion`), the runtime (`./runtime`), the Vite plugin (`./vite`, `./vite-env`) and `./testing`. It has no React in it, so every web framework's foundation imports it: `@polymorph/react`, `@polymorph/vue`, `@polymorph/svelte`, `@polymorph/solid` and `@polymorph/angular` each re-export it.

  **To upgrade**, install `@polymorph/engine` in place of `@polymorph/core`, and import `@polymorph/engine/vite`, `/vite-env`, `/runtime` and `/testing` where you imported them from `@polymorph/core`. A React application installs `@polymorph/react` too, which re-exports everything the engine's root does. The ESLint and Stylelint entries are in `@polymorph/rules`.

  **What the engine holds that every framework's members share**, so a React member and a Vue member make the same decision from the same function:

  - At the root: the layout conventions (`spacingAttrs`, `LayoutPatch`, `SpacingProps`), `fitTextarea`, `modalFocusTarget`, `avatarTone` and `initialsOf`, `paginationWindow` with `PAGINATION_ELLIPSIS`, `TOOLTIP_DELAY_MS` with `TOOLTIP_SKIP_DELAY_MS`; the file gate and size format (`gateFiles`, `formatBytes`, `FileRejection`, `FileRejectionReason`); RelativeTime's phrase (`relativeTimePhrase`); ColorInput's rest value (`COLOR_INPUT_REST`); the brand marks' data (`BRAND_MARKS`, `BRAND_DRAWINGS`, `isBrandName`); the toast store (`createToastStore`, `TOAST_DEFAULT_DURATION_MS`, `TOAST_MAX_VISIBLE`, `TOAST_TONE_ICON`); and the segmented date and time field's model (`fieldSegments`, `stepSegment`, `typeIntoSegment`, `eraseSegment`, `timeDraft`, `timeOfDraft`, `timeFieldValue`, `dateFieldDraft`, `dateFieldValue`, `calendarDateOf`, `dateOutOfBounds`, and the `DateFieldValue` and `DateBounds` types).
  - The date and time values every framework's date fields take and report, `Time`, `CalendarDate` and `CalendarDateTime`, re-exported from `@internationalized/date`.
  - The focus and key handling a Zag machine leaves to its renderer (`roveRadio`, `followHighlight`, `returnFocus`), an overlay's trigger anchor (`syncTriggerAnchor`, `anchorFocusReturns`, the rule for when focus goes back to the trigger as its overlay closes, and `anchorProps`, which takes an optional `FocusHandlerNames` for the way a framework spells the `focusin` and `focusout` handlers) and `devWarning`.
  - On subpaths of their own, so an application that imports the engine for its theme does not load them: `@polymorph/engine/qr` (the QR encoder: `qrSymbol`, `qrPath`, `encodeQr`), `@polymorph/engine/markdown` (the Markdown parser: `parseMarkdown`, `parseInlines`, `safeHref`, `inlineText`, and the heading-level and caret decisions) and `@polymorph/engine/charts`.

  **The chart engine** is `@polymorph/engine/charts`: the chart grammar's types (`ChartSeries`, `ChartDatum`, `ChartXAxis`, `ValueFormat`, `ChartMessages`, `DEFAULT_CHART_MESSAGES` and the rest), the scales over `d3-scale` and `d3-array`, the marks' paths over `d3-shape` (`linePath`, `areaPath`, `ringArcs`, `sparklineGeometry`), formatting, the cartesian, grid and polar geometry, the readout and table-twin text, the annotation layers, each chart member's model (`barChartModel`, `barChartReadout`, `barChartSelection`, and the same three for every chart member), and the state machines of the chart frame's interaction: `observeBox` and `measureBox` (the plot's layout box, so a chart inside an overlay that enters scaled is laid out at its full size), `createReading`, `createBrush`, `createSyncMember` (the `syncId` registry, which skips a member whose element has left the document), `syncValueAt` and `syncIndexOf`, `readChartCap` and `createWarningLog`, which logs a warning once while it stays. The engine depends on `d3-scale`, `d3-array`, `d3-shape` and `@internationalized/date`; an application's bundle carries the d3 packages only when it imports a chart.

  **Tokens for every platform.**

  - Each pairing's stylesheet declares `--pm-hit-target`: the smallest area a pointer or a finger has to hit, 24px at every density (WCAG 2.5.8). A pressable element smaller than that extends its hit area to at least it and keeps its drawn size.
  - `emitTokenDocument(resolved, { platform })` and `emitTokenDocumentJSON` give a resolved pairing as plain JSON for an emitter that is not CSS: every reference resolved, every value structured (lengths with their unit, colours as channels, shadows and gradients as layers and stops, springs with their exact damping ratio), and keys that are the stylesheet's token paths. `TOKEN_DOCUMENT_FORMAT`, `TOKEN_DOCUMENT_SCHEMA` (zod) and `tokenDocumentJsonSchema()` describe it, and the document's types are exported beside it. `PLATFORMS` and `PLATFORM_FLOORS` name the platforms (`web`, `ios`, `android`, `dart`) and their floors. A platform's minimum is a hit area, so the document raises the hit target to it (44 on iOS, 48 on Android and in Flutter) and records each raise in `floor.raised`; control heights keep the density's values on every platform.
  - `emitSwift(resolved)` writes a pairing as Swift source: one `PMTheme` value for the `PolymorphTokens` library in `platforms/ios`. Lengths are points, colours are dynamic (light and dark, resolved by the environment's colour scheme), motion is seconds, curve control points and spring parameters. `emitSwiftFiles(resolved[])` writes a set of pairings and a `Catalogue.swift` listing them, which declares `PMTheme.default`. `swiftMember`, `swiftThemeName` and `swiftFileName` expose the naming rules.
  - `emitKotlin(resolved)` and `emitDart(resolved)` write the same pairing as framework-free Kotlin (`platforms/android/tokens`) and Dart (`platforms/dart`, with no Flutter dependency). Both share one tree, so they differ only in literals; `nativeName` and `nativePairingNames` expose the naming rules they share with Swift. `emitKotlin` names a pairing's icon sizes `PMIconScale`, as `emitSwift` does, because `PMIcon` is the Icon member in the SwiftUI and Compose vocabularies. `pnpm emit:native` writes every native package's committed sources, and a freshness law fails when a committed file differs from a fresh emission.

  **Fixes.** Each pairing's stylesheet declares the inset classes (`--pm-inset-*`), the halos (`--pm-glow-*`) and the shell surfaces (`--pm-shell-*`) again on every density and mode scope inside it, so a `DensityScope` or a nested `[data-mode]` resolves them against its own spacing and colours; they kept the outer scope's values. A page texture that is the same in both modes is declared once, in the pairing's own block.

## 1.0.3

### Patch Changes

- de7af02: Add the `ai` tier — the conversation vocabulary for AI products — and the `ConversationPage` archetype.

  New members in `@polymorph/ui`: `ChatThread`, `ChatMessage`, `PromptInput`, `AttachmentChip`, `StreamingText`, `Markdown`, `ToolCall`, `ApprovalCard`, `Citation`, `SourceList`, `ReasoningDisclosure`, `ArtifactPane`, and the `ConversationPage` archetype. `docs/conversation.md` is the tier's model; every member has a spec under `design/components/`.

  New icon roles in `@polymorph/core`: `send`, `stop`, `attach`, `helpful`, `unhelpful`, `reasoning`, `cite`, `artifact`. New motion bindings: `chat.message`, `streaming.pending`, `toolcall.status`. `StateName` gains `streaming` and `detached`.

  Additive only: no existing export, prop or token changes.

## 1.0.2

### Patch Changes

- 9ad1cfe: Themes compile at build time, and what an application ships is smaller.

  **Build-time theming.** `@polymorph/core/vite` exports `polymorphTheme`, a Vite plugin (`vite`
  `>=6`, an optional peer) that admits your systems and palettes when the application builds — a
  law fault fails the build, with the law's own sentence — and serves them as CSS. Each system with
  its own default palette goes into the main stylesheet; every other pairing compiles to its own
  small sheet. `@polymorph/core/runtime` is the theme runtime without the engine (`setSystem`,
  `setPalette`, `setMode`, `hydrateTheme`, `PREPAINT_SCRIPT`, `DATA_ATTRS` and the rest), and
  `@polymorph/core/vite-env` types the virtual module. To move an application from runtime
  admission:

  1. Add the plugin to `vite.config.ts`:
     `polymorphTheme({ systems: ['design/system.json'], palettes: ['design/palette.json'] })`.
  2. Replace the `admitTheme(...)` and `installThemeCSS(...)` calls at your entry with
     `import 'virtual:polymorph/theme'`, which imports the stylesheet and the pairings' fonts and
     applies the stored choice.
  3. Drop any pre-paint script you inline yourself: the plugin inlines `PREPAINT_SCRIPT` and writes
     the default `data-system` and `data-palette` on `<html>`.
  4. Import the setters from `@polymorph/core/runtime`, and before switching to a pairing that is
     not a system's own default, `await ensurePairing(system, palette)` from
     `virtual:polymorph/theme`.
  5. Reference the types once from a `.d.ts`: `/// <reference types="@polymorph/core/vite-env" />`.

  `admitTheme` and `installThemeCSS` are unchanged and remain the way to install a theme known only
  at run time, such as one per tenant; that path ships the theme engine to the browser.

  **Motion runs on the Web Animations API.** `@polymorph/core/motion` no longer depends on the
  `motion` package: springs are simulated and played as `linear()` easings, every animation starts
  from the value on screen, and an interrupted spring keeps its velocity. The exports and props are
  the same, so nothing in your code changes.

  **Icons are drawn from glyph data.** `@polymorph/core` depends on `lucide` (glyph data only) in
  place of `lucide-react`, and draws each glyph's SVG itself. `Icon`'s props are the same.

  **Vendored themes are compiled at install time.** `polymorph add theme:…` and `palette:…` write
  `themes/theme.css`, and for every other pairing `themes/pairings/<system>--<palette>.css` with a
  small loader module beside it. `themes/index.ts` uses only `@polymorph/core/runtime`, and its
  `ensurePairing()` now returns a Promise: await it before `setSystem` or `setPalette`. Run
  `polymorph update` once to regenerate an existing install, and again after editing a vendored
  system or palette JSON. The output works with any bundler.

  **Measured** by `pnpm size` (gzipped JavaScript, theme compiled at build time): React alone
  57.5 kB; a `Button` 63.7 kB; a `ListPage` with a `Table` 73.1 kB; a `Dialog` 83.8 kB — each with
  4.5–6.1 kB of CSS. Admitting a theme in the browser costs 49.4 kB of JavaScript on its own.

## 1.0.1

### Patch Changes

- 9b7ea37: The published declarations no longer import files the package does not ship.
  `icon/roles.d.ts` and `motion/values.d.ts` imported `design/icons.json` and
  `design/motion/motion.json`, so a consumer typechecking with `skipLibCheck: false` got TS2307
  and TS2677, and `IconRole`, `DurationClass` and the other motion names widened to
  `string | number | symbol` — an invented icon role stopped being a type error. They are closed
  unions now, with nothing to change in your code.

## 1.0.0

The first versioned release. Earlier history is in git.
