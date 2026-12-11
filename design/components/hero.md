# Hero

A page-opening block with a display-size title, a lede and the primary actions. Use it at the
top of a page that introduces something; working screens use PageHeader.

The docs site's Overview opens with one (`apps/docs/src/pages/HomePage.tsx`).

## The one-h1 pair

Hero renders the page's `<h1>`. The one-h1 law counts both members: a page uses **exactly one
of PageHeader or Hero**, PageHeader on working screens and Hero on opening pages. Rendering
both on one page breaks the law in the same way as a second PageHeader.

## Anatomy & API

```
[section]
  [h1 title]      — display.lg, the display family speaking at page scale
  [p lede]?       — text.lg, secondary
  [actions row]?  — Buttons; the page's primary lives here when a Hero opens it

with media:
[section]
  [text <div>]    — the title, the lede and the actions, as above
  [media <div>]   — the page's picture: beside the text, or under the actions
```

```ts
interface HeroProps {
  title: string
  lede?: string
  /** Buttons. */
  actions?: ReactNode
  align?: 'start' | 'center' // default 'start'
  /** The page's picture: an Image, or a VideoPlayer (§The media). */
  media?: ReactNode
}
```

## The media

`media` is the picture a product's front door opens with: a product's screenshot, a photograph,
a short film of the product in use. It holds one governed member: an Image, with `aspectRatio`
and usually `fit="cover"`, or a VideoPlayer. An illustration the vocabulary does not draw is a
`Bespoke` zone in the slot, the exception ladder's rung for it (`docs/rules.md`). It is not a
Carousel: a hero that turns its own pictures moves content the reader did not ask to move.

- **Where it sits.** In a Hero at least `48rem` wide that opens at the start (`align="start"`),
  the picture is beside the text, on the end side, and the two take equal halves of the width,
  `--pm-space-8` apart. The text is centred against the picture's height. In a narrower Hero, and
  in a centred Hero at every width, the picture is under the actions, as wide as the Hero,
  `--pm-space-7` below them. The width is the Hero's own, its container's, never the viewport's,
  so a Hero in a page's column and one in a narrow pane each choose for themselves. There is no
  prop for the position: centred text beside a picture has no edge to line up with, so a centred
  Hero always stacks, and a Hero that opens at the start sets its picture beside the text where
  each half has room for it.
- **Its height** is the picture's. The Hero sets no ratio and caps no height. An Image's
  `aspectRatio` holds the box before the picture loads, so the page below does not move. A
  picture beside the text reads best at 4:3 or square, which keeps its height near the text's; a
  picture under the text is given a wide ratio, 16:9 or wider, so the actions stay in the first
  view on a phone.
- **Around it.** The slot draws no padding, border, radius or fill of its own: Image and
  VideoPlayer draw their own, as in DetailPage's media (`detail-page.md`).
- **The title** measures the text part, not the whole Hero, so a title beside a picture takes the
  step its half has room for: `display.md` below a `26rem` half, as below a `26rem` Hero.
- **Reading order** is the drawing order at every width: the title, the lede, the actions, then
  the picture. A picture beside the text is still read after the actions, so the page's primary
  action is reached before it.

Without media the Hero draws the first anatomy above: the rows sit on the section itself, with
no text or media part.

**On iOS and Android** the picture is under the actions, as wide as the Hero, at every phone width
and in either orientation, `space.s7` below them. Where the Hero is offered at least `48rem` of
width (an iPad, a tablet, a desktop window), a Hero that opens at the start sets the picture
beside the text as the web does, measured from the width the Hero is offered, as Grid measures
its width (`grid.md`). The slot takes the platform's Image or VideoPlayer member, and the media
part adds no background, border or corner of its own. VoiceOver and TalkBack reach the picture
after the actions.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| root | column · gap `--pm-space-5` · padding-block `--pm-space-8` `--pm-space-7`, each one step smaller (`--pm-space-7` `--pm-space-6`) in a container narrower than `30rem` (`docs/layout.md`, "Narrow spacing") *(the stage license, following AuthPage's card, which adds its own padding because a stage is not a list row. A display block needs its own space, and the page's padding is the frame around it, not part of it)* · `align='center'` centres text and actions · `container-type: inline-size` *(the box the title measures against. A Hero in a page column and a Hero in a narrow rail have different widths at the same moment, and only the container knows which. Members adapt to their container, never to the viewport (`docs/layout.md`))* |
| title | `display.lg` quartet + `--pm-display-lg-style` · `--pm-text-primary` · margin 0 · `overflow-wrap: break-word` *(layout mechanics, not governed by a token. At the top of the scale one long word can be wider than a phone, and the default is to **clip** it: a Press hero measured a 326px box against 417px for "vocabulary". Adaptation degrades composition, never content (`docs/layout.md`), and a clipped word is lost content)* |
| title, narrow container | switches to the `display.md` quartet + `--pm-display-md-style` / `-tracking` below a `26rem` container *(container-first. `26rem` is a rem literal because a breakpoint is geometry, not theme. The whole step changes, not only the size, because an `md` size with `lg`'s tracking exists in no theme. Measured at a `24rem` host in `hero.test.tsx`, and captured by the phone lane's `phone-hero` scene)* |
| lede | `text.lg` size, weight, line height and tracking, in the body slot's family (`text.md`'s, because `text.lg` draws in the heading slot and a lede is a paragraph) · `--pm-text-secondary` · margin 0 |
| actions | `<Inline gap={3} wrap>` (centered under `align='center'`) |
| root, with media (`data-media`) | a grid of two `minmax(0, 1fr)` tracks · gap `--pm-space-7` `--pm-space-8`, the row gap one step smaller (`--pm-space-6`) in a container narrower than `30rem` · items centred on the block axis. The text and the media each span both tracks, so they stack; from a `48rem` Hero with `align='start'` the text takes the first track and the media the second *(each part answers the query from the Hero, its container, because no element can size itself from its own width: Grid's mechanism, `grid.md`)* |
| text (with media) | column · gap `--pm-space-5` · `container-type: inline-size`, so the title measures its half |
| media | no padding, border, radius or fill · `min-inline-size: 0` |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| opening moment | title + lede + one solid Button | h1 role, display.lg size |
| centered | `align="center"` | centered text and actions |
| title alone | title only | h1, no empty slots rendered |
| with media — beside the text | title + lede + one solid Button + an Image at 4:3, `fit="cover"` | `data-media`; the Image beside the text from a `48rem` Hero, under the actions below it |
| centered, with media | `align="center"` + the same, the Image at 16:9 | `data-media`; the Image under the actions at every width |

`requiredSelectors`: —.

## Motion — none (a hero performs by standing still). Icons — composed only.
A11y — the `<h1>`; actions are real Buttons.
