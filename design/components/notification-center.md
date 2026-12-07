# NotificationCenter

The bell in a product's top bar: an icon-only Button that says how many notifications are unread
and opens a panel listing the notifications the product keeps, such as a mention, an assignment or
a finished export. Each one stays in the list until the product removes it, and it stays unread
until the person reads it there.

It is not Toast. A toast reports the outcome of an action the person just took and leaves by
itself; a notification reports something that happened elsewhere and stays until it is read. A
product often raises both for one event: the toast for the person watching, the notification for
the one who was away. It is not Menu either: its rows are things to read, not commands. It rests
on Popover, composed, so the panel's surface, its anchoring, its focus on open and close and its
dismissal are Popover's; its rows are List's.

The first version leaves out tabs or filters in the panel, actions on a notification other than
reading and opening it, notification settings, and grouping by day. A product that needs them
composes `Popover` and `List` itself.

## Anatomy

```
[root <span>]
  [trigger — Button ghost/neutral, iconOnly, icon "notification", with a count]
  [status — role="status", visually hidden]
[panel — Popover's, aligned to the trigger's end]
  [header: [heading — Heading level 2, size md: label] [read-all? — Button ghost/accent sm]]
  [body — scrolls, aria-busy while loading]
    [List labelled by label]
      [List.Item]*  leading: [mark: [unread dot?] [avatar | icon well]]
                    title (a link with href, a button with onSelect, else text)
                    description? · meta: time? · trailing: [read — Button iconOnly sm] | [read space]
    | [placeholder — three Skeleton rows]   (loading, nothing loaded)
    | [EmptyState]                          (nothing to show)
    [more? — Button ghost/neutral sm]
```

## API

```ts
interface NotificationAvatar {
  name: string     // the person or workspace the notification is from; Avatar's initials and name
  src?: string     // their picture
}

interface NotificationItem {
  id: string                     // unique in the list; onRead and onSelect report it
  title: string                  // what happened: "Ada mentioned you in Billing"
  description?: string           // one supporting line, two at most on the web
  time?: string                  // already formatted by the app, as List's meta is: relativeTimePhrase
  read: boolean                  // the person has read it
  avatar?: NotificationAvatar    // who it is from; drawn in place of icon when both are given
  icon?: IconRole                // what it is about, for a notification from the product itself
  href?: string                  // where it opens; the row is a link
}

interface NotificationCenterMessages {
  unread: (label: string, count: number) => string  // the trigger's name while something is unread; default "Notifications, 3 unread"
  unreadMark: string                                // the unread dot's words; default "Unread"
  markRead: string                                  // a row's control; default "Mark as read"
  markAllRead: string                               // the header's command; default "Mark all as read"
  empty: string                                     // the empty panel's title; default "No notifications"
  loading: string                                   // the panel while its first window loads; default "Loading notifications"
  more: string                                      // the command under the list; default "Load more"
}

interface NotificationCenterProps {
  label: string                                // names the trigger, the panel, its heading and its list: "Notifications"
  items: NotificationItem[]                    // newest first, as the product loaded them
  unreadCount?: number                         // the unread count the product knows, when it is more than it loaded
  onRead?: (id: string) => void                // a person marks one read; each unread row offers the control
  onReadAll?: () => void                       // a person marks every one read; the header offers the command
  onSelect?: (id: string) => void              // a person opens one; without href the row is a button
  onNavigate?: (href: string) => void          // the routing seam for a row with href (link.md §Routing)
  open?: boolean                               // controlled when given
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  loading?: boolean                            // a window is loading: the first one, or the next under the list
  hasMore?: boolean                            // the product has more than items holds
  onLoadMore?: () => void                      // a person asks for the next window, which the app appends
  messages?: NotificationCenterMessages        // the localization seam: every key, or none
}
```

Attributes: none of its own. The body carries `aria-busy="true"` while `loading`, and the panel
and the trigger carry Popover's (`data-state`, `aria-expanded`, `aria-haspopup`).

**The count.** The trigger's count is `unreadCount` when it is given, and otherwise the number of
items that are not `read`. A product loads a window of its notifications, often only once the
panel opens, but knows the unread total from the start, so the bell would undercount without
`unreadCount`. The count is Button's (`button.md`): past 99 it draws "99+", at zero it draws
nothing, and `messages.unread` names the trigger with the whole number. At zero the trigger is
named by `label`.

**Reading.** The product owns which notifications are read; the member holds none of it. Each
unread row draws the unread dot and, when `onRead` is given, the read control, which calls
`onRead` with the row's id. The product sets `read` on the item, and the row draws as read. The
header's command, shown when `onReadAll` is given and something is unread, calls `onReadAll`.
Opening a row does not call `onRead`: a product marks a notification read where it opens it,
which is often on its server, and calling both would mark it twice.

**Opening a row.** A row with `href` is a link, and `onNavigate` takes a click that would navigate
this tab, as List's items do. A row without `href` is a button when `onSelect` is given, and text
otherwise. `onSelect` is called with the row's id on either. Opening a row closes the panel, as a
command closes a Menu, so the panel does not stay over the page the row opened.

**More.** With `hasMore`, a command under the list asks for the next window: it calls
`onLoadMore`, and the app appends to `items`. While `loading`, the command is busy and keeps its
place and its focus. With nothing loaded, `loading` draws three placeholder rows in the list's
place. With nothing loaded and nothing loading, the panel draws its empty state.

**Focus that loses its control.** A control that leaves the panel while it holds focus hands it
on, so a keyboard reader keeps their place. A row's read control hands it to the read control of
the unread row that took its place, else the one before it, else the row's title
(`focusAfterListRemoval`, as FileUpload's remove control does). The read-all command hands it to
the first row's title, and the more command to the title of the first row the window added. A
row whose title is text hands focus to the panel.

**A new arrival.** When the count rises after the member mounts, the status says
`messages.unread` with the new count, politely, and focus stays where it is. A rise that arrives
as a load ends is the window the person asked for, and is not announced.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | `display: inline-flex` · nothing drawn |
| trigger | Button `ghost`/`neutral`, `md`, `iconOnly`, icon `notification`, with its `count` |
| panel | Popover's (`popover.md`), `align="end"` |
| content | a column · `inline-size: calc(min(calc(var(--pm-space-10) * 4), calc(100vw - var(--pm-space-3) * 2)) - var(--pm-inset-pane) * 2)`, so the panel is 384 wide and holds a 320 window · `max-inline-size: 100%` |
| header | a row, centred, ends apart · gap `--pm-space-3` · min block-size `--pm-control-height-sm`, so the row keeps its height when the command leaves · padding-block-end `--pm-space-3` |
| heading | Heading level 2, `size="md"` |
| body | `border-block-start: 1px solid --pm-border-subtle` · margin-inline and margin-block-end `calc(var(--pm-inset-pane) * -1)`, so the rows' rules and fills cross the panel and the list scrolls to its foot · padding-inline `--pm-inset-pane` with `--pm-surface-bleed: --pm-inset-pane`, so a row's text starts where the heading does (`card.md`) · `max-block-size: min(calc(var(--pm-space-10) * 5), calc(100dvh - var(--pm-space-10) * 3))` · `overflow-y: auto` · `overscroll-behavior: contain` · the panel's lower corners, `--pm-radius-surface` |
| mark | a row, centred · gap `--pm-space-2` |
| unread dot | Badge `dot`, `accent`, with `messages.unreadMark` as its words · its slot is `--pm-space-3` wide on a read row too, so every row's avatar stands in one column |
| icon well | `--pm-space-7` square · `--pm-radius-pill` · bg `--pm-neutral-subtle` · Icon `md` in `--pm-text-secondary` |
| avatar | Avatar `md` |
| read | Button `ghost`/`neutral`, `sm`, `iconOnly`, icon `confirm`, labelled `messages.markRead` |
| read space | `inline-size: var(--pm-control-height-sm)` on a read row, so the times stand in one column |
| more | a row, centred · padding-block `--pm-space-2` · Button `ghost`/`neutral` `sm` |
| placeholder | three rows, each a List row's padding (`--pm-space-3` · `--pm-list-edge`) and gap: Skeleton `circle` `size={7}`, then Skeleton `text` `sm` full and `xs` at `twoThirds` |
| empty | EmptyState, icon `notification`, `headingLevel={3}`, title `messages.empty` |
| status | visually hidden (`a11y.module.css`) |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| closed | four items, three unread, every handler | the trigger's name is "Notifications, 3 unread" |
| open | `defaultOpen`, the four items with `href` | links; two read controls |
| everything read | `defaultOpen`, every item read | no read-all, no read control; the trigger named by `label` |
| more unread than loaded | `unreadCount={128}`, closed | the count reads "99+" |
| picked rows | `defaultOpen`, items without `href`, `onSelect` | the titles are buttons |
| no read controls | `defaultOpen`, without `onRead` and `onReadAll` | the dots only |
| empty | `defaultOpen`, no items | the empty state |
| loading | `defaultOpen`, no items, `loading` | the placeholder rows; `aria-busy="true"` |
| a list with more to load | `defaultOpen`, `hasMore` | the more command |
| the next window loading | `defaultOpen`, `hasMore`, `loading` | the more command is busy |
| long words | an unbroken 80-character title and a long description | wraps, no sideways scroll |

`requiredSelectors`: none. Every state is a prop's; hover, focus and the open panel are styled by
the Button, List and Popover the member composes.

## Motion

The panel enters and leaves on Popover's tokens; the member adds nothing. The placeholder rows
shimmer as Skeleton does. A row that becomes read changes in place, and a row that arrives
appears without animation: the list is a record, and rows that slide in would move the row a
person is about to press.

## Icons

`notification` on the trigger, named by the trigger. `confirm` on each read control, named by
`messages.markRead`. `notification` in the empty state's well, decorative. An item's `icon` in
its well, decorative, because the title says what happened.

## A11y

The trigger is a Button named by `label`, or by `messages.unread` while something is unread, so
the count is heard in the name ("Notifications, 3 unread") and its Badge is hidden. Popover gives
it `aria-haspopup="dialog"` and `aria-expanded`. The panel is Popover's non-modal dialog, named by
`label`, with focus moved into it on open and back to the trigger on close, and Escape and a press
outside close it. It stays anchored at every width, as Popover's default does: the panel narrows
to the window and its list scrolls.

The panel's heading says `label` at level 2, as a Dialog's title is. The rows are List's: a
`<ul>` named by `label`, each title a link or a button named by its text, so a row is one tab
stop and one name, with the read control a second stop after it. The read control sits in the
row's trailing box, outside the title, so no control is nested in a link. It is 32 pixels square,
above the 24 the target size floor asks.

The unread dot is a Badge in its dot form, whose words, `messages.unreadMark`, are drawn visually
hidden, so a reader moving through the list hears "Unread" in an unread row: unread is never said
by the dot's colour alone, nor by a weight. The title's own name stays the title, so an agent and
a voice command name the row by what it says.

The body scrolls inside a bounded height, and its rows' links and buttons are its tab stops. While
a window loads the body carries `aria-busy`, and the placeholder rows are a `role="status"` named
by `messages.loading`, as a labelled Skeleton is. The status in the root is an empty polite region
at rest, so its first message is announced, and it says the unread sentence when the count rises.

```contract
role trigger button
name trigger from label when everything read
attr trigger aria-haspopup=dialog when closed
key Enter opens
role panel dialog when open
name panel from label when open
focus on-open panel
focus on-close trigger
dismiss both
key Enter activates on read when open
announces live:polite when closed
announces busy when loading
```

## Agent

An agent reads the unread count, every notification and the unread ones, and whether the panel
is open. It opens and closes the panel through the member's own open state, so `onOpenChange`
reports either as it reports a person's. It marks one notification read by its id, which calls
`onRead` as the row's read control does, and every one read, which calls `onReadAll` as the
header's command does. Each is refused where a person has no control for it: an id that is not
unread, nothing unread, or a member without the handler.

The items are every notification the member holds, in order, each by its `id` and labelled by its
title. A notification whose row is text, with no `href` and no `onSelect`, is a disabled choice,
because a person cannot open it. The unread ones are a second list, which `read` chooses from.

`choose` opens a notification by pressing its row's title with the title's own click, so
`onSelect` runs, and `onNavigate` routes a link or the browser follows it, as for a person's
press. A notification that is a link has no element until the panel is open, so an agent opens
the panel first, as a person does, and `choose` is refused while it is closed.

The trigger, the panel's Buttons, its List and the Popover it draws are the member's own parts:
the member withholds them and is listed in their place.

```agent
state open boolean as panel present when open
state unread-count number
state items choices
state unread choices
action open sets open calls onOpenChange when closed
action close sets open calls onOpenChange when open
action read id among unread calls onRead
action read-all calls onReadAll when closed
action choose id among items presses title when open
withholds contents
```
