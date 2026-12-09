# Stack

A layout primitive that stacks children in a column with a token gap. With Inline and
Grid, it lets application code do all layout through props on the space scale, with no
CSS.

## Anatomy

```
[root <div>] — flex column; children flow with a token gap
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `gap` | `SpaceStep` (`0–10`) | `0` | token names (numbers of the scale), never lengths |
| `p` / `px` / `py` | `SpaceStep` | — | padding; `px`/`py` override `p` per axis |
| `align` | `'stretch' \| 'start' \| 'center' \| 'end'` | `'stretch'` | cross axis. `stretch` widens each child to the column on every platform, a Button included (`button.md`, Width) |
| `justify` | `'start' \| 'center' \| 'end' \| 'between'` | `'start'` | main axis |
| `as` | `'div' \| 'section' \| 'ul' \| 'ol' \| 'form'` | `'div'` | list/form semantics without wrappers. Stack takes no submit handler, so a form the app handles is FormPage's `onSubmit`, or the app's own `<form>` around the Stack |
| `patch` | `{ gap?, p?, px?, py? }` | — | the patchable set (instance patch, rung 3): the same keys, recorded in the inventory |
| `children` | vocabulary content | — | |

No `wrap`, no `direction` (use Inline), no arbitrary values anywhere: `gap={5}` ⇒
`var(--pm-space-5)`. Implementation: enum-to-var lookup (typed), `display: flex;
flex-direction: column`.

## Recipe

Space tokens only. Stack draws nothing (no bg, border or radius; surfaces are Card's
job). `as="ul"/"ol"` resets list styling (structural).

**The narrow step.** In a container narrower than `30rem` a `gap`, `p`, `px` or `py` of step 6,
7 or 8 resolves one step down (`gap={6}` to `var(--pm-space-5)`), and every other step resolves
as written (`docs/layout.md`, "Narrow spacing"). The author's step is still the one recorded in
`data-gap` and the rest, and a `patch` steps the same way, because it reads the same table. The
nearest container around the Stack answers, so a Stack with none around it keeps the wide step.
Inline and Grid share the table.

**A Card's bleed.** A Card publishes its inset as `--pm-surface-bleed`, so a Table or a List
that spans the card reaches its edges (`card.md`, Inside the card). A Stack with `p` or `px` sets
it to nothing, because a table or a list inside it stands inside the padding. A Stack with no
padding passes it on, and so does one with `py` alone. Inline and Grid always set it to nothing
(`inline.md`, `grid.md`).

## States

| Entry | Render | Expect |
| --- | --- | --- |
| gaps | `gap={3}` / `gap={6}` with three chips | computed gap matches token |
| padded | `p={5}` | — |
| axis override | `p={5} py={2}` | — |
| align/justify | `align="center" justify="between"` | — |
| as list | `as="ul"` | `<ul>` rendered, list-style none |
| patched | `patch={{ gap: 2 }}` | inventory records rung 3 |

`requiredSelectors`: — (non-interactive).

## Motion / Icons / A11y

None / none / semantics via `as` only. Layout primitives are invisible to assistive
tech beyond their element choice.
