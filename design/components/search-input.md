# SearchInput

An Input preset for searching, so every search box in the product is the same: `search` icon,
clearable, search semantics and an optional shortcut hint.

## API (delta from `input.md` — it renders an Input inside)

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` / `onChange` / `placeholder` / `size` / `disabled` | as Input | — | `icon` and `clearable` are pre-set and not exposed |
| `shortcut` | `string` | — | e.g. `"⌘K"`; rendered as Kbd(s) in the trailing slot, **display only** (the app wires any global binding). Removed while the field has a value, so that `clear` can take its place, and while it is disabled. Hidden while the field has focus, keeping its room, so the field is as wide focused as at rest |
| `clearLabel` | `string` | `'Clear'` | Input's prop, passed through *(the localization seam)*. `clearable` stays pre-set, but its name can be translated |
| `autoFocus` | `boolean` | `false` | Input's prop, passed through: the field takes focus when it mounts. Input's rule holds. Use it only where the user has just opened a surface, such as a search page that stands in for a command palette or a dialog's search field, and never to take focus on page load (§Taking focus as it mounts) |
| `aria-label` | `string` | required unless inside FormField | search boxes are usually label-less |

Without a `placeholder`, the field shows `Search…`.

Attributes: as Input, plus `data-shortcut?` while the hint shows.

## Recipe

Input's recipe, unchanged, **including width**. The Input inside grows to fill the root, so a
SearchInput is exactly as wide as the row it is given, and no wider than an Input where nothing
stretches it. This needs one explicit declaration; rendering an Input does not provide it. The
Input inside is a flex item of this member's root, so without the declaration it sizes to its own
content. In a FilterBar below `36rem`, where the bar gives each control a full line, the search
box would then be shorter than the Selects below it. PasswordInput has the same declaration for
the same reason.

The native `type="search"` decoration is suppressed, because the vocabulary's `clear` button is
the only cancel control. Shortcut hint: Kbd per `kbd.md`, right inset `--pm-space-3`, in a
`--pm-text-muted` context. While the field has focus the hint is `visibility: hidden` and keeps
its room in the trailing slot. A field sized by its content that narrowed on focus would move
what follows it in its row. The phone floor comes from the inner Input's §13 rule (`input.md`;
conventions §13).

There is deliberately no debounce. SearchInput is a controlled input, and when to filter is
product logic (owned by FilterBar's consumers), not a styling decision.

## Taking focus as it mounts

`autoFocus` is for a search the user has just asked for: a press on a "Search" tab or a shortcut
that opens a page whose one job is the query, as a command palette is opened to type. The field
then takes focus as it mounts, so the first key the reader presses is in the query. Focus hides
the shortcut hint, as any focus does (§Recipe). On a page the reader opened for another reason,
such as a list with a search box above it, the field does not take focus: a reader who arrives by
keyboard or with a screen reader would start in the middle of the page, past its heading and its
navigation.

Focus moves once, when the field is drawn, in the framework's own way: React's `autoFocus`, and
in the generated members an effect after the first render, so it does not race the framework's
commit. Inside a Dialog or a Drawer, the panel reads where focus returns before the field takes
focus, so the control that opened the panel still gets focus back when it closes (`dialog.md`,
A11y).

**On iOS and Android** the field takes focus when it appears and the keyboard opens, as
`PMInput`'s `autoFocus` does on each platform.

## States

Entries: empty with shortcut, focused (hint hidden), with value (clear shown), sm
size, disabled, ready to type (`autoFocus`, the field has focus once it mounts), and one in a
column-labelled FormField. Every other entry renders at its own
width, so the last entry is the one that tells a stretched root from a filled one.
`requiredSelectors`: `[data-shortcut]`, plus Input's set by composition.

## Motion — Input's. Icons — `search`, `clear`. A11y — `role="searchbox"` via type;
shortcut hint is `aria-hidden` (if the app wires a binding, the app's own help screen
describes it).

```contract
role field searchbox
```

## Agent

A person sees one search box, so an agent sees one member: SearchInput registers itself and
withholds the Input it draws. An agent reads the field's value and whether it is disabled, fills
it with text and clears it, as it does an Input (`input.md`). Both actions write through the
field as typing does, so `onChange` is called whether or not the caller controls the value, and
the application filters on it as it does on a person's typing. A disabled field lists no action.

```agent
state value text as field value
state disabled boolean
action fill text sets value calls onChange
action clear sets value calls onChange
withholds contents
```
