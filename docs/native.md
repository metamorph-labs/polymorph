# Native rendering

Polymorph's vocabulary is one set of members. Native rendering means drawing those members with
each platform's own toolkit, SwiftUI on iOS and Jetpack Compose on Android, not inside a web view.
A native screen makes the same design decisions as a web screen on the same pairing, because its
values come from the same theme engine, and it is built from the same members under the same
names. It looks and behaves like an app of its platform, because each member is drawn from that
platform's primitives.

This page covers what native rendering means here, how an app draws a brand's own icons, the
contract a native screen is emitted to, how a screen spec is emitted to SwiftUI and to Compose, how
a tenant's theme reaches a device, and what the repository holds.

## One vocabulary, rendered idiomatically

A member keeps its name, its props and its events on every platform. What changes is how it is
drawn. The platform map (`design/platforms/ios.json`, `android.json`, `web.json`) gives every
member one of three statuses on each platform:

| Status | Meaning | Example |
| --- | --- | --- |
| `native` | drawn from the platform's own primitives | `Button` everywhere; `LineChart` on iOS, through Swift Charts |
| `adapted` | drawn another way, which the entry's `as` describes | `Dialog` as a modal sheet; `DataTable` as a list on iPhone |
| `absent` | no sensible rendering; the entry names a substitute | `Tooltip`, because touch has no hover; use `Text` |

A platform can draw a value of a prop's closed set that the web's type does not hold. Its entry
names the value under `adds`, with how the platform draws it, and every other platform's entry
names it under `lacks`, with why it is not drawn there and what to use instead. The platform law
holds the two to each other, and to the member's props. The value is a case of the prop's type in
that platform's contract only, and a screen spec for another platform that names it is a fault
that quotes the `lacks` sentence. ProviderButton's `provider: "apple"` on iOS is such a value:
Apple licenses its mark only to Apple Developer Program members, for their own apps, so the
system's own button draws it (`provider-button.md`, "Apple, on iOS only").

A screen spec that names its platform (`"platform": "ios"`) is checked against the map: an absent
member is a fault that names its substitute. The system card can be rendered for one platform,
and the MCP server's `get_system_card` and `search_components` take a `platform`.
[concepts.md](concepts.md) explains the statuses, and [tooling.md](tooling.md) the screen spec.

Idiomatic means the member follows its platform where the platform has a settled answer: a
sheet rather than a centred modal on a phone, a list rather than a wide table, 44-point hit
targets on iOS and 48dp on Android. It never means a second design. Colours, type, spacing,
radii, shadows and motion are the pairing's, read from the token package. A hit target is an
area, not a height: a member keeps the density's control height and extends its hit area to the
theme's `hitTarget` (in SwiftUI, `.contentShape` over a frame of at least that size, on the part
that takes the touch, because an area on a container does not widen a button inside it, and, where
the recipe keeps a smaller drawn box, a hit area centred on the box and reaching past its edges, so
the element VoiceOver finds is the hit target while the layout keeps the box (`pmHitRegion`); a
control UIKit hosts keeps UIKit's own frame as its element, as it does in every SwiftUI app, so the
simulator audit holds a text field to the box its member takes its tap in (`pmOpensOnTap`) and
records a system control whose taps UIKit takes over less than the hit target; in
Compose, `Modifier.pmHitTarget()`, which reserves the area as Material's
`minimumInteractiveComponentSize()` does, at the theme's size), as a web member extends its own to
`--pm-hit-target`.

The mode a pairing opens in is one decision on every platform: the system's `defaultMode`, the
mode of a reader who has not chosen one ([theming.md](theming.md)). `theme.preferredColorScheme`
hands it to SwiftUI's `.preferredColorScheme(_:)`, and `theme.preferredDark` to Compose's
`ProvidePMTheme(theme, dark = theme.preferredDark)`. Each is `nil` or null for `system`, which
follows the device. Every house system but `terminal` says `system`, so an app that passes the
preferred mode follows the device for those pairings, and opens `terminal` dark. An app that
offers the reader a choice passes the reader's choice instead, as the web stores it.

A member keeps every prop on every platform, and some props have nothing to do on a phone: a
form control's `name`, the ids in `aria-labelledby`, an image's `referrerPolicy`. A rendering
reads every field of its contract, or the field is listed with its reason in
`packages/native/src/undrawn.ts`, the one list of what a SwiftUI or a Compose rendering does not
draw. The law of drawn props holds both platforms to it ([verification.md](verification.md),
"Undrawn props"). It fails on a field the list does not name that a rendering never reads, or
reads only to write into its identifier, and on an entry that names a field a rendering reads for
anything else. The identifier is what `pmMember` is handed: the tests and the audits read it, and
no person sees or hears it. A prop recorded there and nowhere else is therefore listed, as
`stickyHeader` on Table and DataTable is. Each entry gives its reason, and most are of these
kinds:

- the web document's wiring, which no native view has: `id`, a form's `name` and `value`, the
  ARIA id relations, an element's name in `as`, Table's grid model, and `aria-required`, which
  neither platform has a trait for;
- a browser's fetch hints on `Image`, and the number field's `min`, `max` and `step` on `Input`;
- a choice the platform has already made: `presentation` where the platform gives the member one
  form, `defaultOpen` on a system menu or picker, `initialFocus` and `alert` on an overlay,
  Textarea's `resize`, a sticky header in a scroll container the member does not own;
- what a platform map adapts a member without: Citation's hover preview;
- a name, a level or a state for something the platform's own control does not have: a month
  button in Material's range picker, a range's two ends in Compose's date field, which is one
  button, a heading's level on Android, a busy region on Android, the value an unfilled date
  segment says, where no native field has segments;
- what the platform's text does not report: RichTextContent's selection bar (`selectionActions`
  and its `messages`) on iOS, because a SwiftUI Text with selection on copies its whole text and
  reports no selected range, and on Android, where the member's text is not selectable and
  Compose gives a selection's words to its content without their place in the text.

The law finds a field that is not read. It does not prove that a field is drawn: any read outside
the identifier counts, whatever the rendering does with the value. A presence check such as
`props.rowDetail != nil` counts as a read, and so does a value read into a property that nothing
draws. A reviewer still checks what a read does. The law reads source text: a read is
`props.<field>` under a binding `props: PM<Member>Props`, and a field of another shape of the
contract is read where `.<field>` is written on a value of that shape. The law follows the value
by the types the source writes and the values it hands on: `props.messages`, a parameter or a
local typed as the shape, a local that starts with such a value, a closure's or a loop's
parameter over a list of it, a pattern that binds a case's value, and a helper in a foundation
file the value is handed to. A range's `start` is therefore not a read of a message's `start`.
Three things are exempt:

- a field the contract types `PMUnsupported…`, which is declared by its type and carries no
  value;
- a member's states fixture, which is not a rendering, so nothing in it is a read;
- a shape the hand-written sources build, which the member writes for the app to read, as an
  event's payload.

`AppShell`'s `banner` is a row of its own across the frame on both platforms. The navigation and
the content start under it, so the frame shortens by its height and nothing scrolls under it. In
SwiftUI the row is above the navigation stack on an iPhone and above the split view on an iPad,
inside the top safe area. In Compose it is the first row of the drawer's content on a phone, so
Material's drawer opens over it, and above the rail and the topbar on a tablet, inside the top and
side safe-drawing insets. The slot draws the view the app passes: one `Banner`, as on the web.
A Banner's action and dismiss button take the platform's hit target in the layout, so a line of a
Banner that has either is the hit target tall. In Compose the Banner's root is a live region,
polite for neutral, info and warning and assertive for danger. SwiftUI has no live region, and
the Banner's message is the app's view, whose words the member cannot post as an announcement,
so VoiceOver reads it where it is (`PLATFORM_GAPS` in `packages/native/src/pending.ts`).

Two of `DataTable`'s props name a row's parts on both platforms. `getRowName` is the row's own
name, "Invoice 12": VoiceOver and TalkBack announce the row by it, and `detailsLabel` names the
row's disclosure from it. `getRowLabel` is the whole name of the row's Checkbox, "Select Invoice
12": it names the Checkbox and the row's select action. Without `getRowName` a row is named by
`getRowLabel` when the app gives it, else by each column's header and value, so an app that passes
only `getRowLabel` keeps the announcement its rows had.

`DataTable`'s `rowDetail` turns expansion on in both forms the member has on both platforms, the
list and the table. Each row gets a disclosure after its Checkbox and before its cells, in a
column one hit target wide. The disclosure is Button's icon-only ghost, so it has the platform's
hit size and the platform's expanded or collapsed state: VoiceOver's value in SwiftUI, and
TalkBack's state with the expand or collapse action in Compose. `messages.detailsLabel` names it
from what `getRowName` returns, and the defaults are the spec's "Details for Invoice 12" and
"Details" (`PMStrings.detailsFor`, `PMStrings.details`). An open row draws what `rowDetail`
returns in a row of its own under it, across every column, on the subtle fill. The table holds the
open rows, starting from `defaultExpanded`, unless the app passes `expanded`, and
`onExpandedChange` is called with the next set in both cases. A row `isRowExpandable` refuses
keeps the column, empty, and never draws a detail. Three things differ from the web:

- The expansion column has no header, because neither platform's rows have a column for a header
  to name. `detailsLabel` names the disclosures only.
- A row with a disclosure is not one accessibility element, as a row with a drawn cell is not, so
  the disclosure and what the detail holds are reachable. The detail is an element of its own
  after its row.
- `close` closes the row on both platforms. In Compose it first moves keyboard focus that is
  inside the detail to the row's disclosure. In SwiftUI it moves no focus, because UIKit's focus
  system and VoiceOver each move their own when the element they are on leaves.

### A press commits the field being edited

PhoneInput, NumberInput, ColorInput's hex entry and, on Android, DurationInput's counts report
committed values, never drafts, on every platform. On the web
the field commits when it loses focus, and a press moves focus to the button, so the field has
committed before the button's click runs. A tap on a SwiftUI or a Compose button moves no focus,
and on iOS the phone pad and the number pads have no Return key. Without more, a form's submit
would read the value from before the typing.

So a field holds its commit while it has a draft, in the foundation's `PMEditing`, and every
member's press runs every held commit before the press's own action, its submit and its overlay's
opening: Button, ProviderButton, a Link drawn as a button, SplitButton's two halves, CopyButton,
AvatarButton and a Menu's items. The commit reports through the field's `onChange` in the same
call as the press, so an action that reads the app's store reads the value just reported. A press
moves no focus and leaves the keyboard up, as the platform's own buttons do. In Compose the press
of every member drawn with Button's frame (`PMButtonFrame`) runs it, and a Menu's rows do; in
SwiftUI each member's action does, and a Link drawn as a button does before it opens or routes.
On Android the keyboard's action key in PhoneInput's number commits the number before it submits
the form the field is in, as NumberInput's does.

## An app's frame

An app's frame is one `AppShell` at its root, around the app's router, and a page archetype as
its content: the page of the destination the reader is on. The screens a spec emits are pages,
never the frame (`design/native/screen-contract.md`). The rest of this section says what the frame
draws, what the app writes around it, and what each part leaves to the other.

**What the frame is.** On an iPhone, the compact width class, AppShell is a `NavigationStack`
whose bar holds the topbar's slots and a `menu` button that opens the rail as a sheet. With
`compactNavigation: .bar` it is the system's tab bar instead: a `TabView` with one tab per
NavItem in `sidebar`, each tab a `NavigationStack`, when the rail is one to five NavItems and has
no `sidebarFooter`. On an iPad, the regular width class, it is a `NavigationSplitView` with the
rail in its sidebar column. On an Android phone, below a 48rem window, it is the topbar over the
content with the rail in Material's modal drawer, or, with `compactNavigation = Bar` and a rail
that fits, Material's navigation bar at the foot; from 48rem the rail is beside the content. The
destinations are `AppShell.NavItem`s (`PMAppShell.NavItem`, `PMAppShellNavItem`) on every
platform, and the bar reads them from `sidebar`, so the app declares them once.

**The app's router.** AppShell does not route. The app holds which destination is current, marks
its NavItem `current`, and passes that destination's page as the content, with the destination's
key as `transitionKey`. A NavItem's press runs its `onSelect`, then `onNavigate` with its `href`,
or opens the `href` through the environment's URL handler, so a press in the rail and a press on
a tab reach the router the same way. On iOS each tab keeps its own navigation stack: the tab of
the current destination draws the content, and a tab behind it keeps the page it last showed.

**A stack of screens.** On iOS the frame's `NavigationStack` is the stack. A page the reader
opens from another is pushed onto it: the app attaches `.navigationDestination(item:destination:)`
(or `isPresented:`) to the page it passes, bound to its router's state, and an action sets that
state. The system then draws Back and takes the edge swipe. An app never wraps AppShell or its
content in a `NavigationStack` of its own, because a stack inside a stack is not supported. On
Android the app keeps the stack, and the system's Back pops it:

```kotlin
// The router: a stack of destinations per tab. The top of the current tab's stack is the page.
var tab by rememberSaveable { mutableStateOf(Tab.Inbox) }
val stacks = remember { mutableStateMapOf<Tab, List<Destination>>() }
val stack = stacks[tab] ?: listOf(tab.root)
BackHandler(enabled = stack.size > 1) { stacks[tab] = stack.dropLast(1) }

PMAppShell(
    compactNavigation = PMAppShellCompactNavigation.Bar,
    sidebar = {
        for (each in Tab.entries) {
            PMAppShellNavItem(current = each == tab, icon = each.icon, label = each.label, onSelect = { tab = each })
        }
    },
    transitionKey = stack.last().key,
) {
    Page(stack.last(), open = { next -> stacks[tab] = stack + next })
}
```

**Who draws the title and who draws back.** The page draws its title, on every platform: every
page archetype opens with its own heading, and the frame's bars hold no title. On iOS the shell's
navigation bar is inline and untitled, and a page pushed onto the stack is under the system's
navigation bar, which draws Back and no title. A frame bar that would hold nothing is not drawn:
AppShell's topbar on the web and on Android, and the navigation bar of the iOS tab bar's root page,
when the app passes no topbar slot and there is no drawer to open. Every page archetype draws a back action
of its own only when the app passes `backLabel` and `onBack` (MasterDetailPage: `pageBackLabel` and
`onPageBack`), above its title, as PageHeader draws it. A page pushed onto the iOS stack passes
neither, because the system's navigation bar draws Back and a second one would lead to the same
place; so does a page under a Compose top app bar that draws the up arrow. A page whose frame
draws no Back, such as a page pushed onto an Android stack under AppShell, passes both.

**Who refreshes a page.** ListPage, DetailPage, Dashboard, SearchPage and MasterDetailPage take
`onRefresh` and `refreshing`. The page's scroll takes the platform's pull to refresh: SwiftUI's
`refreshable` on iOS, whose spinner stays until `refreshing` is false again, and Material 3's pull
to refresh on Android, with an action TalkBack offers on the page's title. The app writes no
`refreshable` and no pull-to-refresh box of its own. It sets `refreshing` while its refresh runs
and leaves `loadStatus` as it is, because a refresh is not the first load
(`design/archetypes/list-page.md`, "Refreshing").

**Who pads for the system bars.** On iOS the system's containers keep the content inside the safe
area, and a member pads for nothing. On Android the app draws edge to edge, which is the default
from API 35, and AppShell pads for the status bar, a display cutout and the navigation bar: the
topbar's surface reaches under the status bar and its content starts below it, the rail and the
drawer keep clear of the system bars, and the content keeps clear of the navigation bar, or, with
the bar on a phone, Material's bar does. A page inside the frame pads for the on-screen keyboard
only, and AppShell consumes the insets it padded, and the bar's height, so a page's keyboard
padding is what the keyboard covers above the frame's foot. An app pads nothing around AppShell.
A screen drawn outside the frame (an AuthPage before sign-in) pads for the system bars itself. A
Toast the app shows over its pages goes in AppShell's content, beside the page: the content ends
above the bar, so the Toast sits above it, where a Toast drawn over the whole frame covers the bar.

**How the theme reaches the system's chrome.** `.pmTheme(theme)` installs the pairing and sets the
tint, the pairing's `accent.text`, which the system's own controls take: the tab bar's selected
item, the navigation bar's Back and buttons, a confirmation dialog's actions. The mode is the
app's to pass: `.preferredColorScheme(theme.preferredColorScheme)` for the pairing's own mode, or
the reader's choice. `ProvidePMTheme(theme, dark = …)` gives Material the pairing's colour roles,
type and shapes, so the navigation bar, the drawer and every Material component a member draws
wear the pairing. The status bar's and the navigation bar's icons are the activity's: an app sets
them light or dark from the mode it draws in (`WindowCompat.getInsetsController(window,
view).isAppearanceLightStatusBars`), because the members' module has no code that runs on Android
only.

### A starter app on iOS

`platforms/ios/Starter` is the frame above as the smallest app that runs
([platforms/ios/README.md](../platforms/ios/README.md), "Starting an app"). A new app starts from
it with `polymorph init <dir> --platform ios`, which writes it with the app's name and bundle
identifier, and Polymorph named by URL at the release of the command line
([tooling.md](tooling.md#init)). Its root installs the pairing once, draws AppShell with
`compactNavigation: .bar` around two destinations, and pushes a row's page with
`navigationDestination(item:)` bound to its store, so the router and Back are a few lines of the
app's own code. Its app's code is a package target, whose test runs on a Mac, and its app bundle
and UI test are an Xcode project, because SwiftPM builds neither. Polymorph is named in one line of
its `Package.swift`. A launch argument holds every page in one load state (`-state loading`,
`empty` or `failed`), and two more pick the screen and the pairing (`-screen`, `-pairing`), which
is how its UI test opens and shoots each screen. `pnpm gate:ios` builds it, runs its tests on the
Mac and on a simulator, and builds the app `init` writes from it, renamed, with `swift build` and
reads its project with `xcodebuild -list` (`packages/cli/starter-ios.test.ts`).

### A starter app on Android

`platforms/android/starter` is the smallest Android application built from the members
([its README](../platforms/android/starter/README.md)). A new app starts from it with
`polymorph init <dir> --platform android`, which writes it with the app's name, application id and
Kotlin package, the Gradle wrapper, and Polymorph named by its JitPack coordinates at the release
of the command line ([tooling.md](tooling.md#init)). It is the frame above in a few files:

- `MainActivity` draws edge to edge and sets the system bars' icons from the mode the app is drawn
  in.
- `App.kt` provides the theme once, at the root, in the mode the person chose, and draws AppShell
  with `compactNavigation = Bar` and two NavItems. The app's router is one value in its store, the
  destination shown, and a `BackHandler` returns to the first destination; at the first, Back is
  the system's. No navigation library is used.
- The list page is emitted from `Screens/home.json`, and the settings page, with the theme picker
  (a Select over `PMThemes.catalogue`) and ModeSwitch, is written by hand.
- A debug build reads three intent extras at launch: `screen` opens a destination, `pairing` draws
  the app in a catalogue pairing, and `state` holds every page in `loading`, `empty` or `failed`,
  so each load state can be looked at and shot without a network that fails.
- `StoreTest` holds the store on the JVM, and `LaunchTest` launches the activity with the debug
  extras at each destination under Robolectric, so neither needs a device. The app module adds
  the red rules with `lintChecks`.

It depends on the published modules, and inside this repository its `settings.gradle.kts`
substitutes the library build for them, so it always builds against the members beside it.
`pnpm gate:android` builds it, runs its two tests and Android Lint on it where an SDK is installed
(`scripts/android-audit.mjs`), compiles the app `init` writes from it, renamed
(`packages/cli/starter-android.test.ts`), and `ExamplesTest` and `pnpm emit:examples --check` hold
its code and its emitted screen without one.

Each starter is written against the members of the release that carries it. `init` names the
release it is itself, so the published tools at version X write the starter of X against X. A
starter therefore needs the release that carries it: an app written from a newer starter does not
build against an older release.

## A brand's own icons

A product may draw its own icons in place of the house glyphs, for one role or for all of them,
without changing Polymorph's source ([design/icons.md](../design/icons.md)). Roles stay the
interface: `PMButton` with `icon: .delete` still asks for `delete`. Every member draws an icon
through the icon gateway, `PMIconView` on both platforms, which draws the brand's drawing where the
app's brand set names the role and the house glyph everywhere else. An app installs the set once,
at its root, beside the theme. An app that installs none draws what it drew before.

On iOS the set maps roles to images from the app's asset catalog:

```swift
AppRoot()
  .pmTheme(theme)
  .pmBrandIcons([.delete: Image("brand-trash"), .search: Image("brand-search")])
```

A drawing is drawn as a template, in the foreground style of where it sits, fitted to the frame the
role's SF Symbol takes at the icon's size, and hidden from VoiceOver as the symbol is. A custom
symbol, which the SF Symbols app makes from the brand's 24-unit drawing, is drawn as an SF Symbol
is everywhere: in a member, as a tab bar item of AppShell, and in a run of text, such as the
external-link mark after a link in Markdown, SourceList and RichTextContent, where it takes the
text's size. A plain image set is fitted to the same frame in a member, so its bounds must be the
drawing's own: crop the SVG's viewBox to its ink before adding it with Preserve Vector Data. In a
run of text and in the tab bar an image set keeps the size its asset gives it. The set is the
environment value `\.pmBrandIcons`, a `PMBrandIcons`.

On Android the set maps roles to painters, provided around the app's content:

```kotlin
ProvidePMTheme(theme, dark = theme.preferredDark) {
    ProvidePMBrandIcons(
        mapOf(
            PMIconRole.Delete to painterResource(R.drawable.brand_trash),
            PMIconRole.Search to painterResource(R.drawable.brand_search),
        ),
    ) { App() }
}
```

`painterResource` reads a vector drawable, which Android Studio's Vector Asset makes from the
brand's SVG with its 24 by 24 viewport. A drawing is tinted with the content colour of where it
sits, fills the icon's box as a Material glyph does, so it draws as large as the web's, and exposes
nothing to TalkBack. `painterResource` is composable, so the map is built inside the root
composable. The set is the composition local `LocalPMBrandIcons`, a `PMBrandIcons`.

Rating draws its star twice, outlined and filled, and a filled mark must differ from an empty one in
shape, not in colour alone. A native drawing is a picture with no filled form of its own, so a brand
that replaces `rating` gives its filled drawing too:
`.pmBrandIcons([.rating: star], filled: [.rating: starFill])` on iOS, and
`ProvidePMBrandIcons(mapOf(PMIconRole.Rating to star), filled = mapOf(PMIconRole.Rating to starFill))`
on Android. Without the filled drawing Rating keeps the house star.

In a right-to-left layout `PMIconView` mirrors a role that points along the line of reading and
draws every other role as it is, as the web's Icon does
([icon.md](../design/components/icon.md#direction)). `PMIconRole.mirrors` says which, generated
from `design/icons.json` by `pnpm native:contracts`. The brand's drawing of a mirroring role is
mirrored too. On iOS the symbol is drawn left to right first, so the system does not also turn a
symbol by itself. On Android a Material glyph that Compose mirrors by itself is turned back where
its role does not mirror (`help`, `sort`, `volume`), and one it does not mirror is turned where its
role does (`quote`). A brand's vector drawable for a mirroring role leaves `android:autoMirrored`
off, because the gateway mirrors it. On iOS an icon drawn as AppShell's tab bar item or in a run
of text is the system's own `Image`, which the gateway does not mirror.

The red rules read the brand set as the app's own code. `Image("brand-trash")` and `painterResource`
at the root are not refused, and `no-external-icons` still refuses an SF Symbol named by its string,
Compose's icon library and another icon set. On Android the drawings belong in the app's resources
(`R.drawable`), because an import from a package named for icons is refused as an icon set.

A brand's own named icons, the names the web's brand set adds to the roles, are web-only in this
release. `PMIconRole` is generated from `design/icons.json` (`pnpm native:contracts`), so a native
member takes the house roles and no others.

## The screen contract

A native screen for `ios` or `android` is a stateless view of two values. The full contract, with
the tables a native screen is held to, is
[design/native/screen-contract.md](../design/native/screen-contract.md). In short:

| Part | Swift | Kotlin |
| --- | --- | --- |
| the model: every data input, plus `loadStatus` | `struct InboxModel` | `data class InboxModel` |
| the actions: every function input | `struct InboxActions` of `@MainActor` closures | `interface InboxActions` |
| the view | `InboxView(model:actions:)` | `@Composable fun InboxScreen(model, actions)` |

- **Inputs split by type.** A function-typed input is an action; every other input is model data.
  A binding in an event prop resolves against the actions, any other against the model. Types map
  by a fixed table (`string` is `String`, `number` is `Double`, a union of string literals is an
  enum), and a type the table cannot map is a fault.
- **Four load states, always.** `loadStatus` is a `PMLoadStatus`: `loading`, `ready`, `empty` or
  `failed(message)`. The view passes it to its root page archetype, which draws all four, so a
  screen cannot ship without them. The contract's tables say what each archetype draws in each
  state.
- **The view decides nothing else.** It holds no state of its own, calls nothing asynchronous and
  navigates nowhere. The app owns the store, the router and every task, and "open the ticket" is
  an action the app implements.
- **Events keep their web names and payloads** (`onChange`, `onCommit`, `onOpenChange`), so a
  binding means the same thing on every platform.
- **One theme per app**, installed at its root: `.pmTheme(theme)` in SwiftUI, a
  `CompositionLocal` the app provides in Compose.

The members a screen composes have contracts of their own, generated from the registry:
`PM<Member>Props` in `Contracts.swift` (`packages/native/src/contracts.ts`) and in `Contracts.kt`
(`packages/native/src/kotlin.ts`), and a part's `PM<Member><Part>Props`. Both write a member's
props in one order, the contract order:

1. a page archetype other than `AppShell` starts with `loadStatus` and then `onRetry`;
2. then the props the web's type requires, in the order the member's spec names them in its API
   section;
3. then the optional props, in the same order;
4. the props the spec does not name (the conventions' `aria-*`) come after those it names, in
   each group, by name;
5. `children` comes last, so a view builder or a composable lambda can trail.

A part's props are in the order of the part's own table or section. A row that names several
props (`value` / `defaultValue` / `onChange(value)`) names them in that order, and `variant` and
`tone` are one `appearance`, where the first of the two falls. The spec's order is its author's:
a table lists what a reader needs first, first, and keeps a value beside its default and its
event. The required props lead because every call writes them, and Button's `label` would
otherwise come seventh. The Swift struct's fields and every initialiser's parameters, the Kotlin
class's constructor parameters and the parameters of the composables `Members.kt` declares for
the member are all in that order, except that a member whose `children` are words takes them
first in its composables and its SwiftUI view initialisers ("A member written by hand", below). `packages/native/src/order.test.ts` holds both platforms'
contracts to the rule, reading the order from the spec's own text, and the registry publishes it
as each member's `specOrder`.

Swift's initialiser has a label for every parameter, and a call writes the labels in the
parameters' order, so the order is API: moving a row in a spec's table moves that argument in
every Swift call that writes it. A new optional prop takes the place its row gives it and leaves
each call as it was, because a call that omits it is still in order. The screen emitter names
every argument of a Kotlin call, which Kotlin matches by name in any order. Kotlin also accepts
arguments by position, and a call that passed props that way would bind each to whatever prop is
in its place.

### A controlled value is the app's own state

A call passes a member its value as the app holds it: `value: store.guests`, where `guests` is a
`Double?`, in Swift, and `value = state.guests` in Kotlin. No value is wrapped, and no generated
type has two levels of optionality. The rule has three parts, the same on both platforms:

- **Absent and `null` are one value.** A prop the web types `T | null` and may leave out is one
  optional, `T?`, wherever leaving it out and passing `null` mean the same: `defaultValue`,
  Diff's `before` and `after`.
- **A controlled value that takes `null` is held.** Select's, Combobox's and Tree's `value`, the
  date and time fields', NumberInput's, DurationInput's and Rating's: the web tells the member
  holding its own value (`undefined`) from the app's empty value (`null`). A call tells them apart
  by whether it passes `value` at all. Each such member has two initialisers in Swift and two
  composables in Kotlin: one without `value`, where the member holds its own from
  `defaultValue`, and one with `value: T?`, required, where the app holds it and `nil` or `null`
  is no value. The props store which in `PMHeld` (`.member`, `.app(value)`), declared in each
  foundation, which a member reads as `props.value.or(own)` and an app never writes. SwiftUI's
  `Picker(selection:)` and Material's controls take the app's state the same way: the value given
  is the one drawn.
- **A value whose type another prop decides takes its case's own type.** Slider's value is a
  number, or a `(low, high)` pair with `range`; Accordion's, ChoiceCard's and Listbox's is one
  string, or a list in `multiple`. Each case has its own two initialisers or composables, with and without
  `value`, whose value, default and callbacks take the case's type and which set the deciding
  prop themselves: `PMSlider(props: .init(value: store.price, onChange: { store.price = $0 }))`,
  and `.init(value: store.span)` for a `(Double, Double)` is the range. The first case is the
  one a call that gives neither value takes, so a later case's call without `value` gives its
  `defaultValue` (`defaultValue: []` for an empty `multiple`). The props store the union
  (`PMSliderValue`, `PMChoiceValue`), which the member switches on. This is the shape of
  SwiftUI's `List(selection:)`, whose selection's type says single or multiple, and of Material's
  `Slider` beside `RangeSlider`, here as one member.

A `MultiSelect`'s value stays a list, `[String]` and `List<String>`, in the options' order, which
a set would not keep. `packages/native/src/values.test.ts` holds both platforms' contracts to the
rule: no type with two optional levels, no initialiser or composable that takes `PMHeld` or a
moded member's union, and the two calls of each held value and each moded case.

### A member written by hand

A hand-written SwiftUI screen writes a member as SwiftUI writes its own views. `Members.swift`
(`Generated/`, by `pnpm native:contracts`) gives every member and part with a view an initialiser
for each way its props are written, which takes them as arguments:

- a member whose words are its `children` (Heading, Badge, Link, Code, Kbd) takes them first and
  unlabelled: `PMHeading("Inbox", level: .level3)`;
- each content slot is a view builder, and `children` is the trailing one:
  `PMStack(gap: .s4) { PMText("Two replies") }`, `PMSettingsRow(label: "Digest") { PMSwitch(…) }`;
- a slot the props hold as optional defaults to an empty builder, which hands the member `nil`,
  as does a builder that draws nothing, such as `detail: { if let ticket { … } }` while `ticket`
  is `nil` or a `ForEach` over an empty list; optional `children` are read the same way, so
  `PMChatThread(label:empty:) { ForEach(turns) { … } }` draws its `empty` slot while there are no
  turns, and a member whose `children` are optional has a second initialiser without them;
- Text, Alert, Banner and Collapsible, whose content the web draws in their own text recipe when it
  is bare words, also take their words as a string: `PMText("Drafts are kept", tone: .secondary)`,
  drawn as `Text(verbatim:)`.

Each initialiser calls the generated `props:` one, which stays: the screen emitter writes it, and
a member's own rendering builds the props it hands on. A new member gets its initialisers from its
contract. On Android the composables in `Members.kt` already take content as Compose does, a
`children` slot as the trailing lambda and every other slot as a `@Composable` lambda; their words
lead in the same way (`PMHeading("Inbox", level = …)`), and the same members have a second
composable that takes their words as `text` (`PMText("Drafts are kept", tone = …)`), drawn as
Material's `Text`. The list of them is `WORDS` in `packages/native/src/contracts.ts`.

### Moving a native app to this API

An app written against the earlier contracts, whose props were in name order and whose values had
two levels of optionality, moves in four steps. The compiler finds each place.

1. **Swift argument order.** Write each `props: .init(…)` call's labels in the contract order. The
   compiler names the argument that must come first ("argument 'gap' must precede argument
   'children'"). Kotlin's named arguments need no change.
2. **Held values.** Pass the app's state as it is: `value: .some(store.date)` is
   `value: store.date`, and `value = PMSome(state.date)` is `value = state.date`. A call that
   passed `value: nil` or `PMSome(null)` for no value passes `value: nil`; one that left `value`
   out still leaves it out. `defaultValue: .some(x)` is `defaultValue: x`.
3. **Moded values.** Pass Slider's, Accordion's and ChoiceCard's value as its mode's own type and
   drop the mode: `value: .single(store.price)` with `range` absent is `value: store.price`,
   `defaultValue: .range((20, 80)), range: true` is `defaultValue: (20, 80)`, and
   `mode: .multiple, value: .multiple(ids)` is `value: ids`. A callback takes the plain value:
   `onChange: { store.price = $0 }`. A screen spec's input typed `ChoiceValue` is typed `string`
   or `string[]`.
4. **Wrapping helpers.** A helper that built `PM<Member>(props: .init(…, children: AnyView(…)))`
   from a builder is the generated initialiser: `PMStack(gap: .s4) { … }`, `PMText("…")`.

A spec for `ios` or `android` is emitted to this contract (below). The two emitters share the
type table, the walk over the tree and the faults (`packages/spec/src/emit-native.ts`); each
spells the result in its own language.

## Emitting a screen to SwiftUI

A screen spec whose `platform` is `ios` emits one Swift file, written to the contract above by
`packages/spec/src/emit-swift.ts`:

```sh
pnpm emit platforms/ios/Examples/Relay/Screens/inbox.json            # Swift to stdout
pnpm emit platforms/ios/Examples/Relay/Screens/inbox.json InboxView.swift
```

The MCP tool `emit_screen` does the same for a `.swift` path, and its answer names the language
it wrote ([tooling.md](tooling.md)). A web framework (`--framework`, `framework`) is refused for a
native spec, whose language is its platform's.

`emit_screen`, and `polymorph emit`, which calls it, write only into a project
([tooling.md](tooling.md#the-project)). A directory with no `package.json` or `polymorph.json`
that holds a `Package.swift`, or a `.xcodeproj` or `.xcworkspace` bundle, is a project for iOS
screens. An app's repository emits its screens with the published tools, run at its root:

```sh
npx -y @metamorph-labs/polymorph@latest emit screens/inbox.json Sources/App/InboxView.swift
```

Such a project takes a `.swift` screen and nothing else: a web screen, a Compose screen, an
install, a theme or a fix is refused with a sentence that says where it belongs. `pnpm emit` in a
checkout of this repository writes to any path.

The file declares four things, and nothing else:

| Declaration | What it is |
| --- | --- |
| `struct InboxModel` | `loadStatus: PMLoadStatus`, then every input whose type is not a function, in the spec's order, each with its `doc` as its doc comment |
| `struct InboxActions` | one `@MainActor` closure per function input, in the spec's order, with no defaults |
| `@MainActor struct InboxView: View` | `init(model:actions:)`; its body is the spec's tree, the root archetype handed `model.loadStatus` |
| `InboxActions.inert` | every action doing nothing, so an app compiles before it wires its store; an action that answers returns the empty value of its result |

The member package decides every Swift name and type. The emitter reads each member's props,
their order and their types from the generated contract,
`platforms/ios/Sources/PolymorphUI/Generated/Contracts.swift`, and the members the package draws
from `Generated/Fixtures.swift` (both read by `readNativePackage(root, 'ios')`), and maps a spec's
literals onto
them: `"sm"` is `.sm`, `"variant": "ghost", "tone": "neutral"` is `appearance: .ghostNeutral`, a
structured object is the struct its prop holds (`PMEmptyStateProps(…)`), an element is
`AnyView(PM<Member>(props: .init(…)))`, and several elements are one `AnyView(Group { … })`. A
binding in an event prop reads `actions`, any other binding `model`, and a value is passed as it
is. Where the contract has several initialisers for a member, the emitter writes the one the
spec's props take: the one with `value` when the spec gives it, and a moded member's case by the
literal of its deciding prop (`"range": true`), which it then leaves out. A value the contract has
no place for is refused with a `SwiftContractError` (a `NativeContractError`) and nothing is
written: a `columns` of 5 where `PMGridColumns` has no such case, a prop the contract declares as
`PMUnsupported…` because the table cannot express it, a binding whose input's type is not the
prop's (`Text(verbatim:)` given a `Double`, an optional action where a closure is required), or a
member the package does not draw. The file is laid out by the emitter at 100 columns, and the
same spec gives the same bytes.

Validation runs first. Beyond the checks every spec gets, a spec for `ios` or `android` is held to
the contract's faults, each at its path with what to do instead. The faults are the same on both
platforms; the words a language has taken and the names it already uses are each language's own.

| Fault | Path |
| --- | --- |
| an object type literal, a type the table does not map, two literal unions in one input, an enum named like a type the record uses, and, with the member package, a vocabulary type or a union of them the package does not declare | `$.inputs[i].type` |
| an input named `loadStatus`, or a word the language has taken (Swift's keywords with `async` and `await`; Kotlin's hard keywords with `equals`, `hashCode` and `toString`) | `$.inputs[i].name` |
| a root that is not a page archetype, or is `AppShell` | `$.root` |
| a member or a compound part the member package does not draw | the node |
| `ListPage`'s `empty` or `AuthPage`'s `pending` set at all | the prop |
| an event prop given anything but an action, a data prop or a child bound to an action, a path into an action | the binding |
| a grid member's `variant` or `tone` bound, or given alone where it pairs with more than one | the prop |
| several texts for a member that takes its children as one `String` | the children |
| a name that leaves no stem, whose declarations `types` already names, or that the file uses from its platform (`AnyView`, `EmptyView`) | `$.name` |

The member-package faults need the package: `pnpm emit`, `emit_screen` and the MCP `validate`
tool read it from the checkout, and a caller passes it as `native` (`readNativePackage`). The
browser's validator has no package and leaves them out.

A page archetype also takes `onRetry` in a spec for a native platform, an action like any other:
set, the failed state's Alert offers "Try again".

Relay's inbox for iOS (`platforms/ios/Examples/Relay/Screens/inbox.json`) is the web spec with the
changes the contract names: `platform` is `ios`, `isEmpty` is gone, and the object literals are
named types. It emits this, trimmed:

```swift
struct InboxModel {
  var loadStatus: PMLoadStatus
  /// Already filtered and sorted.
  var tickets: [Ticket]
  var summary: QueueStats
  var columns: [PMDataTableColumn<Ticket>]
  var sort: PMDataTableSort
  // … isFiltered, resultCount, query, status, statusOptions, priority, priorityOptions, emptyState
}

struct InboxActions {
  let onSortChange: @MainActor (PMDataTableSort) -> Void
  let getRowId: @MainActor (Ticket) -> String
  let onRowClick: @MainActor (Ticket) -> Void
  let onNewTicket: @MainActor () -> Void
  // … onClearFilters, onQueryChange, onStatusChange, onPriorityChange
}

/// Relay's ticket queue — a filtered, sortable table under a page header.
@MainActor
struct InboxView: View {
  let model: InboxModel
  let actions: InboxActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        actions: AnyView(
          PMButton(props: .init(icon: .add, label: "New ticket", onClick: actions.onNewTicket))
        ),
        children: AnyView(
          // Rung 2, declared: A queue is scanned rather than read, so more rows in the same
          // viewport is worth more here than the breathing room the rest of the product gets. …
          PMDensityScope(
            props: .init(
              as: .section,
              children: AnyView(
                PMDataTable(
                  props: .init(
                    columns: model.columns,
                    data: model.tickets,
                    // … emptyState, getRowId, label, onRowClick, onSortChange, sort
                    stickyHeader: true
                  )
                )
              ),
              value: .compact
            )
          )
        ),
        // … emptyState, filters, summary
        title: "Inbox"
      )
    )
  }
}
```

The app renders the view from a store, which holds the model and supplies the actions. This is
the example's store (`platforms/ios/Examples/Relay/Sources/RelayExample/InboxStore.swift`):

```swift
@MainActor @Observable
final class InboxStore {
  private(set) var model = InboxModel.placeholder
  private var all: [Ticket] = []
  private let service: any TicketService

  func actions(router: Router) -> InboxActions {
    InboxActions(
      onSortChange: { self.model.sort = $0; self.refilter() },
      getRowId: { $0.id },
      onRowClick: { router.open(.ticket($0.id)) },
      onNewTicket: { router.open(.newTicket) },
      onRetry: { Task { await self.load() } },
      // … the filters: set the model's field, then refilter()
    )
  }

  func load() async {
    model.loadStatus = .loading
    do {
      all = try await service.tickets()
      model.summary = QueueStats(all)
      refilter(settle: true)  // `.empty` only while a filter hides every ticket
    } catch {
      model.loadStatus = .failed(message: error.localizedDescription)
    }
  }
}

struct InboxRoute: View {
  @State var store: InboxStore
  @Environment(Router.self) private var router

  var body: some View {
    InboxView(model: store.model, actions: store.actions(router: router))
      .task { await store.load() }
  }
}
```

### The example and how it is checked

`platforms/ios/Examples/Relay/` is a Swift target of the package, `RelayExample`, that no
product exports:

| Path | |
| --- | --- |
| `Screens/` | Relay's inbox, new-ticket and settings screens for iOS. `packages/spec/src/emit-swift.test.ts` pins their emissions as snapshots. |
| `Sources/RelayExample/InboxView.swift`, `NewTicketView.swift` | Emitted from `Screens/inbox.json` and `Screens/new-ticket.json` by `pnpm emit:examples`; never edited by hand. `pnpm emit:examples --check` and `emit-swift.test.ts` fail when either differs from what the emitter writes. |
| `Sources/RelayExample/Ticket.swift`, `InboxStore.swift`, `NewTicketStore.swift` | The app's own code: the `Ticket` and `QueueStats` types the inbox names, the stores, the router and the routes. The new-ticket store checks the two required fields on submit and hands the ticket to a desk. |
| `Tests/RelayExampleTests/` | Renders `InboxView` with `ImageRenderer` at a phone's width under the default pairing, in each of the four load states as the store reaches them, and `NewTicketView` blank, filled in, refused and failed, and writes `platforms/ios/.snapshots/Examples/Relay/<screen>.<state>.png`. `NewTicketFocusTests` presses each link of the refused form's ErrorSummary and checks that focus moves to its field. `InboxStoreTests` holds the store's load status to the load, in the four cases Android's `InboxStoreTest` pins: a filter changed while the queue loads or after it failed keeps that state, the status is `.empty` only while a filter hides every ticket and `.ready` for an empty queue, and `onRetry` loads again after a failure. |

`emit-swift.test.ts` builds the target with `swift build` and runs its test with `swift test`
where `xcrun swift` exists, and `pnpm gate:ios` does both as part of the whole package.
`ImageRenderer` draws neither a scroll view's content nor an AppKit text field, so the render
turns the page's scrolling off, as the archetypes' states fixtures do, and every text field and
system date picker shows as a placeholder box.

## How a tenant theme reaches a device

A tenant's theme is a system and a palette the catalogue does not hold: two JSON documents. On
the web, the browser admits them at run time with `admitTheme` ([theming.md](theming.md)). A
native app does not run the engine. A server admits the theme instead and sends the device the
result as a token document, which the app reads into a theme.

On the server, with `@polymorph/engine`:

```ts
import { admitTheme, emitTokenDocumentJSON } from '@polymorph/engine'

const admission = admitTheme({ system, palette }) // the same laws the browser runs
if (!admission.lawful) throw new Error(admission.faults.map((fault) => fault.message).join('\n'))
const body = emitTokenDocumentJSON(admission.resolved, { platform: 'ios' })
```

The document for `ios` has every reference resolved and the iOS floor applied: the hit target is
44 points, and control heights are the density's. The same pairing and platform always give the
same bytes, so the response caches well.

In the app, with `PolymorphTokens`:

```swift
import PolymorphTokens

let theme: PMTheme
do {
  theme = try PMTheme(tokenDocument: data)
} catch {
  theme = .default // the default pairing, while the tenant's is unavailable
}
```

`PMTheme(tokenDocument:)` (`platforms/ios/Sources/PolymorphTokens/PMTheme+TokenDocument.swift`)
builds the same `PMTheme` the Swift emitter would have generated for the pairing, equal under
`==`. It reads each field as `emit-swift.ts` writes it, and rounds every number as the emitter
does, to at most four decimals, except an alpha, which both write exactly. It throws a
`PMTokenDocumentError` that names the problem:

| Error | When |
| --- | --- |
| `format(_:)` | the document is not `polymorph-tokens/1`, or names no format |
| `platform(_:)` | the document was resolved for another platform, whose floors and unsupported list differ |
| `notJSON(_:)` | the data is not a JSON object |
| `invalid(path:reason:)` | a value is missing or of the wrong kind, at a path such as `mode.light.color["accent.bg"]` (a `format` that is not a string included); `unsupported` does not list `texture.page`, which `PMTheme` has no field for; an alpha has more than four decimals |
| `geometryDiffersByMode(_:)` | a glow or a gradient has another geometry in dark mode than in light |
| `belowFloor(path:points:)` | `floor.hitTarget` is under 44 points, or a density's hit target is under the `floor.hitTarget` the document declares |

Control heights are read as the density gives them: the iOS minimum is a hit area, which the hit
target carries.

A document names its font families but does not carry the fonts. `admission.fonts` lists them;
the app bundles the files. Until it does, each type step falls back to the system font in its
slot's fallback design, as for a catalogue pairing.

A system's heading slot, `fonts.heading` ([theming.md](theming.md#the-font-slots)), reaches every
platform as `theme.fonts.heading`, and the heading steps, `text.lg` to `text.3xl`, carry its
family (and, in Kotlin and Dart, the `slot` `heading`). In a system that states none it is the
body slot. A document written before the slot existed has no `fonts.heading`, and its heading
steps name `font.body`: `PMTheme(tokenDocument:)` reads it with the body slot as its heading slot,
and `PMFonts(body:display:mono:)` without a heading does the same. A document written before the
neutral wash has no `neutral.subtle`, and `PMTheme(tokenDocument:)` reads its `bg.subtle` as it,
the fill that document's engine drew a neutral mark in. The SwiftUI and Compose
Heading at level 4 and ArtifactPane's title draw at `text.md` in `text.xl`'s weight and face
(`heading(like:)` on a `PMTextStyle`), and Hero's lede and Avatar's `lg` initials draw at
`text.lg` in the body face, as on the web.

The Kotlin and Dart token packages hold the catalogue pairings only and read no documents at run
time.

A palette's `moreContrast` partner ([theming.md](theming.md#more-contrast)) does not reach a
device. The token document holds one pairing and names no partner, the Swift and Kotlin emitters
write none, and no member reads the platform's contrast setting. An iOS app that wants the partner
asks the server for a second document, admitted with the partner palette
(`admitTheme({ system, palette: partner })`), and installs that theme while the environment's
`colorSchemeContrast` is `.increased`. The Kotlin and Dart token packages read no documents, so an
Android app has no partner to install.

A server that admits a palette naming a partner passes the partner too
(`admitTheme({ system, palette, moreContrast })`), because admission refuses the palette without
it. The document it emits still holds the one pairing.

A system's numeric column alignment, `overrides.numeric.align` ([theming.md](theming.md)), reaches
every platform. The token document carries it as the `invariant` entry `numeric.align`; SwiftUI
reads it as `theme.numeric.align` and Compose as `theme.numericAlign`. `Table.swift`,
`DataTable.swift`, `Table.kt` and `DataTable.kt` place a numeric header and cell at the end of the
column unless the system chooses `start`, with tabular figures either way. The list form on a
phone stacks a row's cells under its title, as it does for every system.

A system's chip fill, label weight and overline case, `overrides.chip.on`,
`overrides.type.labelWeight` and `overrides.type.overline` ([theming.md](theming.md)), reach every
platform. The token document carries them as the `invariant` entries `chip.on`,
`text.label.weight` and `overline.case`. SwiftUI reads them as `theme.chipOn` (`PMChipOnFill`),
`theme.labelWeight` and `theme.overlineCase` (`PMOverlineCase`), and Compose as `theme.chipOn`,
`theme.labelWeight` and `theme.overlineCase`. The iOS loader reads a document written before them
with the defaults: the body weight, capitals and the wash.

- Under `chip.on: solid`, a ToggleGroup chip that is on (`ToggleGroup.swift`, `ToggleGroup.kt`)
  is `accent.bg` with its label and check in `accent.contrast`. The reader's own reaction in
  Reactions (`Reactions.swift`, `Reactions.kt`) is `accent.bg` with its count in
  `accent.contrast`, a hairline of `accent.contrast` inside its edge, and the accent's own hover
  and press steps. A disabled chip keeps the disabled fill and a disabled pill keeps the wash.
- The label weight sets the label of Button and of every member that draws its label in Button's
  cell (SplitButton, ProviderButton, Link's `button` variant, Pagination, CursorPagination),
  ToggleGroup's chip, SegmentedControl's segment, Tabs' trigger, AppShell's NavItem, SectionNav's
  item and a standalone Link. Both platforms read it through `PMControlMetrics.label` and
  `PMTextStyle.label`. CopyButton and AvatarButton draw no label. On an iPhone, AppShell's bar is
  the system's `TabView`, which draws its labels at the system's weight; Compose's
  `NavigationBarItem` label takes the label weight.
- An overline is drawn in the system's case: SwiftUI sets `.textCase(theme.overlineCase.textCase)`
  and Compose draws `theme.overline(text)`, capitals in the reader's locale or the words as
  written. Badge, Board's column header, Card's title, DataTable's headers, DescriptionList's
  terms, Listbox's group heading, Menu's label row, SettingsRow's section title, SourceList's
  heading, Stat's label, TableOfContents' label and ToolCall's section headings read it on both
  platforms; SwiftUI's Table headers and Compose's Select group labels read it on theirs, and
  Compose's Dashboard measures its least column width in the case the label is drawn in. A Compose
  Table's header is the exception it already was: a composable cannot change the case of the text
  inside it, so its case is the app's to write. Every overline is spoken as written.

A system's other two drawing choices, `overrides.focus.field` and `overrides.hover.unfilled`
([theming.md](theming.md)), reach the web only. The token document carries them as `invariant`
entries, and neither `PMTheme` nor the Compose theme has a field for them (`emit-swift.test.ts` and
`native-model.test.ts` list them as unread), so no member can branch on them. A SwiftUI or Compose
field (`Input.swift`, `Input.kt`) draws its focus ring at the system's offset, and an outline or
ghost Button washes under a pointer (`.onHover` in `Button.swift`, `PMButtonPhase.Hover` in
`Button.kt`), whatever the system chooses. A field shows the difference only in a system that
moves the ring outside the edge, while it has focus; a Button shows it only under a pointer: an
iPad with a trackpad, or an Android device with a mouse. The flag `focus.place` is unread too: the
focus modifier reads where the ring sits from `focus.offset`.

### How the loader is tested

`platforms/ios/Tests/PolymorphTokensTests/TokenDocumentTests.swift` runs
`platforms/ios/Tests/fixtures/token-documents.mjs` once per `swift test`. The script admits each
pairing as a server would and writes its iOS document into a temporary directory. The test then
checks:

- every catalogue pairing's document decodes to its static in `Generated/`;
- the engine's quiet example and its probe (`exampleProbeSystem` with `exampleDuskPalette` in
  `packages/theme/src/examples.ts`, the pairing the emitters' tests read too), which holds a
  tenant, an italic display face, a heading face of its own, glass, a gradient partner, numeric
  columns aligned to the start, a heavier label weight, overlines as written, chips that are on
  filled solid and an exception of each family, decode to their statics. These two
  are not in the catalogue, so their statics are test sources in
  `Tests/PolymorphTokensTests/Examples/`, written by
  `node platforms/ios/Tests/fixtures/token-documents.mjs --write-statics`. The test fails,
  naming that command, when they differ from what the emitter writes;
- a document with no `fonts.heading`, as one written before the heading slot is, decodes with
  the body slot as its heading slot, to the same theme as today's document for the pairing;
- a document with no `text.label.weight`, `overline.case` or `chip.on`, as one written before
  those choices is, decodes with the body weight, capitals and the wash, to the same theme as
  today's document for the pairing;
- the loader rounds as the emitter does, over several hundred numbers the script rounds with the
  emitter's own `swiftNumber`;
- another format, a format that is not a string, another platform, a malformed value, a
  document that does not list the texture as unsupported, an alpha with more than four
  decimals, a hit target under the floor, a floor under 44 points and a glow whose geometry
  changes between modes are each refused with the error above, and a control height under 44
  points is read as it is.

The test needs `node` and the repository's installed dependencies. Without `node` on `PATH` it is
skipped and says why, and it removes its temporary directory when it ends. The suite runs it:
`packages/theme/src/swift-build.test.ts` runs `swift test --filter PolymorphTokensTests` when
`xcrun swift` exists, and the freshness law (`packages/theme/src/native.test.ts`) compares the
statics in `Examples/` with what the emitter writes, with or without Swift.

## Android: the Compose members

`platforms/android/ui` is a Compose Multiplatform module with two targets from one source set:
`jvm`, Compose for desktop, which compiles and renders on any machine with a JDK, and `android`,
an Android library, which builds where an Android SDK with the API 37 platform is installed. A
machine without an SDK builds, tests and renders the JVM target; the Android target is declared
and configured there but not compiled. `pnpm gate:android` checks the module
([verification.md](verification.md), "The Android gate"); with an SDK it also builds the Android
library and runs the accessibility audit, which composes every states fixture entry with
Android's Compose runtime under Robolectric and reads the nodes it publishes, as TalkBack reads
them.

The foundation (`PolymorphUI.kt`) is the Compose counterpart of the SwiftUI one:

- **The theme.** `LocalPMTheme` holds the pairing (`PMThemes.default` until the app provides
  one), and `LocalPMDark` the mode (the system's until the app sets it). A member reads both
  through `PM.theme` and `PM.dark`, and a colour role through `.color`, which resolves it in the
  mode. `ProvidePMTheme(theme)` provides both and the Material bridge at an app's root;
  `ProvidePMTheme(theme, dark = theme.preferredDark)` draws the pairing in its own mode, as the
  web draws a first visit: dark for `terminal`, and the device's mode for a pairing whose
  `defaultMode` is `system`.
- **The Material bridge.** `PMMaterialTheme { … }` is a `MaterialTheme` built from the pairing:
  its colour scheme from the colour roles (the accent as primary and secondary, info as tertiary,
  the surface as its own tint, so a tonal elevation does not shift a surface's colour), its
  fifteen type styles from the text and display steps, its shapes from the radii, and its minimum
  touch size from the hit target. A member draws Material's components (a dropdown menu, a
  navigation drawer) inside it, so they wear the pairing, and nothing else builds a Material
  theme; a scrim Material draws takes `bg.scrim`. A member's own press is a ripple from the touch
  point in the recipe's active fill (`PMPressLayer`), its elevation the pairing's shadows
  (`pmShadow`, drawn with Compose's `dropShadow` and `innerShadow` from each layer's offset, blur,
  spread and colour), and its shape the pairing's radii, not Material's defaults.
- **Focus and actions.** Keyboard focus draws the focus ring (`pmFocusRing`, `focus.width` in
  `border.focusSolid` at `focus.offset`, inside the part's edge by default) on every part that
  takes it. Compose places it as the web does, by the part's shape: inside the edge by default,
  past a border that carries state; inside a solid fill with a gap, in the colour the label laws
  hold on the fill (Button's solid cells, a selected day, a current SectionNav or
  TableOfContents item); and around a part that cannot hold the line, `spacing.s1` out: a
  control too small for it (Checkbox, Radio, Switch, Slider's thumb, Carousel's dots) and a part
  whose box is its text (a link, a tab, a disclosure's trigger, a step, a sort header). SwiftUI draws the
  ring only on fields, frames and panes, all inside the edge. A control's click or toggle sits
  before the modifier that clears its semantics, because a clearing modifier drops what the
  modifiers after it add. The harness checks every node in every member and window: a node whose
  role is Button, Checkbox, RadioButton, Switch, Tab or DropdownList has its click action, a
  radio button or tab its selected state, and a checkbox or switch its toggle state; a Button,
  Checkbox or Switch member's root also has its role and its disabled state.
- **Touch areas.** A pressable part smaller than the hit target reserves it in its layout
  (`Modifier.pmHitTarget()`), on both axes, or on one where a container reserves the other and
  centres the part on it (an embedded button inside a field's own hit area). Android publishes a
  node's touch area less what a later sibling covers and what lies outside the window, so
  Compose's own extension of a small pressable to 48dp, which changes no layout, is cut wherever a
  neighbour or an edge is near. Parts drawn side by side (a carousel's dots, a time's segments, a
  stepper pair, a field's chips) are a hit target apart, and their drawn size stays the recipe's.
  The room this takes changes the spacing a recipe draws, so each member's spec records its
  Android measure ("On Android" in `tag-input.md`, `number-input.md`, `time-input.md`,
  `month-input.md`, `duration-input.md`,
  `citation.md`, `markdown.md`, `rich-text-content.md`, `prompt-input.md`, `attachment-chip.md`,
  `source-list.md`, `banner.md`, `list.md`, `section-nav.md`, `table-of-contents.md`, `tree.md` and
  `diff.md`),
  and Carousel, whose dot rail changes form, is adapted.
- **Field names.** A text field's name is on a node inside the editable one (`pmFieldName`),
  where Material's text field draws its label, and TalkBack reads it with the field. It is never
  the editable node's own content description, which TalkBack reads in place of what was typed;
  Compose publishes no hint and no labelling relation for a text field.
- **Overlay bodies.** An overlay's body (a Dialog's, a Drawer's, a Popover's panel) is the panel's
  one scroll region (`PMOverlayBody`). Compose cannot measure a vertical scroll inside another, so
  a ScrollArea or a ChatThread inside the body scrolls the body through `LocalPMOverlayScroll`
  rather than nesting its own: the body draws the ScrollArea's rail over its viewport and the
  ChatThread's jump control at its foot.
- **Announcements.** What a member says without showing it (a copy's outcome, a list's count, a
  file's upload, a value removed) goes through `PMAnnouncement(text)`, a polite live region that
  takes no room in the layout and is one pixel square inside, because Android leaves a node with
  no size out of the accessibility tree.
- **Right to left.** A member's own layouts place their children with `placeRelative`, so a row,
  a grid, a split, a page's regions and a header's actions mirror in a right-to-left layout as
  Compose's rows do. SplitPane's drag and arrow keys follow its start pane to the right, and what
  a member draws at an edge (a rail's border, a guide, a pending ribbon) is drawn at the start
  or end edge of the layout direction. What reads left to right in every language keeps its
  direction: TimeInput's hour, minute and day period. ColorInput's picker mirrors, as a slider
  does (`color-input.md`): its plane and rails are drawn, touched and placed from the start edge.
  A chevron turned by a quarter turns the other way, because its glyph is mirrored. The harness
  renders every fixture entry right to left as a third pass (`Harness.rightToLeft`), and
  `RightToLeftTest` holds these cases to it.
- **Identity.** `Modifier.pmMember(name, attributes)` puts the member on its root as a semantics
  property (`PMMemberKey`) and as the node's test tag, `member:<Name> key=value…`, the Swift
  identifier's format, which UI Automator reads when the app sets `testTagsAsResourceId`.
- **The defaults a spec names** are `PMStrings`, in English, generated into `Strings.kt` from
  `packages/native/src/strings.ts`, which holds each to the spec that names it; an app provides
  its translations through `LocalPMStrings`. The SwiftUI members read the same list, generated
  into `Strings.swift`, where each default is looked up through `String(localized:comment:)` in
  the app's string catalog.
- **The recipes' numbers.** A measure the recipe writes as a multiple or a part of a token, a
  breakpoint in rems, a sheet's height, an opacity and a length the content decides are generated
  into `Recipes.kt` (`PMRecipe`) from the recipes' CSS, and ConversationPage's split from the web
  member's source (`packages/native/src/recipes.ts`), so a member multiplies the theme's step by
  the recipe's number rather than a copy of it. The same numbers are generated into
  `Recipes.swift`.
- **Brand marks.** Each provider's mark is generated into `Brands.kt` from the engine's
  `BRAND_DRAWINGS`, path for path with the provider's published colours, as `Brands.swift` is;
  `PMBrandMark` draws it (`PolymorphUIImages.kt`, with the image gateway and the colour model
  ColorInput draws in).
- **Recordings.** AudioPlayer plays through the media player the app provides
  (`LocalPMAudioEngine`, `PolymorphUIAudio.kt`), over `MediaPlayer` or Media3, as it provides its
  image loader, because neither exists on the JVM target. The SwiftUI member plays with
  AVFoundation's `AVPlayer` itself.
- **Videos.** VideoPlayer draws the player view the app provides (`LocalPMVideoEngine`,
  `PolymorphUIVideo.kt`), usually Media3's `PlayerView` with its own controls, captions and full
  screen, because the published module depends on no media library. The member draws the poster
  beneath it and the failure card in its place, and with no engine provided it draws the failure
  card. The SwiftUI member is AVKit's player view, with the platform's controls, full screen and
  picture in picture.
- **Framed images.** ImageEditor frames the picture the app's image loader gives, and writes its
  export through the encoder the app provides (`LocalPMImageEncoder`, `PolymorphUIImages.kt`),
  over `Bitmap.compress` or Skia's encoder, because no encoder runs on both targets. The export is
  drawn from the picture at its natural size by the stage's own drawing (`pmDrawFramed`). The
  SwiftUI member encodes with ImageIO itself.

A member is `object PM<Member> : PM<Member>Rendering` beside its states fixture, and a screen
calls the generated composable of the same name with the props as arguments:
`PMButton(label = "Save", onClick = actions::onSave)`. Every member with a file in
`ui/src/main/kotlin` is drawn, and `packages/native/src/kotlin-pending.ts` lists the rest. An
adapted member renders as `design/platforms/android.json` says: Dialog full-screen below 30rem of
window and centred above, or a bottom sheet below 30rem when its `presentation` is `sheet`;
DataTable a list below Material's medium window width and a table above; Stat without its
spark. Toast spans the window below 30rem and is the recipe's corner card above. Menu,
ContextMenu and SplitButton's menu are a bottom sheet of actions below 30rem and a dropdown above
(a context menu's at the press point), and Toolbar's overflow menu is the dropdown at every width, as
an app bar's overflow is; Popover and MultiSelect's checklist are a modal bottom sheet
below 30rem and anchored above, and ColorInput's picker is that Popover; ConfirmDialog is a modal
bottom sheet at every width, and so is each step of a Tour, which points at no part of the screen
because `Tour.Target` has no native contract, and so is NotificationCenter's list, opened from its
bell. The bottom sheet is Material 3's, on the pairing's
sheet surface (`PMBottomSheet`), and the anchored panel a popup on the overlay surface (`PMAnchoredPanel`), both
in `PolymorphUIPresentation.kt`. Drawer, adapted, is the bottom sheet on a phone, and a start or end
drawer a side sheet in a dialog window above 30rem. Table is a list below Material's medium window
width, each body row's cells stacked under the first, and a table above. SplitPane is a pager of
its two panes below that width and the split above; a page that measures its own room asks for the
split directly (`LocalPMSplitPaneLayout`), as ConversationPage does from a 48rem page. Citation is
its mark as a link, without the hover preview, which touch cannot open. Carousel's dots are a hit
target apart, and a rail with more dots than fit between its buttons shows whole dots and snaps to
them when a drag ends.

### Charts on Android

The chart members draw with Compose's own layout and canvas (`Layout`, `drawBehind`, `Path`, and
`drawText` with a `TextMeasurer`). Android has no charting framework of its own, where iOS has
Swift Charts. A charting library was not taken, because its axes, ticks and labels are its own
numbers, its styling is a theme object of its own, and its release line moves apart from
Compose's; a consumer adds no dependency for the charts.

- **The engine's numbers.** `PolymorphUIChartMath.kt` holds the chart engine's arithmetic and the
  d3 arithmetic under it, ported once: d3-array's `ticks`, `nice` and `bin`, d3-scale's linear,
  band, sqrt and time scales, d3-time's intervals, d3-shape's stack offsets, its linear,
  monotone-x and step-after curves and its arc with corners and pad, and the engine's `scales.ts`,
  `series.ts`, `geometry.ts`, `cartesian.ts`, `annotations.ts`, `readout.ts`, `reading.ts`,
  `paths.ts` and `polar.ts`. Each member file ports its own model (`PMBarChartModel` from
  `bar-chart.ts`). The geometry is in dp where the engine's is in CSS pixels.
- **Held to the web's.** `node packages/native/bin/chart-vectors.js` writes what the engine gives
  for a set of inputs, and each member's model at measured boxes, to
  `platforms/android/ui/src/test/fixtures/chart-vectors.json`. `packages/native/src/chart-vectors.test.ts`
  holds the file to the engine, and `ChartMathTest` and `ChartModelTest` hold the port to the
  file, so a change to the engine's arithmetic fails one side until both agree.
- **Times** are read in the civil calendar with no time zone, as Material's date pickers read a
  date: a date-only string is that date's midnight, and a timestamp with an offset is read at its
  instant. The engine reads both in the device's zone, so a time axis agrees with the web's
  wherever the zone is UTC, and elsewhere differs only for a timestamp near midnight.
- **Words** go through `PMChartText` (`PolymorphUIChartText.kt`), which formats with the Java class
  library both targets run on (`java.text`, which `KOTLIN_MEMBER_IMPORTS` admits in that file):
  decimals, percents and currencies in the locale, rounding a half away from zero as `Intl` does;
  a day or a week as the locale's medium date without its year; a month as its short standalone
  name; a quarter in the catalog's notation. In `en-US` every number and date prints as the web
  prints it, which the vectors hold, and `ChartTextTest` holds the formatter to the table the
  engine and SwiftUI are held to. A currency takes `currencyDisplay`: the locale's symbol, the
  ISO code, or the narrow symbol, which the class library does not have, so it is the symbol
  English writes in the currency's own country with a region prefix taken off a lone sign ("¥",
  "$", "R$"). The class library has no plural currency names either, so `name` writes the ISO
  code where the web writes "12.00 US dollars". Android's class library has no compact notation,
  so `compact` is the short scale's `K`, `M`, `B` and `T` after the locale's figures in every
  locale. An app formats a figure as its charts do with `PMValueFormat.string(value, locale)`.
  The English catalog is `PMSpecDefault.chartMessages`, with `chartRangeMessages` and
  `chartGridMessages` for the members whose empty sentence differs.
- **The frame** is the web's: the plot region at the size's height, its y gutter as wide as its
  widest tick label, `space.2` from the plot, its x axis one line of `text.xs` and a `space.1`
  under it, then the legend and the twin's toggle. In a right-to-left layout the gutter is at the
  right and the marks keep their physical places, as the web lays them out. The estimate of a
  word's width the engine thins labels by follows the font scale, so a larger font keeps fewer
  labels rather than letting them collide. The plot answers an intrinsic query with no width, so
  a row that asks its children's intrinsic widths measures it without throwing. DonutChart's
  centre is text laid out over the plot (`PMFigure` for its value), in a box as wide as the square
  inscribed in the hole.
- **The reading.** The plot is one focus stop, named by the chart's label, its state description
  the reading or, with nothing read, the summary sentence. A hardware keyboard walks it as the
  web's keys do. A touch reads the position under the finger, as a pointer's hover does on the
  web, and a tap on the position already read calls `onSelect`; with `onSelect`, TalkBack's double
  tap activates the reading. Each reading position is a node of its own over its hit area, named
  by what the reading says there, so TalkBack reaches every datum by swiping or by touch, and the
  table twin holds them all. The reading is announced in a polite live region as it moves. A
  legend key that hides its series is a checkbox, checked while the series shows, as a filter
  chip is, where the web's is a toggle button. A brush, on a member with `onBrushEnd`, is a long
  press and a drag.

## Emitting a screen to Compose

A screen spec whose `platform` is `android` emits one Kotlin file, written to the contract by
`packages/spec/src/emit-kotlin.ts`:

```sh
pnpm emit platforms/android/examples/relay/Screens/inbox.json                # Kotlin to stdout
pnpm emit platforms/android/examples/relay/Screens/inbox.json app/src/main/kotlin/dev/acme/relay/InboxScreen.kt
```

The MCP tool `emit_screen` does the same for a `.kt` path, and so does `polymorph emit`. A
directory with no `package.json` or `polymorph.json` that holds `settings.gradle`,
`settings.gradle.kts`, `build.gradle` or `build.gradle.kts` is a project for Android screens, and
it takes a `.kt` screen and nothing else, as a Swift package takes only a `.swift` one. The file declares the
package its directory names under the source root (`…/kotlin/dev/acme/relay/` is `dev.acme.relay`,
and a `java/` root counts the same), so the app's own types beside it need no import; printed, or
written outside a source root, it declares none. It declares four things, and nothing else:

| Declaration | What it is |
| --- | --- |
| `data class InboxModel` | `val loadStatus: PMLoadStatus`, then every input whose type is not a function, in the spec's order, each with its `doc` as KDoc; an enum for a literal union nested in it; and an empty `companion object`, which the app extends (`InboxModel.placeholder`) |
| `interface InboxActions` | one `fun` per function input, in the spec's order, its parameters named as the TypeScript signature names them; an action the app may leave unset is a `val` of a nullable function type. None is `suspend` |
| `@Composable fun InboxScreen(model: InboxModel, actions: InboxActions)` | the spec's tree, the root archetype handed `model.loadStatus` |
| `object InboxInert : InboxActions` | every action doing nothing, so an app compiles before it wires its store; an action that answers returns the empty value of its result |

The member package decides every Kotlin name and type. The emitter reads each member's props,
their order and their types from
`platforms/android/ui/src/generated/kotlin/dev/polymorph/ui/Contracts.kt`, and the members the
package draws from `Members.kt` (both read by `readNativePackage(root, 'android')`). A member is
the composable `Members.kt` declares for it, its props as named arguments in the contract's order
and a `children` slot as a trailing lambda: `PMCard { PMStat(label = model.label, value =
model.value) }`. A compound part is the composable of its joined name, `PMSettingsRowGroup`. A
literal is written in the package's terms: `"sm"` is `PMControlSize.Sm`, `"variant": "ghost",
"tone": "neutral"` is `appearance = PMButtonAppearance.GhostNeutral`, a structured object is the
class its prop holds, a list is `listOf(…)`, a number is a `Double` (`1.0`), and text drawn where a
view goes is Material's `Text("…")`, which takes the style and colour the member around it
provides. A required action is bound as a reference, `actions::onNewTicket`, and an optional one,
an input typed `(() => void) | null`, as itself: `onRetry = actions.onRetry`. A value is passed
as it is, and where `Members.kt` declares several composables for a member, the emitter calls the
one the spec's props take, as on iOS. What the contract has no place for is refused with a
`KotlinContractError`, as on iOS, and validation holds the spec to the same faults. The file is
laid out at 100 columns with Kotlin's four-space indent and trailing commas, and the same spec and
path give the same bytes.

The example's inbox emits this, trimmed:

```kotlin
data class InboxModel(
    val loadStatus: PMLoadStatus,
    /** Already filtered and sorted. */
    val tickets: List<Ticket>,
    val summary: QueueStats,
    val columns: List<PMDataTableColumn<Ticket>>,
    val sort: PMDataTableSort,
    // … isFiltered, resultCount, query, status, statusOptions, priority, priorityOptions, emptyState
) {
    companion object
}

interface InboxActions {
    fun onSortChange(sort: PMDataTableSort)
    fun getRowId(ticket: Ticket): String
    fun onRowClick(ticket: Ticket)
    fun onNewTicket()
    // … onClearFilters, onQueryChange, onStatusChange, onPriorityChange
}

/** Relay's ticket queue — a filtered, sortable table under a page header. */
@Composable
fun InboxScreen(model: InboxModel, actions: InboxActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        actions = {
            PMButton(icon = PMIconRole.Add, label = "New ticket", onClick = actions::onNewTicket)
        },
        // … emptyState, filters (a PMFilterBar: its PMSearchInput and two PMSelects), summary
        title = "Inbox",
    ) {
        // Rung 2, declared: A queue is scanned rather than read, so more rows in the same viewport
        // is worth more here than the breathing room the rest of the product gets. …
        PMDensityScope(`as` = PMDensityScopeAs.Section, value = PMDensityScopeValue.Compact) {
            PMDataTable(
                columns = model.columns,
                data = model.tickets,
                emptyState = model.emptyState,
                getRowId = actions::getRowId,
                label = "Tickets",
                onRowClick = actions::onRowClick,
                onSortChange = actions::onSortChange,
                sort = model.sort,
                stickyHeader = true,
            )
        }
    }
}

object InboxInert : InboxActions {
    override fun onSortChange(sort: PMDataTableSort) {}
    override fun getRowId(ticket: Ticket): String = ""
    // … every other action, doing nothing
}
```

The app renders the screen from a store, a `ViewModel` that holds the model and implements the
actions. This is the example's store
(`platforms/android/examples/relay/src/main/kotlin/dev/polymorph/examples/relay/InboxStore.kt`):

```kotlin
class InboxStore(private val service: TicketService, private val router: Router) :
    ViewModel(),
    InboxActions {
    private val state = MutableStateFlow(InboxModel.placeholder)
    val model: StateFlow<InboxModel> = state.asStateFlow()
    private var all: List<Ticket> = emptyList()

    override fun onSortChange(sort: PMDataTableSort) = refilter { copy(sort = sort) }
    override fun getRowId(ticket: Ticket): String = ticket.id
    override fun onRowClick(ticket: Ticket) = router.open(Destination.Ticket(ticket.id))
    override fun onNewTicket() = router.open(Destination.NewTicket)
    override fun onRetry() {
        viewModelScope.launch { load() }
    }
    // … the filters: change the model, then refilter

    suspend fun load() {
        state.update { it.copy(loadStatus = PMLoadStatus.Loading) }
        try {
            all = service.tickets()
            // `Empty` only while a filter hides every ticket.
            refilter(settle = true) { copy(summary = QueueStats.of(all)) }
        } catch (error: CancellationException) {
            throw error
        } catch (error: Exception) {
            state.update { it.copy(loadStatus = PMLoadStatus.Failed(error.message.orEmpty())) }
        }
    }
}

@Composable
fun InboxRoute(store: InboxStore) {
    val model by store.model.collectAsState()
    LaunchedEffect(store) { store.load() }
    InboxScreen(model = model, actions = store)
}
```

The route is the app's code, so the coroutine, the collected state and the router live there and
never in the screen.

### The example and how it is checked

`platforms/android/examples/relay/` is a Gradle module of the build in `platforms/android`,
`:examples:relay`, beside `ui`. It builds the JVM target only, as the member module's harness
does, so it needs no Android SDK.

| Path | |
| --- | --- |
| `Screens/` | Relay's inbox, new-ticket and settings screens for Android: the iOS screens with `platform` and `name` changed. `packages/spec/src/emit-kotlin.test.ts` pins their emissions as snapshots, emitted as if every member were drawn, and holds each screen's faults against the package as it is to exactly the members Compose does not draw. The inbox is the screen the example compiles. |
| `src/main/kotlin/…/InboxScreen.kt` | Emitted from `Screens/inbox.json` by `pnpm emit:examples` (`scripts/emit-examples.mjs`, which writes both platforms' examples); never edited by hand. `pnpm emit:examples --check` and `emit-kotlin.test.ts` fail when it differs from what the emitter writes. |
| `src/main/kotlin/…/Ticket.kt`, `InboxStore.kt` | The app's own code: the `Ticket` and `QueueStats` types the spec names, the store, the router and the route. |
| `src/test/kotlin/…/InboxRenderingTest.kt` | Renders `InboxScreen` through the member module's harness (`ui/src/test/kotlin/…/Harness.kt`, with the semantics walk of `ui/src/commonTest/kotlin/…/SemanticsAudit.kt`, the two files of `ui`'s tests the module compiles) at a phone's width under the default pairing in light mode, in each of the four load states as the store reaches them, at the page's whole height, and writes `platforms/android/.snapshots/Examples/Relay/inbox.<state>.png`. |
| `src/test/kotlin/…/InboxStoreTest.kt` | Holds the store's load status to the load: a filter changed while the queue loads or after it failed keeps that state, the status is `Empty` only while a filter hides every ticket and `Ready` for an empty queue, and `onRetry` loads again after a failure. |

`pnpm gate:android` runs `:examples:relay:jvmTest` after the member module's tests, and
`emit-kotlin.test.ts` runs the same task through the build's wrapper, `platforms/android/gradlew`,
where the wrapper's JDK is 17 or later and its Gradle is already downloaded, or `PM_GRADLE=1`
allows the download; elsewhere it is skipped, with the reason in its title. The page scrolls, so
the test reads how far its column scrolls from the semantics tree and renders the screen that much
taller than a phone, which draws the whole page.

## The red rules on iOS and Android

The red rules hold an app's own SwiftUI and Compose code to the decisions the vocabulary owns, as
the web's hold TSX: no colour, font or length written out, no style on a member, no platform
control, gesture, glyph, animation or chart where the system has its own.
[rules.md](rules.md#the-red-rules-on-ios-and-android) lists the rules, what each reads and what
the `PMBespoke` zone lifts. A member's own source is never read by them: the members are held by
their laws ([verification.md](verification.md)).

### On iOS

The Swift package an app already adds by URL offers two plugins. `PolymorphLint` checks a target
on every build. In a package manifest, the app's target names it:

```swift
.target(
  name: "App",
  dependencies: [.product(name: "PolymorphUI", package: "polymorph")],
  plugins: [.plugin(name: "PolymorphLint", package: "polymorph")]
)
```

In an Xcode project it is the target's Build Phases, Run Build Tool Plug-ins, `PolymorphLint`, and
Xcode asks once to trust it. Each build then reads the target's Swift files, shows each finding at
its line in Xcode's issue navigator or in `swift build`'s output, and fails on an error.
`PolymorphLintCommand` runs the same rules on demand: `swift package polymorph-lint` over every
source target of a package but its tests, `--target <name>` for one, and `--inventory` for the
declared exceptions. In Xcode it is in the project's context menu.

The tool is built for the Mac from the package's sources, once, and depends on nothing but
Foundation: it reads Swift with a lexer of its own rather than SwiftSyntax, so an app resolves no
other package and meets no SwiftSyntax version another dependency pins. An app that applies no
plugin builds none of it. The plugin's command declares one output, a Swift file holding a
comment, so the build runs the check again only when a source changes.
`platforms/ios/Lint/Package.swift` holds the tool, the plugins and their tests, and the root
`Package.swift` offers the plugins over the same sources.

### On Android

The checks are an artifact beside `:ui`, published from the same tag. The app's module adds one
line:

```kotlin
dependencies {
    lintChecks("com.github.metamorph-labs.polymorph:lint:v<version>")
}
```

or `lintChecks("dev.polymorph:lint")` in a build that includes this one. Android Studio runs the
checks in the editor as it runs its own, and `./gradlew lint` fails on an error, as Lint's
`abortOnError` does by default. The jar is compiled against the Lint API of the Android Gradle
plugin this build uses (`com.android.tools.lint:lint-api` 32.2.1, for plugin 9.2.1), and Lint loads
it with that API and its own Kotlin standard library, so the app's build gains no dependency. A
`lint.xml` or a baseline can still turn a check off for a module: that is the module's
configuration, as an ESLint config is the web app's, and no annotation or comment in a source does
it.

## Charts on iOS

On iOS, Swift Charts draws the marks, the axes and the gridlines of every chart member except
RadarChart and Treemap, which SwiftUI shapes draw, because Swift Charts has no radial scale and no
mark that tiles a box by area. What a chart shows is the chart engine's (`packages/engine/src/charts/`),
and `PolymorphUI+Charts.swift` ports each part of it that makes a number or a word: the series'
slots, the stacks, a value axis's domain and ticks (d3's `nice` and `ticks`), a time axis's nice'd
domain and ticks on the local calendar (d3's time intervals) and the granularity its labels and
rows take from the tick step, the bins, a heatmap's steps and arms, a funnel's shares and fit, a
treemap's tiling and plates, which band and edge labels fit by the engine's estimate of their
width, which end labels a line keeps, and the sentences. Each member hands those values to Swift
Charts, so a chart on iOS spans the same domain and prints the same ticks, totals, shares and
words as on the web. `ChartVectorTests` holds the port to the engine's vectors
(`packages/native/src/chart-vectors.ts`), and `ChartScaleTests`, `ChartReadingTests` and
`ChartModelTests` hold it to the cases the states fixtures meet.

Swift Charts decides where a band sits on its scale, the shape of a monotone curve, and what
happens to a label that still collides, which happens only where a word is wider than the
engine's estimate of it.

The reading is the platform's. The plot is one accessibility element named by the chart's label,
whose value is the reading where the reader is and the summary sentence at rest, where the web
has a polite live region. VoiceOver's swipe up and down walk every position in reading order,
which reaches every mark with one dimension, a double tap calls `onSelect`, the escape gesture
clears the reading, and the audio graph plays the series. Touch has no hover, so a tap reads a mark
and a tap on the mark read calls `onSelect`. A LineChart's or an AreaChart's brush by touch is
Swift Charts' range selection, two fingers on iOS. A hardware keyboard has the web's keys: the
arrows, Home and End, Up and Down where the member walks a second axis, Shift with an arrow for the
brush, Return, Space and Escape; a key that is not the chart's, such as Escape with nothing read,
is left to the page, and keyboard focus leaving the plot clears the reading.

Not drawn on iOS: the marks' entrance (`chart.marks` in `design/motion/motion.json`) and the eased
lift of the other marks while one is read, which change at once. The frame's refetch fade is
drawn, and Reduce Motion removes it. The agent bridge belongs to a web page (`docs/agents.md`).

## What is here

| Part | Where | State |
| --- | --- | --- |
| The platform map | `design/platforms/`, held by `packages/registry/src/platforms.test.ts` | in use: the registry, the system card and the spec validator read it |
| Screen specs for a platform | the `platform` field of `polymorph-screen/1` | validated: an absent member is a fault |
| Token packages | `platforms/ios` (Swift), `platforms/android` (Kotlin), `platforms/dart` | the house pairings as values, generated by `pnpm emit:native`; see [theming.md](theming.md) |
| A run-time theme on iOS | `PMTheme(tokenDocument:)` | reads a server's token document into a `PMTheme` |
| The screen contract | `design/native/screen-contract.md` | the specification a native screen and the members it composes are held to |
| The SwiftUI screen emitter | `packages/spec/src/emit-swift.ts`, `pnpm emit`, the MCP tool `emit_screen` | writes a spec for `ios` as a model, an actions record and a view against the generated contract; `platforms/ios/Examples/Relay` compiles and renders Relay's inbox and new-ticket form |
| The Compose screen emitter | `packages/spec/src/emit-kotlin.ts`, `pnpm emit`, the MCP tool `emit_screen` | writes a spec for `android` as a model, an actions interface, a composable and the inert actions against the generated contract; `platforms/android/examples/relay` compiles and renders Relay's inbox |
| The SwiftUI members | `platforms/ios/Sources/PolymorphUI`, checked by `pnpm gate:ios` | the foundation (`PMLoadStatus`, `\.pmTheme`, the icon gateway, the defaults the specs name) and its further files of shared parts (`PolymorphUI+<Topic>.swift`); every native or adapted member's props and rendering protocol, the defaults the specs name (`PMStrings`) and the recipes' numbers (`PMRecipe`), generated from the registry by `pnpm native:contracts`; every member with a file in `Sources/PolymorphUI`, each with its states fixture; the rendering harness, and the accessibility audit on an iPhone simulator. The members the iOS map marks native or adapted that have no view are listed in `packages/native/src/pending.ts`, and its `PLATFORM_GAPS` lists what a member cannot do on iOS that its contract asks, with the reason; see [verification.md](verification.md) and [platforms/ios/README.md](../platforms/ios/README.md) |
| A starter app for iOS | `platforms/ios/Starter`, checked by `pnpm gate:ios` | a package and an Xcode project that `polymorph init --platform ios` writes a new app from: AppShell with two destinations, a pushed page, Settings, one emitted page, a unit test and a UI test ([An app's frame](#an-apps-frame)) |
| The red rules for app code | `platforms/ios/Lint` (the Swift tool and its two plugins), `platforms/android/lint` (the Android Lint checks), checked by `pnpm gate:ios` and `pnpm gate:android` | an app applies `PolymorphLint` or adds `lintChecks`; each holds the repository's example apps to the rules ([above](#the-red-rules-on-ios-and-android)) |
| The Compose members | `platforms/android/ui`, checked by `pnpm gate:android` | the foundation (`LocalPMTheme`, the Material bridge, `PMMember`, the icon gateway, `LocalPMStrings`) and its further files (`PolymorphUI<Topic>.kt`); every native or adapted member's props, rendering interface and composable, the defaults the specs name (`PMStrings`) and the recipes' numbers (`PMRecipe`), generated by `pnpm native:contracts`; every member with a file in `ui/src/main/kotlin`, each with its states fixture; the rendering harness on the JVM target, and the accessibility audit on the Android target under Robolectric. The members without a view are listed in `packages/native/src/kotlin-pending.ts`; see [platforms/android/README.md](../platforms/android/README.md) |

Not here: a SwiftUI view for the members `pending.ts` lists, and a Compose view for the members
`kotlin-pending.ts` lists. A screen for a platform that uses a member the platform does not draw
is a fault until it is drawn. The charts draw through Swift Charts, except RadarChart and Treemap, which Swift
Charts cannot draw and SwiftUI shapes draw instead ("Charts on iOS", above), and on Compose's
canvas on Android ("Charts on Android", above). A native app can also draw with the tokens directly: every
colour, length, type step and motion value the web uses is in the token package as a value.
