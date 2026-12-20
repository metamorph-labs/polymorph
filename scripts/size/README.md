# scripts/size

Fixture applications for `pnpm size`. It builds each one as a consumer's Vite would: against the
published builds of `@polymorph/engine`, `@polymorph/react`, `@polymorph/react-ui`,
`@polymorph/vue`, `@polymorph/vue-ui`, `@polymorph/svelte`, `@polymorph/svelte-ui`,
`@polymorph/solid`, `@polymorph/solid-ui`, `@polymorph/angular` and `@polymorph/angular-ui`
(each package's `dist/`), with the theme compiled at
build time by `@polymorph/engine/vite`. The Svelte packages ship their components as source, so the
fixture's own Svelte compiler compiles them, as an application's does. The Solid fixture is built
the way a Vite application with Solid's plugin (`vite-plugin-solid`) is built: the Solid packages
resolve by their `solid` export condition to the source they ship in `dist/source/`, and the plugin
compiles it. The Angular fixture is linked as the Angular CLI links an application: Angular's
linker (`packages/angular-ui/scripts/linker.mjs`, the CLI's own transformer) turns the partial
declarations the Angular packages ship, one flat module per entry point (`dist/fesm2022/`), into
definitions. It reports absolute size, size above the framework's native-control floor and the
files requested at load. It fails when a fixture exceeds any ceiling in `budgets.json`. A byte
ceiling is the measured size plus the headroom `headroom.mjs` states; request counts are exact.
`pnpm size --rebase` writes them from a measurement. A ceiling that rises needs `--reason`, which
is kept as the entry's `reason`.

`routes.json` holds the ceilings of the docs site's routes that are tools with code of their own,
Studio among them. `pnpm site` measures them on the site's build and holds them to these ceilings,
with the same headroom (`scripts/site/route-budget.mjs`), and `pnpm site --rebase` writes them.
`pnpm size` does not read the file.

A bundled fixture's JavaScript is what the page fetches as it loads: its entry and every chunk
the entry imports statically. A chunk only a dynamic import names is fetched when the page asks
for it and is not counted. The one such chunk is the drawings of the icon roles the page never
names (`docs/consuming.md`, the icons a page ships).

An elements fixture (`elements-*.html`) is a page with no build, so it is not built: `pnpm size`
reads the files `@polymorph/elements-ui`'s build writes to `dist/cdn/` and measures what a browser
fetches for the page, each file gzipped on its own because each is a request of its own: the
scripts the page names and every module they import, the chunk the loader imports for each
`poly-*` tag the page writes, the implementation that definition starts and both static closures,
and the stylesheets it links. A page that links `polymorph-base.css` also fetches the stylesheets
the definition starts and each chunk waits for, which the measure reads from the chunks.
`elements-button`, `elements-agent` and `elements-screen` link the base
stylesheet, as the page `polymorph init --framework elements` writes does, and `elements-all` links
`polymorph.css`, which a page that loads `polymorph-all.js` needs.

| Fixture | What it measures |
| --- | --- |
| `react-floor` | React alone: the baseline every React application ships |
| `vue-floor` | Vue and one native button: the floor subtracted from each Vue fixture |
| `svelte-floor` | Svelte and one native button: the floor subtracted from each Svelte fixture |
| `solid-floor` | Solid and one native button: the floor subtracted from each Solid fixture |
| `angular-floor` | Angular and one native button: the floor subtracted from each Angular fixture |
| `elements-floor` | the no-build loader and theme with no member: the floor subtracted from each elements fixture |
| `button` | one member from `@polymorph/react-ui`, with the icon gateway and the compiled theme |
| `list-page` | an archetype with a table: the motion engine, presence and the layout members |
| `dialog` | an overlay: the motion engine plus Radix's dialog behaviour |
| `select` | a field with a popup list: Radix's select behaviour and its positioning, which a page pays once for every such field |
| `phone` | PhoneInput: a text field and the country picker, a Combobox, so React Aria's combobox and Radix's popover |
| `screen` | a small screen: three Badges, a Button and a Dialog with a description and a footer, in a Stack and an Inline. `vue-screen`, `svelte-screen` and `solid-screen` are the same screen in those frameworks, so the four compare |
| `icons` | a React page that draws one icon its code names and one whose role arrives in the address, so no module names it. `vue-icons`, `svelte-icons` and `solid-icons` are the same page in those frameworks. The static-page check opens the four in a browser (`pnpm size <fixture> --emit=<dir>` writes one as a page) |
| `many-members` | fourteen members that compose from the same conventions (focus, motion), kept in the bundle by a list: what a page with many members carries of each shared recipe |
| `runtime-engine` | `@polymorph/engine` admitting a theme in the browser, with no React. This is the cost of runtime theming, which an application pays only if it uses it |
| `runtime-screen-selective` | a React run-time screen with Stack, Heading and Button selected through `createScreenMembers`: the renderer, only those members and only their generated metadata |
| `vue-button` | Vue's runtime and one member from `@polymorph/vue-ui` (`vue-button.ts`, rendered with `h`), with the Vue foundation's icon gateway and the compiled theme |
| `svelte-button` | Svelte's runtime and one member from `@polymorph/svelte-ui` (`svelte-button.ts`, mounted with `mount`), with the Svelte foundation's icon gateway and the compiled theme |
| `svelte-dialog` | Svelte's runtime, a Button and a Dialog from `@polymorph/svelte-ui`: the motion engine plus Zag's dialog machine |
| `svelte-hand` | the `svelte-screen` screen written by hand (`svelte-hand.svelte`): a native `<dialog>`, three chips and a button with a stylesheet of their own. It imports nothing of Polymorph, and is what `svelte-screen` is compared with |
| `solid-button` | Solid's runtime and one member from `@polymorph/solid-ui` (`solid-button.ts`, rendered with `render` and `createComponent`, which is what `<Button label="Save" />` compiles to), compiled from the source the `solid` condition resolves to, with the Solid foundation's icon gateway and the compiled theme |
| `elements-button` | a page with no build that writes one `<poly-button>` (`elements-button.html`): `prepaint.js`, `polymorph.js` and the modules it imports, Button's chunk and what Button composes, and the stylesheets the page links, `polymorph-base.css` and the plain theme sheet |
| `elements-all` | the same page loading `polymorph-all.js`, every element in one file, with the same stylesheets. The file fetches nothing later, so it holds the syntax highlighter's tokenizer and every grammar it lists, about 22 kB of its JavaScript, which `polymorph.js` fetches one language at a time |
| `elements-agent` | the `elements-button` page with `<html data-agent="on-call">`: what it fetches before any tool is called, which is the `elements-button` page and the two chunks the setting fetches, its registration and the tools' definitions |
| `elements-screen` | a page with no build that writes one `<poly-screen>` holding a document in its `<script type="application/json">` (`elements-screen.html`): what `elements-button` fetches, the chunk the first `<poly-screen>` to connect imports and what that imports (the run-time renderer, the walk, `parsePartial` and the vocabulary table), and the chunk of each member the document names |
| `angular-button` | Angular's runtime, zoneless, and one member from `@polymorph/angular-ui` (`angular-button.ts`, created with `createComponent` in an application from `createApplication`, which is what `<pm-button label="Save" />` in a root component renders), linked from the partial declarations the packages ship, with the Angular foundation's icon gateway and the compiled theme |
| `agent-bridge` | a React page with a Checkbox and a Button that creates an agent bridge (`@polymorph/engine/agent`) and registers its tools with WebMCP: the bridge's runtime, its tools, the name computation, and the registry each member registers with |

A fixture fails, whatever its size, when it ships the agent bridge and its source does not import
`@polymorph/engine/agent`, and when it imports the bridge and the bridge's marker is missing from
its JavaScript, because the first check would then find nothing. A page with no build ships the
bridge exactly when it loads `polymorph-all.js`, which holds the bridge with every member, or
states `data-agent="eager"`. A page that loads `polymorph.js` with no setting, or with
`data-agent="on-call"`, does not: the bridge is a chunk it fetches when it calls `loadAgentBridge`
or a tool, and the measure counts what a page fetches without a call. The measure follows a
setting: with `on-call` it counts the chunks `polymorph.js` imports for it that hold no bridge,
and with `eager` the bridge's as well. The marker is the name of the event a
step dispatches (`polymorph:agentchange`), which a minifier keeps. A page without the bridge
carries no React member handles: React begins registering mounted members when the first bridge is
created and removes those handles when the last bridge is disposed. The root carries only the
small bridge-presence signal that activates them.

Four more checks fail a fixture whatever its size.

- Its stylesheet states a rule twice. A recipe that composes from another
  (`composes: focusRing from '../conventions/focus.module.css'`) is compiled with the other's rules
  in front of its own, so a build that writes one stylesheet per recipe would write the focus
  convention into every recipe that composes from it. The vocabularies' builds write each recipe's
  own rules only, and a recipe's module imports the stylesheet of each recipe it composes from
  before its own (`packages/recipes/build/composed-once.mjs`). `many-members` is the fixture that
  shows it: with the rules repeated its stylesheet is 173 kB before compression, and with each
  stated once 102 kB.
- Its JavaScript holds the prose that describes a motion pattern. `design/motion/motion.json`
  describes each pattern in words, and the engine reads three numbers from that section. The
  engine's build writes the file without the prose (`packages/engine/motion-runtime-data.ts`),
  which is about 1.3 kB of every page that animates.
- It draws nothing that animates and its JavaScript holds the motion engine. The fixtures are the
  Button pages and the pages of their own (`STILL` in `scripts/size.mjs`). A bundler drops the
  engine from such a page. A page with no build fetches whole chunks, so the check holds that the
  chunk every elements page fetches reads nothing of the motion engine: the Solid foundation's one
  convention that does (`useDeparture`) is a module of its own.
- Its JavaScript holds the drawing of an icon role it never names. The engine's Vite plugin keeps
  in a page's glyph table the roles the page's modules name
  (`packages/engine/src/icon/named.ts`), so a fixture built with it does not load the `delivery`
  role's truck. The Angular fixture is built without the plugin, and a page with no build fetches
  a table for whatever its markup names, so the check leaves those out.

`pnpm size --why` attributes each fixture's JavaScript to the packages it came from, and with
`--modules` it lists a bundled fixture's largest modules, each with its bytes in the minified
bundle and its share of the gzipped size. Naming fixtures (`pnpm size vue-button dialog`) measures
only those. Naming a fixture also measures its floor. A ceiling is raised only with the reason in
the same commit.

In `svelte-screen`, of 56.0 kB of JavaScript, Svelte's runtime is about 17 kB, Zag's dialog machine
with its focus trap about 17 kB, the glyph data of every icon role about 6 kB, the motion engine
about 5 kB, and the members, the foundation and the engine's conventions the rest. `svelte-hand`,
the same screen by hand, is 12.9 kB, all of it Svelte's runtime. `screen`, `vue-screen` and
`solid-screen` divide the same way over their own runtimes.

`button` and `elements-button` carry the name tip with which every icon-only Button shows its label
on hover and keyboard focus (`nameTip` in `@polymorph/engine`, `design/components/button.md`). One
delegated page controller serves every tipped control; mounting another Button adds one map entry,
not another set of DOM listeners. SplitButton, CopyButton, AvatarButton and Pagination use the same
controller, and the Vue, Svelte, Solid and Angular Button fixtures carry the same behaviour under
their ceilings.

The three pages that load `polymorph.js` also carry the theme runtime's mode code, so
`elements-button`'s JavaScript ceiling is 45 kB, `elements-agent`'s 47 kB and `elements-screen`'s
89 kB. `polymorph.js` hands the runtime the house systems' default modes as it runs
(`hydrateMode`), so a `<poly-mode-switch>` shows the mode the page opened in, and a page whose
preference is System follows the device when it changes. Without the call the runtime is part of
ModeSwitch's chunk, and a page with no ModeSwitch does not fetch it. With it the runtime is a chunk
every page fetches, 0.78 kB gzipped, and the attribute names it writes are a chunk of 0.23 kB,
which the charts share. The three pages measure 44.4 kB, 46.6 kB and 88.4 kB, against 43.4 kB,
45.6 kB and 87.3 kB without it.

`runtime-engine`'s JavaScript ceiling is 54 kB, and the fixture measures 53.6 kB against 52.6 kB
before three choices a system or a palette may state: the pin for the accent gradient's second
colour, the heading weights and the alignment of numeric columns (`docs/theming.md`). Each adds to
the schema an admitted system is read with and to what derives its tokens, and all of it is in the
bundled theme a page that admits a system at run time ships.

The ceilings of `vue-button`, `svelte-button`, `solid-button` and `angular-button` are each set
to a measurement of the fixture, rounded up to the next kilobyte, with ten percent added.

In `vue-button`, Vue's runtime is about three quarters of the JavaScript, and the glyph data of
every icon role, which the Vue gateway ships as data where the React `button` fixture carries
`lucide`, is most of the rest. A member's compound parts are attached with a pure call, so a
member the application does not import is dropped with its parts and its machine.

In `svelte-button`, Svelte's runtime is about four fifths of the JavaScript, and the glyph data of
every icon role, which the Svelte gateway ships as data as the Vue gateway does, is most of the
rest. The vocabulary's index imports
every member, and an application that imports one member carries only that member and what it
composes, because the package declares only its stylesheets and its index as side effects.

`solid-button`'s ceilings cover the path a Vite application with Solid's plugin takes, the
source under the `solid` condition. The browser build (`dist/index.js`, the `browser` and
`import` conditions), which a bundler without Solid's plugin takes, measures the same, because the package's own build compiles it with the same plugin and the
fixture's minifier writes both alike. Solid's runtime is about three fifths of the JavaScript, and
the foundation, most of it the glyph data of every icon role, which the Solid gateway ships as data
as the Vue gateway does, is most of the rest. The member itself is about four kilobytes before
compression, because Solid compiles its markup to templates and its bindings to direct DOM writes.
The fixture measures 17.1 kB, so its ceiling is 19 kB. About a fifth of a kilobyte of that is the
foundation's hydration conventions (`packages/solid/src/conventions/hydration.ts`), which keep a
member to the order a server counted its elements in. Every member reaches them as it is created
and as it resolves a slot, and a page that never hydrates ships them too, because Solid decides
whether it hydrates while the page runs.

In `angular-button`, Angular's runtime is about five sixths of the JavaScript. The member, the
foundation it needs (the member context, the slot directives and the glyph data of every icon
role) and their recipe rules are the rest. The CSS is smaller than the other fixtures' because the members' recipes are in their
components' styles, which Angular adds to the page at run time, and the stylesheet carries only the
theme.

`agent-bridge`'s ceilings are its measurement rounded up to the next kilobyte, with about a
kilobyte added, as the other React fixtures' are. The bridge and its tools are about five
kilobytes of its JavaScript; the rest is what the `button` fixture ships, and Checkbox with its
Radix behaviour.

The ceilings of `elements-button` and `elements-all` are set the same way, from the measurement
of each. In `elements-button`, about four fifths of the JavaScript is what `polymorph.js` brings
before any member renders: Solid's runtime, the Solid foundation's slot conventions with the motion
values they read, the loader and the definitions table, which names every tag's
attributes so the page can define every tag at once (`polymorph.js` itself, about a quarter of the
JavaScript). `@internationalized/date`, which the temporal codecs read ISO dates and times with, is
not on the page: the codecs are a module of their own, which only a member that takes a date or a
time imports, so the date library comes in the chunks of those members. Button's chunk and
Badge's, which Button composes, are under two kilobytes, and Icon's chunk is mostly the glyph data of every icon role. No other member reaches the page, because each element imports its Solid member by the
member's own module rather than by the Solid vocabulary's index, which attaches every compound's
parts. The page's ceiling is its measurement rounded up to the next kilobyte (above). About a
quarter of a kilobyte of the page is the Solid foundation's hydration conventions, which the Solid members carry and an element never
uses, because an element renders its member in the browser. The CSS is `polymorph-base.css`, the
recipes loaded with the member chunks and the theme sheet. `elements-all` is the Solid
vocabulary whole with Solid's runtime, the elements' bridge and the agent bridge; its largest third-party parts are the
editing library RichTextInput's editor is built on, about ninety kilobytes of the file, Zod and
Culori, from the theme engine, and Zag's date picker (`pnpm size --why elements-all`). A page
that loads `polymorph.js` fetches the editor only when it uses `poly-rich-text-input`, because the
editor is in that element's chunk.

`elements-screen`'s ceilings are set as `elements-button`'s are, from its measurement, 87.3 kB,
rounded up to the next kilobyte: 88 kB, and 89 kB with the theme runtime's mode code (above). Of
the 87.3 kB, 1.2 kB is three things the run-time screen does on
the page: the reader returns the model's prose and the state of the document's fence, the walk and
the shared checks refuse every address for a host that takes none, and the vocabulary table names
the measures a chart's summary receives. `pnpm size --why elements-screen` shows no package the
page did not already fetch. About two fifths of its JavaScript is
the run-time screen: the vocabulary table with the core's shared modules, which name every member's
props, parts and lawful cells and hold the checks every document passes (addresses, the depth
limit, and which prop or field receives a callback; about 27 kB, the largest part), the walk with the renderer and `parsePartial` (about 8 kB),
and the chunk `<poly-screen>` imports (about 1 kB). The validator and the card are not on the page:
they are chunks of their own, which `polymorph.js` imports when a page calls `check()` on a
`<poly-screen>` or calls `loadScreen`. The rest is the `elements-button` page and the chunks of the
members the document draws. `polymorph.js` holds `<poly-screen>`'s element, about a kilobyte, and
imports nothing of the screen until a page writes one. The measure reads the document's members
from the page's JSON, and finds the chunk `<poly-screen>` imports by the event its renderer
dispatches (`poly-action`), as it finds the bridge by its marker; an agent setting's chunks are
counted without the screen's.

`list-page`'s JavaScript ceiling is 78 kB and `agent-bridge`'s is 78 kB. Each measured 77.0 kB
against a ceiling of 77 kB, and now measures 77.2 kB and 77.1 kB. `pnpm size --why` shows no package
either page did not already ship. About 0.6 kB of each, before compression, is the glyph data of two
icon roles, `signout` and `location`, which every page that draws an Icon carries with the other
roles. The rest is code the page's members and the React foundation gained, about 0.3 kB and 0.2 kB
before compression.

`elements-screen`'s JavaScript ceiling is 91 kB: it measures 90.1 kB, up from 88.5 kB, and the
ceiling is the next kilobyte. The run-time screen now reads a spec's `$each` and `$when`, about
2 kB of `@polymorph/spec` before compression, and the vocabulary table names the props the members
gained. `pnpm size --why elements-screen` shows no package the page did not already fetch.

`elements-all`'s ceiling is its measurement, 455.2 kB, rounded up with a kilobyte added: 457 kB, up
from 412 kB (it measured 398.6 kB before the run-time screen). `polymorph-all.js` holds every
element and everything a page might load, and now holds the run-time screen as well: about 36 kB of
it draws (the vocabulary table, about 22 kB, the walk with the rule for what receives a callback,
the renderer and `parsePartial`), and about
11 kB checks a document and builds a prompt (the validator, about 7 kB, and the card, about 4 kB).
The validator and the card stay in the one file because the build that writes it cannot leave them
out alone: it inlines every dynamic import (`codeSplitting: false`), and with splitting turned on it
also splits the agent setting's two chunks and the bridge out of the file, and puts Solid's runtime
and the modules the drawing shares in a chunk the file imports at once, so the one file would no
longer be one request. Keeping those in would take static imports of modules the engine does not
publish. A page that wants the validator and the card as chunks of their own loads `polymorph.js`.

`elements-agent`'s ceilings are set as `elements-button`'s are, from its measurement. Its JavaScript is
`elements-button`'s and the two chunks its setting fetches: the registration, under a quarter of a
kilobyte, and the tools' definitions with the code that registers them, about two kilobytes, most
of it the three tools' descriptions. The bridge is not among them. `polymorph.js` holds the code
that reads the setting on every page, under half a kilobyte, which imports nothing until a page
states a setting the browser can use.

`elements-agent`'s JavaScript ceiling is 48 kB. The page's way back and its refresh give PageHeader
and eight page archetypes their props and events (`backLabel`, `onBack`, `onRefresh`,
`refreshing`, `refreshLabel`), and `polymorph.js` carries every element's definition, about
0.06 kB more gzipped. That took the page from just under its 47 kB ceiling to 47.0 kB.
`elements-button`, the same page without the setting, measures 44.8 kB against its 45 kB.

`list-page`'s CSS ceiling is 9 kB. The fixture measures 8.0 kB, just over its 8 kB: the page header,
the table, the heading and the empty state gained rules for the record header, a heading's drawn
size, a seated header control and the narrow paddings, which the page's stylesheets carry whether
or not the page uses them.

The four elements pages share one stylesheet, `polymorph.css`, and its ceiling is 53 kB on each:
it measures 52.6 kB. Beside the rules above, it carries AppShell's resizable rail (the handle, its
line and hit area, and the column's bounds) and the code colours' token rules. `elements-all`'s
JavaScript ceiling is 633 kB: it measures 632.5 kB against 628 kB, which held the tokenizer and every
grammar. The rest is the rail's handle (`rail-resize.ts` in the engine, about 1.5 kB gzipped,
with each element's definition of the new prop) and the members' new props. `elements-screen`'s is
92 kB: it measures 91.1 kB, as the run-time screen's vocabulary table names the new props.

Six ceilings are set with Toolbar, ToggleGroup, SortableList, VirtualList, EventCalendar,
NotificationCenter, VideoPlayer, SiteHeader, SiteFooter, PricingTable, FeatureGrid, Testimonial,
EmojiPicker, Reactions, Listbox, TransferList and SignaturePad in the vocabulary. Each is the
fixture's measurement rounded up to the next kilobyte, and `pnpm size --why` shows no package a
page did not already ship.

`button`'s JavaScript ceiling is 68 kB: it measures 67.1 kB. VideoPlayer's controls draw five
icon roles of their own (`volume`, `muted`, `captions`, `fullscreen` and `fullscreen-exit`), and
every page that draws an Icon carries every role's glyph.

The four elements pages' stylesheet ceiling is 61 kB: `polymorph.css` with the theme sheet measures
60.7 kB against 52.6 kB without those members. The sheet holds every recipe, whichever members a
page uses, so it holds theirs.

`elements-button`'s JavaScript ceiling is 47 kB, `elements-agent`'s 49 kB and `elements-screen`'s
95 kB: they measure 46.6 kB, 48.8 kB and 94.9 kB. `polymorph.js` names every tag's attributes so
a page can define every tag at once, and it names those members' elements. Icon's chunk holds
VideoPlayer's glyphs. `elements-screen` also carries the run-time screen's vocabulary table, which
names the members' props, parts and lawful cells. A page fetches a member's own chunk only when it
writes that member's tag.

`elements-all`'s JavaScript ceiling is 678 kB: it measures 677.7 kB against 632.5 kB without those
members. `polymorph-all.js` holds every element, so it holds each of them whole, with the engine
modules they use: the sortable list's drag and keyboard moves, the calendar's layout, the virtual
window, the signature's strokes, the emoji table and the video conventions.

`agent-bridge`'s JavaScript ceiling is 79 kB, `elements-screen`'s 97 kB and `elements-all`'s
682 kB. They measured 77.6 kB, 94.9 kB and 677.7 kB, and now measure 78.5 kB, 96.1 kB and
681.2 kB. `pnpm size --why` shows no package any of the pages did not already ship. Each page
draws a member that holds a value (Checkbox in `agent-bridge`, Input in `elements-screen`), and
such a member follows the form it is in: a disabled fieldset disables it and a reset puts back its
first value. The engine module that does this (`packages/engine/src/conventions/fieldset.ts`) is
1.1 kB compressed, a chunk of its own on an elements page, and a page with no such member does
not fetch it: `button`, `dialog` and `elements-button` measure what they did. The rest of
`elements-all`'s 3.5 kB is each member's own reset and the hidden inputs of the six members that
gained a `name`.

`runtime-engine`'s JavaScript ceiling is 56 kB and `elements-agent`'s 52 kB. The theme engine reads
a palette's pins and checks each pinned pair against its contrast floor, and the page's
`polymorph.js` exports `defineIcons` for a brand's icon set. Each fixture measures 0.2 kB above its
ceiling before, with no new dependency.

The ceilings of every fixture built with a Polymorph member are their measurements rounded up to
the next kilobyte, and those measurements are lower than the paragraphs above record, for three
reasons. A recipe's rules reach a page once (the check above). A page's glyph table holds the
roles its modules name, where it held every role's drawing, about 5 kB of each React, Vue, Svelte
and Solid fixture: `button` measures 63.0 kB, `vue-button` 29.1 kB, `svelte-button` 24.1 kB and
`solid-button` 15.8 kB. And an elements page links `polymorph-base.css` and fetches the
stylesheet of each chunk it loads, so `elements-button`'s CSS is 7.2 kB, theme included, where
`polymorph.css` made it 61.0 kB; `elements-all` links `polymorph.css` and keeps that ceiling.
`angular-button` is built without the engine's Vite plugin and holds every drawing. So
`elements-agent`'s JavaScript ceiling is 47 kB, below the 52 kB the paragraph above records.

`many-members`' CSS ceiling is 13 kB: it measures 12.1 kB. A convention's module imports its own
stylesheet, so a member that reads a convention's class without composing from it has the rule.
