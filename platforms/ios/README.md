# Polymorph for iOS

One Swift package with two libraries, for SwiftUI apps on iOS 17 and macOS 14 or later:

- **`PolymorphTokens`**: the house pairings' tokens as Swift values. Each pairing is one
  `PMTheme`: every colour role (light and dark), the type steps, radii, shadows, the three
  densities, the four motion temperaments, and the pairing's metadata. The values come from the
  same theme engine as the web stylesheet, so a native screen and a web screen on the same
  pairing make the same decisions.
- **`PolymorphUI`**: the vocabulary's members drawn with SwiftUI, built on `PolymorphTokens`.
  Each member keeps its web name with a `PM` prefix (`PMBadge`), takes its spec's props as one
  generated value (`PMBadgeProps`), and reads every value from the theme. Every member with a
  file in `Sources/PolymorphUI` is written against the same contracts.

```swift
import PolymorphTokens
import SwiftUI

struct SaveButton: View {
  let theme = PMTheme.plain_neutral

  var body: some View {
    let density = theme.defaultDensity
    Text("Save")
      .pmTextStyle(theme.text.md)
      .foregroundStyle(theme.colors.accentContrast.color)
      .padding(.horizontal, density.space.s4)
      .frame(minHeight: density.controlHeight.md)
      .background(theme.colors.accentBg.color, in: .rect(cornerRadius: theme.radius.control))
      // The hit area, not the drawn height: at least 44 points whatever the density.
      .frame(minWidth: density.hitTarget, minHeight: density.hitTarget)
      .contentShape(.rect)
  }
}
```

A colour's `color` resolves by the colour scheme of the environment it is drawn in, so the same
value serves light and dark mode. `theme.preferredColorScheme` is the system's default mode, for
`.preferredColorScheme(_:)`: the mode of a reader who has not chosen one, as the web opens a
first visit. It is `nil` for a system whose `defaultMode` is `system`, which follows the device:
every house pairing but `terminal_petrol`, which is `.dark`.

With `PolymorphUI`, an app installs one pairing at its root and composes members, which read it
from the environment. A member takes its props as arguments, its words first and its content as
a view builder, last, as SwiftUI's own views do:

```swift
import PolymorphTokens
import PolymorphUI
import SwiftUI

struct TicketStatus: View {
  let status: String
  let note: String

  var body: some View {
    PMStack(gap: .s2) {
      PMBadge(status, icon: .time)
      PMText(note, size: .sm, tone: .secondary)
    }
  }
}

// At the app's root:
TicketStatus(status: "Waiting").pmTheme(.terminal_petrol)
```

A view under no `.pmTheme(_:)` renders under `PMTheme.default`, the web's default pairing: the
system `design/defaults.json` names, with its default palette.

## Adding it to an app

An app adds the package by the repository's URL, at a release tag. SwiftPM reads a URL
dependency from the repository's root, so the root `Package.swift` declares the same two libraries
over the sources in this directory, and the red rules' two plugins over `Lint`. SwiftPM names a URL
dependency after the repository, so the package is `polymorph`.

```swift
// Package.swift
dependencies: [.package(url: "https://github.com/metamorph-labs/polymorph", from: "1.0.18")],
targets: [
  .target(
    name: "App",
    dependencies: [
      .product(name: "PolymorphTokens", package: "polymorph"),
      .product(name: "PolymorphUI", package: "polymorph"),
    ]
  )
]
```

In Xcode, choose **File › Add Package Dependencies…**, enter the repository's URL and pick a
version rule. The tags before `v1.0.18` have no `Package.swift` at the root.

An app that holds a checkout of the repository, or a git submodule of it, can depend on this
directory by path instead: `.package(path: "../polymorph/platforms/ios")`, or **Add Local…** in
Xcode. SwiftPM names a path dependency after its directory, so that package is `ios`.

The red rules for the app's own Swift are a build tool plugin: add
`plugins: [.plugin(name: "PolymorphLint", package: "polymorph")]` to the app's target, or the
plugin under the target's **Run Build Tool Plug-ins** in Xcode, and each build reports what the
code decides that the vocabulary owns. `swift package polymorph-lint --inventory` lists the
declared exceptions. `Lint/` holds the tool, the plugins and their tests, in a `Package.swift` of
their own ([docs/native.md](../../docs/native.md#the-red-rules-on-ios-and-android)).

An app that offers Sign in with Apple (ProviderButton's `apple`, wired with `pmAppleSignIn`) adds
the Sign in with Apple capability to its target and turns it on for its App ID. The member cannot
check that the capability is there, because iOS gives an app no public way to read its own
entitlements while it runs, so the button is live whenever `pmAppleSignIn` is set, and without the
capability a press shows no sheet and Apple's flow fails at once
([provider-button.md](../../design/components/provider-button.md#apple-on-ios-only)).

This directory's `Package.swift` also holds the tests and the Relay example, which
`pnpm gate:ios` builds. A law (`packages/native/src/swift-package.test.ts`) holds the two
manifests' platforms, libraries and library targets to each other.

## Starting an app

`Starter/` is the smallest app built from the members, and the one a new app starts from:

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --platform ios --id com.yourcompany.myapp
```

writes it into `my-app` as `MyApp` (`--name` names it otherwise), with the bundle identifier, and
Polymorph named by URL at the release of the command line, whose starter it is
([docs/tooling.md](../../docs/tooling.md#init)). AppShell is
its frame, with two destinations on the system's tab bar: Home, a ListPage whose rows each push a
DetailPage onto the shell's navigation stack, and Settings, a SettingsPage that changes the pairing
and the mode. Home is emitted from `Screens/home.json` by `emit.sh`; the other two pages are
written by hand. It has one unit test and one UI test, and nothing else: no network, no stored
data and no assets but a placeholder icon.

It is a package and a project:

- `Package.swift` holds the app's code as the library `StarterKit` and its test, and applies
  `PolymorphLint` to the library. `swift test` in the directory runs the test on a Mac.
- `Starter.xcodeproj` holds the app target, whose one source is the `@main` entry in `App/`, and
  the UI test target. Its one package is the starter's own, so the app reaches Polymorph through
  `StarterKit`.

An app bundle and a UI test target need a project, because SwiftPM builds neither. The rest is a
package because its tests then run without a simulator. Polymorph is named in one line of
`Package.swift`, by its path in this repository. The app `init` writes names the release by URL
in that line instead, and carries its own name in place of `Starter` (in `StarterKit`,
`StarterApp`, `StarterRoot`, the project, its targets and scheme) and its own bundle identifier in
place of `dev.polymorph.starter`.

A launch can open a screen under a pairing, with every page held in one load state, so each state
can be seen in an app that has nothing to fail:

```sh
xcrun simctl launch booted dev.polymorph.starter -screen settings -pairing terminal/petrol -state failed
```

`-screen` is `home`, `item` (Home with its first row's page pushed) or `settings`; `-pairing` is a
catalogue pairing as `system/palette`; `-state` is `loading`, `empty` or `failed`. The UI test
launches each screen this way and keeps a screenshot of it in its results.

`pnpm gate:ios` builds the starter's package and runs its unit test on macOS,
`scripts/ios-starter.mjs` builds the app and runs its UI test on an iPhone simulator, and
`packages/cli/starter-ios.test.ts` builds the app `init` writes from it, renamed, and reads its
project with `xcodebuild -list`.
`pnpm emit:examples --check` holds `HomeView.swift` to its spec, and the red rules' tests
(`ExamplesTests`) hold the starter's Swift to no finding and no declared exception.

## What is in it

### `PolymorphTokens`

| Path | |
| --- | --- |
| `Sources/PolymorphTokens/PMTheme.swift` | The types, written by hand, and the readers: `font`, `weight` and `lineSpacing` on a type step, `linear` on a gradient, `curve` and `animation(duration:)` on an easing, `spring` and `animation` on a spring, `pmTextStyle` and `pmShadow` on a view. |
| `Sources/PolymorphTokens/Generated/` | One file per pairing and `Catalogue.swift` (`PMTheme.catalogue`, `PMTheme.default`, `PMTheme.named(system:palette:)`). Generated by `pnpm emit:native`; never edit them. |
| `Sources/PolymorphTokens/PMTheme+TokenDocument.swift` | `PMTheme(tokenDocument:)`: decodes a `polymorph-tokens/1` document emitted for iOS into the same value the generated statics hold, so a tenant theme admitted at run time renders without the engine. Refuses another format or platform, a document that does not list the page texture as unsupported, an alpha with more than four decimals, and a hit target under the floor the document declares (which may not be under 44 points). |
| `Tests/PolymorphTokensTests/` | Every pairing in the catalogue: the hit target at least 44 points and control heights the density's at every density, every dynamic colour resolving to its channels in both schemes, the readers agreeing with the values. The loader test decodes every catalogue pairing's document and compares it with its static; `Examples/` holds generated statics for the engine's quiet example and its probe, and `Tests/fixtures/token-documents.mjs` emits the documents the test reads (it needs `node`) and writes the statics (`--write-statics`). |

The catalogue holds each system with its default palette, the same set the web stylesheet loads
eagerly.

### `PolymorphUI`

| Path | |
| --- | --- |
| `Sources/PolymorphUI/PolymorphUI.swift` | The foundation, written by hand: what every member and the harness share. `PMContent` (a child view), `PMControlSize`, the `\.pmTheme` environment value and `.pmTheme(_:)`, `.pmMember(_:_:)` (a member's identity on its root, the web's `data-member`), `PMStateEntry` and `PMStates` (a states fixture), `PMLoadStatus` (the four load states a page archetype draws), the catalogue types, `PMIconView`, the one way a member draws an icon, `Text.pmIcon`, an icon as a run of text, `PMBrandIcons` with `\.pmBrandIcons` and `.pmBrandIcons(_:filled:)` (a brand's own drawings, which the gateway draws in place of the roles' SF Symbols; [docs/native.md](../../docs/native.md#a-brands-own-icons)), the hit target (its outset form, which takes no room in a row, and its region form, `pmHitRegion`, which reaches past a part's drawn box while the layout keeps the box), focus ring and press feedback, `PMSpecDefault` (the defaults a spec names that are values rather than text, and the chart tier's and ImageEditor's messages) with the `PMStrings` defaults that choose among or join generated ones, the field context and the focus request an ErrorSummary link makes (`PMFieldFocusRequest`), `PMRule` (the one-point hairline), the inset shadow, tabular figures, a type step set in another face (`set(in:)`, the mono face for code), and the two values the contracts type by hand: `PMJSONValue` (the web's `unknown`, any JSON value, its object keys in order, and RichTextContent's document and an entity's marks, which cross as the JSON an app stored) and `PMFile` (the web's `File`: a file's URL, name, size and media type). It also holds the values that are data rather than theme: `PMHexColor` (a ColorInput's hex as a colour and back) and `PMBrandMark` (the providers' marks in their published colours, drawn by `PMSVGShape` from `Generated/Brands.swift`). The token and literal laws leave it out: it is where the platform meets the tokens. |
| `Sources/PolymorphUI/PolymorphUI+<Topic>.swift` | The foundation's further files: drawing parts several members share. `+Controls` (the field box, the embedded button, the tap that opens a choosing field from anywhere in its hit area, a text field's text kept to its `maxLength`, the text field's keyboard and its name, a row-labelled control's label, the spinning glyph, a sortable header's glyph, a file's size as text, the pasteboard, the disclosure's trigger and region, a field's error row, FormField's and InlineEdit's), `+Choices` (the field that opens a list, Select's trigger, which TreeSelect's wears too, the wrapping chip row, the chip, the option row, whose recipe Menu's rows wear too, and the option list, whose rows scroll lazily under its search field, and Rating's model), `+Dates` (calendar dates as moments and back, a month as `YYYY-MM` text, a picker as a wheel, the hour picker, the month grid, Countdown's time), `+Durations` (DurationInput's arithmetic, the engine's, and the words Foundation's duration formatter writes a count with), `+Phones` (PhoneInput's model, the engine's, over the calling codes `Generated/Phones.swift` holds, and the country list Foundation names), `+Files` (the file gate FileUpload and PromptInput share, and the drop they both take files through, which import UniformTypeIdentifiers), `+Layout` (the layout members' spacing, the collapse, a row child that takes the row's height, a mark at least square, what a horizontal scroll view shows at rest), `+Overlays` (an overlay's trigger and surface, the anchored panel and the presentation that is a popover on iPad and a sheet on iPhone, the part of a presented panel that scrolls and reports how far its content reaches past it, a content-high sheet's capped detent and a sheet's width, Menu's rows), `+Pages` (the page archetypes' column, panel, failed Alert and Skeleton rows, the body of two regions, the pending ribbon and arrival), `+Structure` (a step's or an event's round mark, a text link, a live announcement), `+Prose` (the streaming caret, the quote rule, a type step as one run's font), `+Highlight` (Highlight's runs, the engine's `highlightRuns`), `+Diff` (Diff's line diff and runs, the engine's `diffLines` and `diffRuns`, and the glyphs the member draws), `+Follow` (the follow ChatThread and LogView share, the engine's `followEnd`), `+Tools` (the turning chevron of a disclosure or a choosing field, the washed row), `+Chat` (the thread's context for its turns, the thread and bubble measures, a glyph seated on a line), `+Charts` (the chart members' shared parts: a row's cells, the series' paint from the chart roles, the one formatter, d3's tick, nice and bin arithmetic, the stacks, the frame and its three states, the legend, the readout, the table twin, the axes, the annotations, the reading position and the audio graph, the polar geometry, a text's estimated width and the labels that fit, the funnel's shares, steps and fitting (`PMFunnel`), and the treemap's tiling (`PMSquarify`, `PMTreemapTiling`); the one further file that imports Charts), `+Fixtures` (what the states fixtures share: sample records, the iPad windows a wide form is laid out in, scaled to the canvas in the renders and at its own width in a horizontal scroll view on iOS, a phone's screen height, the most of a long list VirtualList draws at rest, and the boxes a filling member is given). Every law but conformance holds them. |
| `Sources/PolymorphUI/Generated/Contracts.swift` | `PMIconRole`, every icon role with its `systemName`, the SF Symbol from the role's `ios` in `design/icons.json`. Then, for every member the iOS platform map marks native or adapted: `PM<Member>Props`, one field per prop of its spec, an enum per literal-union prop (one `PM<Member>Appearance` of the lawful cells for a member with a variant × tone grid), and `PM<Member>Rendering`, the protocol the member's view conforms to. |
| `Sources/PolymorphUI/Generated/Members.swift` | For every member and part with a view, an initialiser per way its props are written that takes them as arguments: a member's words first and unlabelled (`PMHeading("Inbox")`), each content slot a view builder, `children` the trailing one (`PMStack(gap: .s4) { … }`), and Text, Alert, Banner and Collapsible their words as a string too (`PMText("Saved", tone: .secondary)`). Each calls the `props:` initialiser, which the screen emitter writes. |
| `Sources/PolymorphUI/Generated/Unsupported.swift` | Every prop whose TypeScript type the mapping cannot express, as an opaque `PMUnsupported<Member><Prop>` with the type and the reason (`PMUnsupported.props`). The field keeps its place in the props, so the gap shows where a member would use it. |
| `Sources/PolymorphUI/Generated/Catalogue.swift`, `Fixtures.swift` | Every member with its iOS status (`PMCatalogue.members`), and every states fixture the member files declare (`PMFixtures.all`). |
| `Sources/PolymorphUI/Generated/Strings.swift`, `Recipes.swift`, `Brands.swift`, `Phones.swift`, `Emoji.swift` | The decisions made elsewhere that the members read: `PMStrings`, every default a spec names for text, in English, from `packages/native/src/strings.ts`, each looked up through `String(localized:comment:)` in the app's main bundle, so an app translates them in its own string catalog; `PMRecipe`, the numbers the recipes write (measures in `space.10` steps, breakpoints in points, a sheet's height as a fraction of the window, an opacity, a scale) and the few a web member's source or the chart engine writes (SplitPane's steps, ConversationPage's split, a chart marker's radius), from `packages/native/src/recipes.ts`; each provider's brand mark, the engine's `BRAND_DRAWINGS` path for path; PhoneInput's calling codes, the engine's table read through its own lookups (`packages/native/src/phones.ts`); and EmojiPicker's default categories, the engine's table (`packages/native/src/emoji.ts`). |
| `Sources/PolymorphUI/<Member>.swift` | One member, written by hand: `PM<Member>`, conforming to `PM<Member>Rendering`, and `<Member>States`, its states fixture. `Badge.swift` is the template. A native or adapted member without a file here is listed in `packages/native/src/pending.ts`, and what a member cannot do on iOS that its contract asks is in `PLATFORM_GAPS` there, with the reason. A member reads every field of its contract, or `packages/native/src/undrawn.ts` names the field under `ios` with the reason. |
| `Tests/PolymorphUITests/` | The harness. It renders every fixture entry under the default pairing in light mode and a dark-mode pairing (`RenderingTests`, PNGs in `.snapshots/`, gitignored), reads each root's identity and promises from the accessibility tree and holds every text field, date picker, menu picker and colour well a member hosts to a name (`IdentityTests`), checks the catalogue, the lawful grid and that every icon role's SF Symbol exists (`ContractTests`), hosts members in a window, presses, types into, clicks and sends keys to them, and reads back what they report and expose (`BehaviourTests`), and, on an iOS simulator only, audits each entry for accessibility (`AccessibilityAuditTests`): every element labelled (a hosted UIKit control's label is published only in an app, so `IdentityTests` holds those on macOS), a 44-point hit region on everything a person acts on (a text field's is the box its member takes its tap in, and a control UIKit hosts that takes its taps over less is recorded rather than counted as a defect), and nothing outside the window that no scroll view holds, at the default and the largest text size. The harness decides whether the members draw their scroll views (`Harness.scene`'s `scrolls`), so a fixture never turns scrolling off itself. |

Everything in `Generated/` is written by `pnpm native:contracts` from the registry, so a prop's
Swift name and type are the spec's; never edit it. The laws in `packages/native/src/laws.test.ts`
hold every member file to tokens for every value (no number multiplies a theme length, and no
measure is a hand-typed constant), to no literal user-facing text, to a short list of imports, and
to the shape above, and the foundation's files to all but the shape. A foundation file hand-types
a measure only in its geometry (`PMGeometry`), the defaults a spec names (`PMSpecDefault`) and the
sizes its fixtures lay members out in (`PMFixtureWindow`, `PMFixtureSpan`).

### Adding a member

[docs/verification.md](../../docs/verification.md) has the steps under "The iOS gate", with Badge
as the worked example: read the member's generated props, write `<Member>.swift` with its view
and its states fixture, remove it from the pending list if it is listed there, run
`pnpm native:contracts`, then `pnpm gate:ios`, and look at the renders.

## Names and units

- Lengths are points. A type size is the step's rem × 16 at the default text size; tracking is
  in points. `pmTextStyle` scales the size, the tracking and the line spacing with Dynamic Type,
  by the factor its text style scales by (body text for a text step, the largest title for a
  display step), the fallback system font included, and splits each line's extra height above
  and below it, as CSS's half-leading does, so a run of text is the step's line box per line.
  The line spacing is measured against the font that is drawn: the family when it is
  installed, the system font in the fallback design otherwise.
- Durations are seconds. Easings are cubic Bézier control points; springs are stiffness, damping
  and mass.
- A token is its path below its group, camelCased: `accent.bgHover` is `colors.accentBgHover`. A
  name that would start with a digit takes its group's name in front, or `s` on the space
  ladder: `chart.1` is `chart.chart1`, `text.2xl` is `text.text2xl`, `space.0` is `space.s0`
  (`space[0]` reads the same value).
- `default` is a Swift keyword, so the default spring is `spring.base`.
- A prop that takes a space step is a `PMSpaceStep` (`.s4`), however many members take one, and
  `space[step]` reads its length.
- The icon sizes and strokes are `theme.icon`, a `PMIconScale`; `PMIcon` is the vocabulary
  member `Icon` in `PolymorphUI`. `PolymorphUI` declares no name `PolymorphTokens` does, so a
  file can import both.
- A member is `PM` + its name, because SwiftUI already declares `Button`, `Text` and `Menu`, and
  its props are `PM<Member>Props`. An event's DOM event parameter is left out, because a native
  member has none to pass, and every closure is `@MainActor`, as a screen's actions are:
  `Button`'s `onClick` is `@MainActor () -> Void`.
- The hit target is 44 points at every density, Apple's minimum. It is a hit area, not a height:
  control heights are the density's, as on the web, so compact and comfortable still differ on a
  phone. A member shorter than `hitTarget` extends its hit area to it with `.contentShape` over a
  frame of at least that size, and keeps its drawn height. The area is on the part that takes
  the touch (a button, a segment, the colour well, the slider's drag), because a hit area on a
  container does not widen its children's; a field also opens on a tap anywhere in its area.
  Where the recipe keeps a smaller drawn box in the layout (an embedded button, a choosing field's
  opening button, a thumb, a link in a line), `pmHitRegion` lays the part out at its drawn size
  (the recipe's, or the part's own where it is larger, as wrapped text at the largest text sizes
  is) and centres a hit area of at least the target on it, past the edges the layout keeps, so the
  element VoiceOver's touch exploration finds is the hit target and the neighbours stay put. A
  UIKit view SwiftUI hosts (a text field, the compact date picker, a menu picker's button, the
  bar's buttons) is the size UIKit gives it: SwiftUI does not size it to a frame, so a text
  field's element is its text line inside the field's 44-point hit area. A text field names itself
  with `pmEntryName`, because SwiftUI speaks a field's title as its name on iOS and publishes none
  on macOS.

## What is not here

- The page texture (`texture.page`): no native toolkit draws the stylesheet's SVG noise tile. It
  is listed in `PMTheme.unsupported`.
- An inverse-tone table. On the web, `[data-tone="inverse"]` swaps the colour and chart roles
  alone; gradients, glows, shell surfaces and the glass surface keep the outer scope's value. A
  subtree under `.environment(\.colorScheme, …)` set to the other scheme swaps every dynamic
  value, those four included, so a view that draws the web's inverse tone resolves the colour
  and chart roles with `resolved(in:)` in the opposite scheme instead. The token document's
  `inverse` table lists them.
- `pmShadow` draws outer layers with SwiftUI's `shadow`, which has no spread and no inset; those
  values are in each `PMShadowLayer` for a view that draws them itself.
- A 44-point hit region for a control UIKit hosts that takes its own taps: the compact date
  picker, a menu picker's button, a colour well and Apple's Sign in with Apple button. UIKit sizes
  each as it does in every SwiftUI app and delivers its taps over the area it hit-tests to it,
  which no member's area widens. The simulator audit records each one whose area is under 44
  points on an axis, and `ios.system` in `scripts/native-audits/thresholds.json` holds the count.
  They stay as they are by decision: a picker that behaved otherwise would differ from the same
  control in every other SwiftUI app. The number falls only when UIKit takes such a control's taps
  over 44 points. It rises only for a new fixture state that hosts such a control, named here. The
  run records them in these states: DatePicker's "filled", "open — the month grid, the value
  chosen", "clearable", "out of range — past maxValue, invalid", "a refused date — invalid", "hour
  — the hour on its own beside the date" (the date picker and the hour's menu button) and
  "datetime — the time beside the date" and "disabled", TimeInput's "filled", "hour granularity"
  (the hour's menu button) and "disabled", and ProviderButton's "apple — Apple's own button, on
  iOS only", each at the default text size, where UIKit takes the control's taps over less than 44
  points of height. A disabled control takes no taps, so it is measured by its bounds.

A text field's VoiceOver element is its editable line (`UITextField`, the multi-line text view),
as in any SwiftUI app, while the member's box takes the tap. The simulator audit holds the box,
which every text-entry member publishes, to 44 points, and finds no text field short of it.

## Working on it

From the repository root:

- `pnpm emit:native --target swift` rewrites `Sources/PolymorphTokens/Generated/`, and
  `pnpm emit:native --check` reports any file that is out of date. The freshness law
  (`packages/theme/src/native.test.ts`) fails when a generated file, or an example static in
  `Tests/PolymorphTokensTests/Examples/`, differs from what the engine emits.
  `packages/theme/src/swift-build.test.ts` runs, when `xcrun swift` exists, `swift build`,
  `swift test --filter PolymorphTokensTests`, and a type check of the token sources with the
  engine's probe pairing for macOS and the iOS Simulator.
- `pnpm native:contracts` rewrites `Sources/PolymorphUI/Generated/`, and `--check` reports a
  stale file.
- `pnpm gate:ios` checks `PolymorphUI` end to end: the contracts and the emitted examples are
  current, the laws hold, both libraries and the Relay example (`Examples/Relay`, described in
  [docs/native.md](../../docs/native.md)) build and test on macOS, and the package type-checks for
  the iOS Simulator, with the accessibility audit when a simulator runtime is installed. It builds
  and tests the starter too ("Starting an app", above). It needs
  Xcode; the audit needs an iOS simulator runtime (`xcodebuild -downloadPlatform iOS`, 8.5 GB for
  iOS 26.5), runs on an iPhone simulator of the device type and runtime the thresholds were
  measured on (the newest runtime when that one is not installed, which it says), and fails when
  it finds more defects, or records more system controls, than
  `scripts/native-audits/thresholds.json` allows ([docs/verification.md](../../docs/verification.md),
  "The simulator audit").

From this directory, `swift build` and `swift test` build and test both libraries.

[docs/theming.md](../../docs/theming.md) describes the token document the values are read from,
and [docs/native.md](../../docs/native.md) the screen contract the members are written against.
