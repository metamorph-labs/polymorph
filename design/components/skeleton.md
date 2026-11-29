# Skeleton

A loading placeholder that holds the layout while content arrives. It uses ambient
`shimmer` motion and has a defined static form for reduced motion and `none`.

## Anatomy

```
[root <div>] — one shape per Skeleton; compose multiples inside Stack for a block
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `shape` | `'text' \| 'rect' \| 'circle'` | `'text'` | |
| `textStep` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl' \| '2xl' \| '3xl'` | `'md'` | `text` shape: mimics that step's line box |
| `width` | `SpaceStep \| 'full' \| SkeletonFraction` | `'full'` | a space step, the full width, or a share of it: `'quarter'`, `'third'`, `'half'`, `'twoThirds'` or `'threeQuarters'`; no raw lengths |
| `size` | `SpaceStep` | — | `circle`/`rect`: both dims (`rect` may pair `size` height with `width`) |
| `aspectRatio` | `number` | — | `rect` only, in place of `size`: width over height, the ratio Image takes, so a picture's placeholder is the picture's box. The types refuse both on one rect; given both, `size` holds and the ratio is ignored, and a ratio not above zero gives no box |
| `label` | `string` | — | when the skeleton stands for a named region: sets `aria-label` on a `role="status"` root |

Attributes: `data-shape`, and `data-ratio` on a rect drawn at a ratio.

**A share of the width.** `width` takes the widths a Grid of two, three or four columns gives a
cell (`grid.md`), and their complements: a quarter, a third, a half, two thirds and three
quarters of the width that holds the skeleton. A paragraph's placeholder is full lines and a
last line at a share, so it reads as text and not as a block. The set is closed, because a
share outside it is a measurement, and a placeholder is not a measurement of its content.

**A picture's box.** A `rect` with `aspectRatio` is `width` wide (the full width by default)
and as tall as the ratio gives, as Image's frame is with the same `aspectRatio`. A list of
pictures draws its placeholders at their pictures' ratio, and nothing moves when a picture
arrives.

## Dimensions (token-derived)

| Shape | Height | Radius |
| --- | --- | --- |
| `text` | `calc(var(--pm-text-<step>-size) * var(--pm-text-<step>-line-height))`, the exact line box it replaces | `--pm-radius-sm` |
| `rect` | `--pm-space-<size>`, or `width` over `aspectRatio` | `--pm-radius-md` |
| `circle` | `--pm-space-<size>` square | `--pm-radius-pill` |

## Recipe (exact tokens)

| State | Tokens |
| --- | --- |
| base | bg `--pm-bg-subtle` |
| shimmer overlay | `background-image: linear-gradient(90deg, transparent, var(--pm-bg-surface), transparent)` sweeping via `shimmer` pattern (background-position/transform per `design/motion/motion.md` §6) |

In light modes `--pm-bg-surface` is lighter than `--pm-bg-subtle`, so the sweep is a
highlight. In dark modes the same pair still reads as a sheen because surface is one step
above subtle on the dark ladder. One recipe works in both modes, with no mode-conditional
CSS.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| text default | `<Skeleton />` | `data-shape="text"` |
| text steps | `textStep="2xl"` | height matches step |
| rect | `shape="rect" size={8} width={10}` | — |
| circle | `shape="circle" size={7}` | — |
| rect at a ratio | `shape="rect" aspectRatio={16 / 9}` | `data-ratio`; as wide as its container, at the ratio |
| a paragraph | two full lines and one at `width="twoThirds"` | — |
| every share of the width | `width` at each share, `textStep="sm"` | — |
| labeled region | `label="Loading tickets"` | `role="status"`, `aria-label` |

`requiredSelectors`: `[data-shape="text"]`, `[data-shape="circle"]`.

## Motion

`shimmer` (ambient): a continuous sweep. Duration and easing follow the ambient period in
the motion values (`design/motion/motion.md` §6), scaled by temperament. At `subtle` it
is slower and dimmer, per the temperament table (`design/motion/motion.md` §3). At `none`
**and** under `prefers-reduced-motion`: a static base fill with no sweep. The placeholder
itself is the loading signal.

## On iOS and Android

The same shapes, steps and shares, in points and dp. A share is of the width the skeleton is
offered, and a rect at a ratio is as wide as `width` gives and as tall as the ratio gives, as
Image's box is.

## Icons

None.

## A11y

Decorative skeletons are `aria-hidden`, and the region's `aria-busy` reports the loading.
Pair them with a labelled wrapper, or set the `label` prop on the outermost skeleton of a
region: with `label` the skeleton is a `role="status"` region named by it, and no longer hidden.
A screen must never rely on skeletons as its only loading semantics.

```contract
attr root aria-hidden="true" when text, default step
role root status when a named region
name root from label when a named region
```
