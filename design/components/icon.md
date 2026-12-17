# Icon

The only way to render an icon (conventions §8). Application code and vocabulary components
render glyphs only through this component; the role enum and the icon set's rules live in
[`../icons.md`](../icons.md) / [`../icons.json`](../icons.json).

## Anatomy

```
[<svg>] — the brand set's drawing for the name, else the mapped lucide glyph's elements, drawn by GlyphSvg, normalized 24×24 viewBox
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `IconRole` (closed enum from `icons.json`, with the app's brand icon names) | required | unknown name = type error |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | `--pm-icon-size-*` |
| `label` | `string` | — | meaningful icons only; renders `role="img"` + `aria-label`. Absent ⇒ `aria-hidden="true"` |

No `className`/`style` and no `color` prop. **Icons never set their own colour**; they inherit
`currentColor` from the surrounding text role. No numeric sizes.

## Recipe (exact tokens)

| Aspect | Tokens |
| --- | --- |
| width/height | `--pm-icon-size-sm\|md\|lg` (14/16/20 base, aligned to text line boxes) |
| stroke | `stroke="currentColor"` · `stroke-width: var(--pm-icon-stroke-sm\|md\|lg, var(--pm-icon-stroke))`. Set per size and optically compensated, so every size looks as heavy as the md-tuned weight (pastel 1.25 · terminal 1.75, tuned in derivation; `icons.md` rule 4). The unsuffixed token is the md value and the fallback for a trailing theme sheet |
| fill | none on the `<svg>` (lucide stroke set); a brand drawing may fill a shape with `currentColor` (`icons.md` rule 6) |
| alignment | `display: inline-block; vertical-align: text-bottom`, so it sits on the text baseline without extra wrappers · `flex: none`, so in a flex row it keeps its token size *(beside text that wraps, an icon that may shrink is squeezed to a few pixels and no longer reads as the same mark as the rows around it)* |
| color | `currentColor`, always |

Implementation containment: `packages/react/src/icon/map.tsx` (with its test) is the only file
that may import the icon set, the data-only `lucide` package (lint-enforced by the
`no-external-icons` red rule). The map is the transcription of `icons.json` and nothing else,
so a build can read it and keep the drawings a page names (`docs/consuming.md`, the icons a page
ships). `GlyphSvg` (`GlyphSvg.tsx`) draws a glyph's SVG elements with `draw.tsx`; `Icon` names a
role and renders `GlyphSvg`. `GlyphSvg` draws the app's brand set's drawing for a name first
(`defineIcons`, `icons.md`), so a brand redraws a role or adds a name of its own with no change
here. `LateGlyph` draws a role the build left out of the map, once its drawing has been fetched.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| default | `name="add"` | `aria-hidden="true"` |
| sizes | sm/md/lg | size attr/var applied |
| labeled | `name="warning" label="Warning"` | `role="img"`, `aria-label` |
| inherits color | inside `--pm-danger-text` context | computed color matches context |

`requiredSelectors`: — (static).

## Motion

None intrinsically. The `loading` role's `spin` binding is applied by the consuming
component (Button/Input), not by Icon.

## Direction

Where the nearest `dir` around an Icon says `rtl`, Icon draws a role mirrored when its drawing
points along the line of reading or follows its order. It draws every other role as it is. A
member names the role for its meaning (`next`, `back`) and never mirrors an icon itself.

The roles that mirror are the ones `icons.json` marks `"mirrors": true`:

<!-- mirrored-roles -->
`artifact`, `back`, `forward`, `list-bulleted`, `next`, `open-external`, `previous`, `quote`,
`redo`, `send`, `signout`, `undo`.
<!-- /mirrored-roles -->

The list follows Apple's Human Interface Guidelines (Right to left: flip an image that points
forward or back, or that shows text reading in a direction) and Material Design (Bidirectionality:
mirror an icon that points in a direction or shows text, and keep one that shows time, media,
a physical object or a symmetric mark). Where the two differ, a role mirrors when either mirrors
its drawing and the drawing still reads in every language:

- Mirrored: `open-external` and `signout`, whose arrows point out towards the line's end, and
  `artifact`, the pane drawn at the page's end.
- Not mirrored: `list-numbered`, whose digits would read backwards; `help`, whose question mark is
  drawn the other way in Arabic and Persian but not in Hebrew; `comment`, `cite`, `egress`,
  `ledger` and `diff`, which are marks, not directions; `volume`, `muted`, `run` and `pause`,
  which are media and do not turn with the line; `up`, `down`, `sort`, `sort-asc` and
  `sort-desc`, which point along the page, not the line; `refresh`, `rotate` and `loading`, which
  turn like a clock.

The mirror is the role's, not the drawing's, so a brand's drawing of a mirroring role is mirrored
too, and a name a brand adds of its own never is. A brand set has no way to keep its drawing of a
mirroring role unmirrored: a drawing that must not turn is drawn symmetric, or under a name of
the brand's own.

On the web, Icon writes `data-mirrors` on the `<svg>` of a mirroring role, and the recipe draws it
at `scale: -1 1` under the nearest `dir="rtl"`, about its own middle. A member's recipe that turns
the icon with `transform` (an open branch's chevron) composes with it. On iOS and Android
`PMIconRole.mirrors` is generated from the same data, and `PMIconView` mirrors the role in a
right-to-left layout direction ([native.md](../../docs/native.md)).

## A11y

Per API: decorative by default, labeled when meaningful. Never both a `label` and
adjacent visible text naming the same thing (double announcement).

## Brand marks — the second gateway

`BrandMark` is `Icon`'s sibling for marks owned by third parties. It exists because a
provider's mark is the opposite of an icon role on every point this spec decides:

| | `Icon` | `BrandMark` |
| --- | --- | --- |
| names | a **meaning** (`delete`, `warning`); the theme decides the glyph | a **brand** (`google`, `microsoft`, `github`); the provider decides the mark |
| colour | `currentColor`, always | the provider's published colours, always; `github` alone is `currentColor`, because its mark is monochrome by GitHub's own terms |
| set | swappable whole (the map is a decision-layer file) | not swappable, because there is only one Google "G" |
| grows by | a role added to `icons.json`, with its sunset rule | a change that reads the provider's brand terms, then adds a drawing |

```ts
interface BrandMarkProps {
  name: 'google' | 'microsoft' | 'github'
  size?: 'sm' | 'md' | 'lg'   // Icon's three token sizes — the seat a glyph would take
  label?: string              // meaningful when supplied; decorative (aria-hidden) when omitted
}
```

No `src`, `children` or `color`. A mark the caller could supply could be supplied wrong, and
that is exactly what the providers' terms are about. It uses Icon's size recipe
(`--pm-icon-size-*`, `vertical-align: text-bottom`), so it sits on the same line box. Icon's
stroke width applies to filled paths with no stroke, so it has no effect.

**Containment.** `packages/react/src/icon/BrandMark.tsx` is the only file that draws them. It is
listed in `packages/rules/src/containment.ts` (`SYMBOL_DRAWERS`) next to the chart tier's
licence. Its own reason: its hex values are the providers' published colours, not design
values, so they appear only in the one file the law names. Application code names a brand and
never draws one. The rule that blocks an inline `<svg>` at a call site blocks this too.

**Who uses it.** Two members draw it. `ProviderButton` (`provider-button.md`) shows the mark of
the provider a sign-in starts with. `ChoiceCard` (`choice-card.md`) takes `brand` on an option,
in place of an `icon`: an option that *is* a provider shows its mark beside its name, as in a
choice of where to sign in or which account to connect. Both draw it decorative, beside the
words that name the provider, and a disabled one desaturated and faded as a whole. A screen may
place a bare, decorative `BrandMark` where it *reports* a provider, beside text that names it,
such as "Connected with Google" in an account's sign-in methods. It is not for building a
provider button or a provider choice by hand, because both members already exist.
