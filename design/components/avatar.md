# Avatar

Avatar shows a person or workspace as a mark: the image, else initials, else the
`user` glyph. Its main use is the assignee cell (Avatar + name), with the glyph for an
unassigned item.

## Anatomy

```
[root circle] — [image] | [initials] | [Icon "user"]
  [status mark?]   — on the circle's edge, at the bottom of the inline end
  [status words?]  — visually hidden, only on a mark beside a visible name
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `string` | required | initials + `title`/label source; "Ada Lovelace" → "AL", single word → first two letters |
| `src` | `string` | — | image URL; on load error, falls back to initials |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | |
| `label` | `string` | — | when the avatar stands alone (no adjacent name text): `role="img"` + `aria-label`; otherwise `aria-hidden`, because the visible name carries the meaning |
| `status` | `'online' \| 'away' \| 'busy' \| 'offline'` | — | the person's presence, drawn as a mark on the circle's edge whose shape and colour both say it (below). Absent draws no mark, and the avatar is exactly what it is without the prop |
| `messages` | `AvatarMessages` | English | the status's words (the localization seam), all four keys or none |

```ts
interface AvatarMessages {
  online: string // "Online"
  away: string // "Away"
  busy: string // "Busy"
  offline: string // "Offline"
}
```

Attributes: `data-size`, `data-fallback="initials|icon"?`, `data-status="online|away|busy|offline"?`.

## Dimensions & recipe (exact tokens)

Always a circle, `--pm-radius-pill`. Identity marks are round at every geometry, the
same choice Switch makes for its pill (`switch.md`).

| Size | Diameter | Initials step |
| --- | --- | --- |
| `sm` | `--pm-space-6` (24) | `text.xs`, drawn at `calc(--pm-space-6 × 0.44)` |
| `md` | `--pm-space-7` (32) | `text.sm` |
| `lg` | `--pm-space-8` (48) | `text.lg` |

The small circle is too small for `text.xs`: two capitals at that size reach its edge. Its
initials take `text.xs`'s family, weight, line height and tracking at 0.44 of the diameter, a
little under half, the ratio the two larger sizes have, so the initials keep the same room inside
the circle at every size.

| Part | Tokens |
| --- | --- |
| image | cover-fit · border `1px solid --pm-border-subtle` (photos need containment on every surface) |
| initials fallback | bg `--pm-accent-subtle` · text `--pm-accent-text` · uppercase · step per size table, in the body slot's family at every size (`text.md`'s family at `lg`, because `text.lg` draws in the heading slot and initials are a mark, not a heading) |
| icon fallback (only when `name` is empty — the unassigned/unknown edge) | bg `--pm-neutral-subtle` · `Icon "user"` at the size-matched icon token (sm→sm, md→md, lg→lg) in `--pm-text-muted` |

### The status mark

Presence is a mark on the circle's edge: its box sits in the bottom corner of the avatar's box at
the inline end (bottom right, bottom left right to left), so it sits on the circle's edge. Its
diameter is a third of the avatar's (8, 10.7 and 16 at the three sizes), so it scales with
`size`. A `2px` ring of `--pm-bg-surface` surrounds it, Avatar.Group's ring, so the mark keeps its
contrast against any picture, initials or glyph beneath it. **The four states differ by shape as
well as colour**, because a status is never colour alone:

| Status | Shape | Tokens |
| --- | --- | --- |
| `online` | a filled disc | `--pm-success-solid` |
| `away` | a half-filled disc: the start half filled, the end half open inside a ring | `--pm-warning-solid` · open half `--pm-bg-surface` · ring a quarter of the mark's diameter |
| `busy` | a filled disc crossed by a bar, a no-entry sign | `--pm-danger-solid` · bar `--pm-bg-surface`, half the mark's diameter wide and a quarter high |
| `offline` | an open ring | `--pm-text-muted` · centre `--pm-bg-surface` · ring a quarter of the mark's diameter |

The solid fills are the ones Badge's dot uses, which the contrast law holds as marks. The root
draws its content unclipped while it has a status, because the mark's ring reaches past the
circle; the image and the fallback keep their own round edge. In Avatar.Group each avatar overlaps
the one before it, so the marks paint above the avatars (`z-index: 1` inside the group, which
isolates its own stacking), and a mark is never covered by its neighbour.

There are no per-user hues, on purpose. A hash-to-hue scheme is a new colour decision
outside the role system. If one is wanted, it enters through the theme engine, not
through this component.

## Avatar.Group

Avatar.Group shows a set as one mark, such as the assignees on a row or the members of
a space. It is a row of overlapping Avatars in the order the app ranks them, with a
"+N" chip when `max` cuts the set.

```
[group <div role="group" aria-label={label}>]
  [Avatar]* — overlapping, each ringed in the surface
  [surplus chip "+N"?]
```

```ts
interface AvatarGroupProps {
  /** Avatars, in the order the app ranks them. One `size` across the set. */
  children: ReactNode
  /** Draw at most this many; the rest fold into "+N". Absent draws all. */
  max?: number
  /** The set's accessible name — "Assignees", not "Avatars". */
  label: string
}
```

| Part | Tokens |
| --- | --- |
| ring | `2px` of `--pm-bg-surface` around every mark. This is the charts' 2px-surface-gap rule applied to a circle: touching marks are separated by the surface showing through, never by a stroke |
| overlap | each mark after the first overlaps the previous one by **an eighth of its own diameter** (`margin-inline-start: calc(size-token / -8)`). It is a ratio, not a length, so every size stacks the same way. The 2px surface ring keeps each mark legible where it is overlapped. With the ring, an eighth covers no more than the room beside two initials, so a neighbour never cuts a letter, and it still reads as one group. A quarter with the ring reaches into the second initial of the mark it overlaps |
| surplus chip | Avatar's own geometry (size table, circle) with the icon fallback's bg `--pm-neutral-subtle`. The count uses the size's initials step in `--pm-text-secondary`, one step stronger than the fallback glyph's muted, because a count is read as text |

Members share one `size`. A mix triggers a dev-warning, because the overlap arithmetic
assumes one diameter and a set reads as one unit. The group is `role="group"`, named
by `label`. Every member renders as a standalone mark, under the standalone case of
the `label` rule, because a group has no adjacent name text. The surplus chip is real
text and never `aria-hidden`. Initials are hidden because they are a picture of a
name, but "+3" *is* the information, and exposing it is the text alternative the
overflow needs.

## States

Entries: image, initials ("Ada Lovelace" → AL), single-word name, icon edge, three
sizes, standalone with `label`; a group of five with `max={3}` (three marks +
"+2"), a group under `max` (no chip); the four statuses, standalone, at `md`
(`data-status` on each); a status at each size over a picture; a status beside a visible
name, whose words are visually hidden; a group whose members carry statuses.
`requiredSelectors`: `[data-fallback="initials"]`, `[data-status="away"]`,
`[data-status="busy"]`, `[data-status="offline"]`.

## Motion

The image fades in on load (`fade`, `control` class) over the initials already
rendered, so nothing pops in. At `none`: instant swap. The status mark does not move: a change
of status redraws it in its new shape at once.

## Icons

`user` (fallback only). The status mark is drawn by the recipe, not an icon role: at a third of
the smallest avatar a glyph has no room for its strokes, and four plain shapes read at that size.

## A11y

Per the `label` rule above. Initials are always `aria-hidden`, because they are a
picture of the name, not the name.

The status mark is a picture too, so it is hidden, and its words carry it. They come from
`messages` ("Online", "Away", "Busy", "Offline").

- **Standing alone** (`label`): the words join the avatar's name after a space, the join a
  browser makes between the parts of a name: `aria-label="Ada Lovelace Away"`.
- **Beside a visible name** (no `label`): an avatar with a status is no longer hidden whole,
  because the status is information the visible name does not carry. The words are drawn
  visually hidden in the root, and the initials, the glyph and the picture stay hidden, so a
  reader hears "Away" beside the name, as a Badge dot's words join a row's name.
- **In Avatar.Group** every member stands alone, so each member's name carries its words.
