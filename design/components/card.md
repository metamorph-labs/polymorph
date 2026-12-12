# Card

Card is a bounded surface, a region of `--pm-bg-surface` that groups related content.
It is structural. Its opinion about a header is an optional title, the same heading
Dashboard.Panel draws, and, for a card that stands for one record, a header row of the parts
List.Item has (§The record). It has no footer opinion (compose with Stack/Inline inside). It
is one of the two components that accept an instance patch.

## Anatomy

```
[root <div>] — a single padded surface; children compose freely (vocabulary only), one under another
  [title <h2|h3|h4>?] — only with title: the section-heading recipe, before the children
  [stretched <a>?] — only with href: covers the surface, named by label

a record with a header part (leading, description or trailing):
[root <div>]
  [header <div>] — one row, before the children
    [leading?] — a mark: an Avatar or an Icon
    [text: [title <h2|h3|h4>?] [description <p>?]] — the name over its line
    [trailing?] — at the row's end: a Badge, or a control in a card with no link
  children
  [stretched <a>?]

with media:
[root <div>] — the surface, unpadded, clipping what it holds to its corners
  [media <div>] — edge to edge at the top: an Image, or a Carousel of them
  [body <div>] — the padding the card has without media
    [title <h2|h3|h4>? | header <div>?]
    children
    [stretched <a>?] — covers the surface, or the body when the media holds a control
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `children` | vocabulary content | — | drawn one under another, in the order given, with no gap of their own, as block content flows; a Stack gives them one. On iOS and Android several children stack the same way |
| `title` | `string` | — | the card's heading, drawn before the children in the section-heading recipe that Dashboard.Panel and SettingsRow.Group use. A titled card needs no Dashboard around it and no heading of its own inside it. In a record it is the record's name, drawn as a name (§The record) |
| `headingLevel` | `2 \| 3 \| 4` | `2` | the title's element: 2 renders `<h2>`, 3 `<h3>`, 4 `<h4>`. Never 1, because PageHeader owns the page's `<h1>`. The level follows the outline, not the look: every level draws the same recipe |
| `description` | `string` | — | one line under the title that says what the record is: a role, an owner, a place, a count. It wraps and is never cut. Makes the card a record |
| `leading` | vocabulary content | — | one mark before the title: an `Avatar` or an `Icon`. Not a control: in a linked card the link covers it, and in any card a mark is read, not pressed. Makes the card a record |
| `trailing` | vocabulary content | — | one member at the end of the title's row: a `Badge` for the record's status. In a card with no link it may be a control, such as a `Menu` behind a `Button`; a linked card's link covers it, as it covers the children (§The record). Makes the card a record |
| `size` | `'sm' \| 'md'` | `'md'` | the card's inset. `md` is the surface inset, for a panel of a page. `sm` is the pane inset and one step less room under the title, for a card that is one of many: an issue on a board, a picture in a grid, a person. Nothing else changes with it |
| `patch` | `{ p?, px?, py?, radius? }` | — | the instance patch, rung 3 of the exception ladder (`docs/rules.md`); token names only (SpaceStep / RadiusStep enums), recorded by the inventory |
| `as` | `'div' \| 'section' \| 'article'` | `'div'` | semantics passthrough |
| `href` | `string` | — | makes the card navigate, using the stretched-link contract below |
| `label` | `string` | required with `href` | the navigation's accessible name, required because the covering link has no text of its own. The types enforce the pair: `href` without `label` does not compile (as with Button's disallowed grid cells) |
| `onNavigate` | `(href: string) => void` | — | with `href` only: the routing seam (`link.md` §Routing). Given, a click on the card that the browser would follow in this tab goes to the app's router instead; a click with a modifier key or another button stays the browser's |
| `media` | vocabulary content | — | a picture at the top of the card, edge to edge and clipped to the card's corners: an Image, or a Carousel of Images (§The media). In a linked card its controls stay operable and a press on the picture opens the card |

Attributes: no `data-bespoke`, like every other member. There are no variants: **depth
is the theme's axis, not the card's prop.** An "outlined vs elevated card" choice at
call sites would re-decide depth on every screen, which is the drift this system
exists to prevent. A linked card carries `data-interactive`, the name Table.Row uses
for the same fact. Every card carries `data-size`.

## The record

A card that stands for one thing (a project, a person, an album, a customer's story) is a
record. It says what the thing is, and the card decides how that is drawn: a mark, a name, a
line under the name, a status, and in the children the rest, such as a measure. Without this
an application composes the hierarchy from Stack, Heading, Text, Avatar and Badge, and each
screen decides it differently.

**What makes a record.** A card with `href`, or with any of `leading`, `description` and
`trailing`. A linked card is a record because it opens one thing. A card with a `title` and
none of these is a section of a page, and its title stays the overline.

**The parts are List.Item's.** `leading`, `description` and `trailing` have List.Item's names
and its rules (`list.md`): one mark before the text, one line under the title, one member at
the row's end. A record drawn in a list is a List.Item, and the same record drawn as a card is
a Card with the same props, so an application moves a record between the two without
renaming anything. `meta` is not taken: a card has room for its facts in the children.

**The name.** A record's title is drawn as a name: Heading's `md` step (`text.md` size and
line height, the heading family and weight) in `--pm-text-primary`, in the case it was written
in. It is the same in a small card and in a card with media. `md` is the body's size, so a
smaller name would be smaller than the text it heads, and a record whose name is the weakest
line on the card is the fault this form removes. A larger name is a section heading's, and a
grid of records is not a grid of sections.

**The line under it.** `description` is `text.sm` in `--pm-text-secondary`, one step under the
name, as List's line is one step under its title.

**The row.** The header is one row: the mark, the name over its line, and the trailing part at
the row's end, `--pm-space-3` apart, as a List row. The mark is centred on the text. The
trailing part stands on the name's first line, one name line tall, so beside a name of two lines
it reads as the name's status and does not sit between the name and its line. It sits before the
children with the room a title alone has under it (`--pm-space-4`, or `--pm-space-3` in a small
card), and in a card with no children it has none, so the card's inset is the same on every
side.

**Long text.** The name and the line wrap, and a word longer than the row breaks. Neither is
cut: a cut name hides which record the card is, and a card has no tooltip to give it back. The
header never widens the card. The mark and the trailing part keep their size, and the text
takes the rest. Where the row cannot hold the text at List's least measure beside the trailing
part, the trailing part goes to a line of its own at the row's end.

**The outline.** The title is a heading at `headingLevel`, as every Card title is. A grid of
records under the page's `<h1>` keeps the default `2`; a grid under a section heading of its
own passes `3`. The line, the mark and the status are not headings.

**A linked record and its controls.** The stretched link covers the card, its header
included. The mark and a trailing `Badge` are under it, and a press on them opens the card. A
control in `trailing` is under it too, so it cannot be reached, and the development warning a
control in the children gives is given for it (§The interactive card). A record that needs a
command and a destination has no `href`: its `trailing` holds the command (a `Menu`), and the
destination is a link of its own in the children or a press on its media. The one place a
linked card holds controls is still its media.

**Members that draw a Card.** Dashboard.Panel, SettingsRow.Group, Dashboard's stat cards and
AuthPage's form card draw a Card as a section of a page, not as a record. They take none of the
record's parts and pass none through: Dashboard.Panel's title stays the overline, and the others
draw no Card title. A record inside one of them is a List.Item, because cards do not nest.

On iOS and Android the record is drawn the same way: the header row before the children, the
name in Heading's `md` step, the line under it, the mark and the trailing part beside them at
their own size, and the text wrapping in the width they leave. The trailing part is centred on
the text there, as the mark is, and not on the name's first line. The trailing part stays in the
row on a phone, where a card is as wide as the screen. The pressable layer of a linked card
covers the header, as it covers the body. `size` gives the pane inset there too.

## Inside the card

A Card publishes its inset as `--pm-surface-bleed`. A Table or a List that is a child of the
card reaches the card's edges: it is drawn as wide as the surface, and its first and last
columns, or its rows' sides, take the card's inset, so their text starts where the card's title
does and their rules cross the whole card. A layout that divides the card's width (`Inline`,
`Grid`) or has padding of its own, a padding patch on the card, and a List's own row reset it
to nothing, so only a table or a list that spans the card reaches its edges. The table's and
the list's own specs say how each takes it (`table.md`, `list.md`).

## The interactive card

Navigation only. `href` renders a stretched `<a>` positioned over the whole surface
and named by `label`, so the card is one large target without becoming a button. The
contract rules out most other uses:

- **No `onClick`-only card.** A card that performs an action is really a different
  member. By decision, there is no button-card element here.
- **Nested interactive content is a dev-warning.** The stretched link covers the
  surface, so a control under it cannot be reached. A card that needs both navigation
  and inner controls is a composition problem, not a z-index problem. The header's parts
  are under the link too, so a control in `trailing` warns as one in the children does
  (§The record). The one place a linked card holds controls is its media, which the link
  does not cover (§The media).
- **Selection cards belong to ChoiceCard.** Choosing is not navigating, and ChoiceCard
  defines the whole selection treatment once: border weight + `confirm` glyph, never
  colour alone.

Text in a linked card cannot be drag-selected, because the link is on top. This is the
cost of the pattern, accepted here once so that screens do not re-argue it.

The stretched link routes as Link does (`link.md` §Routing). An app with a router passes
`onNavigate`, and the card hands it the clicks that would navigate this tab, with the browser's
navigation stopped. On iOS and Android a press on the card calls `onNavigate` with `href` in
place of the environment's link opener (`openURL`, `LocalUriHandler`); without it, the opener
opens `href`. **On iOS and Android** Swift and Kotlin cannot pair two optional parameters, so a
Card given `href` without `label` stops when it is first drawn: a failed `precondition` on iOS, as
Swift refuses an index out of range, and `IllegalArgumentException` on Android, as Compose refuses
an argument out of its range, where the web's types refuse it at compile time.

## The media

`media` is the picture a card opens with: a product's photograph, a listing's photographs, an
article's lead picture, a file's preview. It is drawn above the title and the children, as wide
as the surface and touching its top edge, inside the border. The card clips it to its own
corners, so its top corners follow the card's radius, a patched one too. The card's padding is
the body's under it, so the title and the children keep the inset a card without media has, and
a padding patch pads the body and leaves the media edge to edge.

The media's height is its picture's: an Image with `aspectRatio` holds its box before the
picture loads, and a Carousel is as tall as its slides and its controls row. The card sets no
ratio, because the ratio is the picture's, and a grid of cards whose pictures share one ratio
lines up their titles. `fit="cover"` fills the box and crops; Image's default, `contain`, shows
the whole picture.

**In a linked card.** The stretched link covers the surface, and it keeps one name and one tab
stop. What it covers depends on the media:

- A media part that holds no control, such as one Image, is under the link. A press on the
  picture is a press on the link, with the browser's own handling of it: a modifier key opens a
  tab, and the context menu is the link's.
- A media part that holds a control, such as a Carousel's Buttons and dots or its viewport, is
  not under the link: the link covers the body. The media's controls take their own presses, a
  swipe pages the Carousel, and the keyboard reaches each control. A press on the media that
  lands on none of its controls, such as on a slide's picture, is handed to the link as its
  click, with the button and the modifier keys it had, so the picture still opens the card and
  the routing seam reads it as a click of the link's own.

The focus order is the drawing order: the media's controls, then the link, which is the card's
last stop. The card's focus mark is drawn while the link has focus, and not while a control in
the media has it, because that control draws its own. The development warning for interactive
content stays for the body: a control in the media is lawful, and one in the body is still under
the link.

A Carousel slide is not a link of its own. The card is the destination, and its picture opens
it.

On iOS and Android the media is drawn above the padded body and clipped to the surface's shape.
The card's pressable layer covers the body, so the media's controls and a Carousel's swipe stay
the media's, and a tap on the media that lands on none of its controls opens the card, as the web
hands it to the link. VoiceOver and TalkBack reach the link by its `label`, after the media.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| surface | bg `--pm-bg-surface` · border `1px solid --pm-border-subtle` · radius `--pm-radius-lg` · shadow `var(--pm-shadow-raised), var(--pm-shadow-inset-top)` *(the lit fill's top-light, extended from controls to raised surfaces. It matters most in dark mode, where a black shadow cannot separate the panel from the background and a hairline of light along the top edge can. Flat resolves both halves to `none` together)* · padding `--pm-inset-surface` · `--pm-surface-bleed` the same inset (§Inside the card) |
| small (`size="sm"`) | padding and `--pm-surface-bleed` `--pm-inset-pane` · the room under the title or the header `--pm-space-3`. It sets the inset through a property the card's padding and the body's read, so the media rule and a padding patch still decide |
| narrow | in a container narrower than `30rem` (`docs/layout.md`, "Narrow spacing") the inset is the surface inset's narrow companion, `--pm-inset-surface-narrow`, for the padding, the body's padding under media and `--pm-surface-bleed` alike: one space step smaller where the system assigns step 6, 7 or 8, so a phone's page margin and the card's inset do not spend a fifth of the width before the content. The page or the Grid around the card answers, never the card. The small card's pane inset and a padding patch stay |
| title | `text.xs` quartet in the overline case (`--pm-overline-case`) · `--pm-text-secondary` · margin `0 0 --pm-space-4` *(the section-heading recipe, as Dashboard.Panel's title and SettingsRow.Group's draw it: a product has one style for section headings. The case is drawn only; the heading is read as written)* · no margin in a card with no children |
| a record's title (the name) | `text.md` size, line height and tracking · the `text.xl` family and weight (Heading's `md` step) · `--pm-text-primary` · no case change. The same in a small card and under media |
| header | a row · wraps · centred · gap `--pm-space-3` · margin `0 0 --pm-space-4` (`--pm-space-3` in a small card), none in a card with no children |
| header text | a column · gap `--pm-space-1` · grows from `min(2 × --pm-space-10, 60%)` · no minimum width · a long word breaks, so the header never widens the card |
| description | `text.sm` quartet · `--pm-text-secondary` · no margin |
| leading, trailing | never shrink · the trailing part keeps the row's end when it wraps to a line of its own |
| trailing | `align-self: flex-start` · min-block-size one line of the name (`text.md`'s line height × its size), its content centred in it |
| interactive hover | shadow steps one rung up the ladder to `var(--pm-shadow-overlay), var(--pm-shadow-inset-top)`, and the border to `--pm-border-default` (one step up, as Input's hover does; in flat systems, whose shadows resolve to `none`, this is the whole hover) · `cursor: pointer` · transitions per Button's shared state-feedback list, so `box-shadow` animates with the colours |
| interactive focus | the shared focus ring (conventions §4) drawn **on the card** via `:has(.cover:focus-visible)`. The link takes focus, but the card is what the eye tracks. A control in the media draws its own ring, and the card draws none for it |
| with media | root: padding `0` · `overflow: clip`, so what it holds follows its corners. Media: a block, no padding. Body: padding `--pm-inset-surface`, or the padding patch |
| with media, linked, the media holding a control | the body is positioned, so it is the stretched link's containing block and the link covers the body alone |

Derived tokens do the theming. Elevated themes get the shadow from the token. Flat
themes get `none`, and the border does the work. `borders` depth gets hairline
emphasis. The border is present at **all** depths (1px, structural). On elevated
themes it defines the edge under the shadow and stays subtle by role.

Nesting rule: Cards do not nest. A grouped region inside a Card is a Stack with a gap,
or its own screen section, because nested surfaces of the same value break the
elevation grammar. ListPage's body panel is Card's surface recipe (`list-page.md`), so the
rule holds there too: a collection of Cards goes in a ListPage whose `body` is `bare`.

**A nested Card is a dev-warning.** In development, a Card that mounts inside another
Card's surface, or inside a ListPage's panelled body, warns once on mount, naming the rule
and the way out: a Stack inside a Card, `body="bare"` on the ListPage. It reads the DOM, as
the interactive card's warning does, because the outer surface is usually several
components up.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| default | content | — |
| patched padding | `patch={{ p: 4 }}` | inventory records rung 3 |
| patched radius | `patch={{ radius: 'sm' }}` | — |
| as section | `as="section"` | tag |
| titled | `title` | an `<h2>` in the section-heading recipe before the content |
| titled section, level 3 | `as="section"` + `title` + `headingLevel={3}` | an `<h3>`; the section is named by it |
| linked | `href` + `label` | `data-interactive`, stretched `<a>` named by `label` |
| with media | `media` (an Image at a 16:9 `aspectRatio`, `fit="cover"`) + `title` | `data-media`; the media edge to edge at the top, the title in the padded body |
| a Carousel in a linked card's media | `href` + `label` + `media` (a Carousel of three Images) | `data-interactive`, `data-media`; the Carousel's controls take their presses, the picture and the body open the card |
| small | `size="sm"` | `data-size="sm"`; the pane inset |
| a record | `title` + `description` + `leading` (an Avatar) + `trailing` (a Badge) + a Meter | the header row before the Meter; the title drawn as a name |
| a linked record under a picture | `size="sm"` + `href` + `label` + `media` + `title` + `description` + `trailing` (a Badge), no children | the header in the body, under the link; no room under it |
| a record whose name and line are long | `size="sm"` + an unbroken 77-character `title` + `description` + `leading` + `trailing` | both wrap; the card is no wider than the page |
| a record with a control at its end | a record whose `trailing` is a Button, no `href` | the Button takes its own press |

`requiredSelectors`: `[data-interactive]:hover`,
`[data-interactive]:has(.cover:focus-visible)` *(the linked card's hover and focus; the
plain card is a static surface with neither)*.

Where the media is drawn, which element a press on each part reaches and where focus is marked
are held by `cardMediaLaw` (`packages/conformance/src/card-media.ts`). The record's header, its
name's look in each size, the overline a section keeps, the wrapping of a long name and the
press on a trailing control are held by `cardRecordLaw` (`packages/conformance/src/card-record.ts`).
Every web shell's Card test calls both with its adapter.

## Motion

None at rest. The interactive card's hover animates on Button's shared state-feedback
list, where `box-shadow` moves with the colours (`button.md`'s recipes). Nothing else
moves.

## Icons

None.

## A11y

The media is read first, as it is drawn: a picture by its `alt`, a Carousel as its group of
slides. The link is read after the content, as in a card without media.

A record's header is read in the order it is drawn: the mark (an Avatar by its name), the
name as a heading, the line under it, then the trailing part (a Badge as its words, a control by
its own name). A linked record's link is still named by `label` alone, so `label` says where the
card goes ("Open the album Harbour") and the name is not read twice in it.

Semantics come from `as` when the region deserves a landmark; otherwise it is a plain
div. A titled card's title is a real heading at `headingLevel`, so it is in the page's
outline. A titled `section` or `article` is named by its title (`aria-labelledby`), which
makes a section a region landmark; a titled `div` is not named, because a generic element
takes no name. Card never traps or manages focus. The stretched link is a real `<a href>` named
by `label`: one tab stop and one announced name. The card's visible content reads
normally and is never the link's content, because reading a whole card out as one link
name is noise. On iOS a linked card's body is one element, as a list row that navigates is:
its `label` first, then what the body reads, with the link trait. The pressable layer takes
every press on the body, so nothing under it is an element of its own.

## Agent

A card with `href` is one link, and an agent presses it as Link's press does. The press is the
stretched link's own click, so it takes the routing path a person's click takes: with
`onNavigate`, the card stops the browser's navigation and calls `onNavigate(href)`; without it,
the browser follows the link in this tab and the page an agent acts on is left. The member's
element is the stretched link, named by `label`, so a card without `href` is not listed: a person
operates nothing in it, and its content is the application's, read as the page's text. The
`href` is not read, for Link's reason: an address can carry a signed token, and `label` says
where the card goes. A linked card holds no control of its own, so it withholds nothing. A
Carousel in its media is a member of its own, listed beside the card. A record's header adds
nothing to the card's entry: the name and the line are the page's text, and a control in
`trailing` of a card with no link (a Menu) is the application's member, listed on its own.

```agent
action press calls onNavigate when linked
```
