# AutoHeight

A wrapper that eases from its old height to its new one when its content changes for a reason
the product names in `when`: an error message appearing under a field, a step of a form adding
fields, a loading state replaced by its content. It draws nothing, and at rest it changes nothing
about how its children are laid out. It rests on no substrate: the engine's `followHeight`
measures and moves it, the same in every framework.

It is not Collapsible, which opens and closes one region from zero behind a trigger a person
presses. AutoHeight has no trigger and never reaches zero on its own: it moves between two
natural heights, and only when `when` changes. It is opt-in: no member wraps its content in one.

Wrap a region whose height changes because of something the product knows (a validation result,
a step, a load state, a choice that adds fields) and pass that thing as `when`. Text that streams
in, or a list that grows as rows arrive, changes height with `when` unchanged and lands at once.

## Anatomy

```
[root <div>] — a block box at its content's height; the children as written
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `when` | `string \| number \| boolean \| object \| null` | — (required) | the reason a height change eases. Compared with the value before with `Object.is`: the height moves only after an update in which it changed. An object made anew on each render is a change on each update, so pass a text, a number or a value kept between renders |
| `children` | vocabulary content | — | laid out at its final size at once, and interactive throughout |

No `duration`, no `easing`, no `disabled`: the binding decides the timing, and the temperament
and reduced motion decide whether it moves. A product that wants no motion passes no AutoHeight.

The type is a union of each kind of value rather than `unknown`, so that a page written in HTML
can write `when` as plain text. `<poly-auto-height>` reads its `when` attribute as a number,
`true` or `false`, JSON when it starts with `{` or `[`, and as text otherwise: `when="2"`,
`when="invalid"`. A page sets `when` through the attribute, because Chromium gives every element a
`when()` method (the Observable API), which the element's property would hide, so there the
element reads `when` from its attribute only. The native contracts have no type for the union yet,
and list `when` as unsupported until AutoHeight is drawn on iOS and Android.

Attributes: `data-member="auto-height"` and no state attribute. While the height moves the
engine writes `overflow: clip` on the root and runs a height animation on it; at rest the root
carries neither.

## Recipe

No tokens: AutoHeight draws nothing (no padding, background, border or radius). The root is
`display: block` and sets no height, so at rest its height is its content's. The motion engine
reads the motion tokens (`--pm-motion-duration-surface`, the temperament) through the binding.

**In a flex or grid parent** the root is the item, and its children are laid out inside it as a
block flow. A parent's gap therefore falls around the AutoHeight and not between its children: put
a Stack inside it for a gap between them. The height it eases is the one its parent gives it. In
a Stack it is its content's height. In a row or a grid cell that stretches its items, it is the
row's height, which a sibling may set, so the wrapper moves only when the row's height changes
with `when`.

**A Card's bleed.** The root sets no padding, so it passes a Card's `--pm-surface-bleed` on, and
a Table or a List inside it still reaches the card's edges (`card.md`, Inside the card).

## States

| Entry | Render | Expect |
| --- | --- | --- |
| at rest — the content at its natural height | `when="summary"`, a paragraph | a block box at the paragraph's height, no clip |
| a field and its error — the error is the reason | `when="invalid"`, a FormField with its error | the field and its error at their natural height |

`requiredSelectors`: none. Every state is a prop's: the motion runs between two updates and
leaves nothing to style.

## Motion

`autoheight.resize`: the `collapse` pattern's `resize` mode, `surface` × `standard` (176 / 220 /
297ms at subtle / standard / expressive), from the height the root was drawn at to its new
natural height (`design/motion/motion.md`, pattern definitions and bindings).

- **When it moves.** Only after an update in which `when` changed. A change of the content's
  height with `when` unchanged lands at once: a window resize, a font loading, streaming text, a
  child's own collapse. The first mount and a hydration never move, and server markup carries no
  height, so a page with no script shows the root at its natural height.
- **What moves.** Only the root's height. The content is laid out at its final size from the first
  frame and takes the pointer and focus throughout: nothing sets `pointer-events` or `inert` on it.
  The root clips while it moves (`overflow: clip`), which never makes it a scroll container, so
  focus moving to a control past its edge cannot scroll it. At rest nothing is clipped, so a focus
  mark or a shadow past the root's edges is drawn whole.
- **No content fade.** The root cannot tell which child is new. Content that arrives or leaves
  brings its own binding: a FormField's error enters with `formfield.error`.
- **A second change** while the height moves continues from the height on screen and never
  restarts (interruption law 1).
- **A change under 4px** lands at once.
- **A change of the content's height with `when` unchanged during a move** is laid out at once
  and shown whole when the move ends, at most the surface duration later.
- **The `none` temperament and reduced motion** make every change instant. There is no fade to
  keep.

## Icons

None.

## A11y

The root is a `<div>` with no role and no name; the reading order is its children's. It announces
nothing: content that arrives brings its own announcement (a FormField's error is read with its
field). Nothing inside it is hidden from assistive technology or taken out of the tab order while
the height moves.
