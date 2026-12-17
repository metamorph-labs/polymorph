# CodeBlock

CodeBlock shows block code, such as an install command or a config sample, in full,
and scrolls it when it is wide. Bounded by `maxLines` or `fill`, it also scrolls down
inside itself, and a `title` gives it a header that stays put while the code scrolls.
A bounded block that is copyable draws that header for its copy control.

## Anatomy & API

```
<pre><code> — the block; its own scroll container (wide content
scrolls inside itself, the page never scrolls sideways for it; with
maxLines or fill, long content scrolls down inside it too).

With title, or copyable and bounded (maxLines or fill):
[frame — the block's surface]
  [header — title? · CopyButton showLabel when copyable]
  <pre><code> — the scroll container, under the header

With fill and no header:
[filling wrapper — draws nothing; gives the block its height]
  <pre><code>
```

```ts
interface CodeBlockProps {
  /** The code, verbatim. Whitespace is content here. */
  children: string
  /** The language the code is written in ('ts', 'python', a fence's info string). Highlights it. */
  language?: string
  /** The scroll region's accessible name once it overflows. Default the `title`, else 'Code block'. */
  label?: string
  /** Draws the copy control — the block's one affordance: in the corner, or in the header of a block with `title`, `maxLines` or `fill`. */
  copyable?: boolean
  /** The copy control's accessible name. Default 'Copy'. */
  copyLabel?: string
  /** What a screen reader hears after a copy. Default 'Copied'. */
  copiedLabel?: string
  /** Wraps long lines (`pre-wrap`, breaking long words) instead of scrolling sideways. For prose such as a prompt. */
  wrap?: boolean
  /** The most lines the block shows; past them the code scrolls down inside the block. */
  maxLines?: number
  /** Fills the height its parent gives it and scrolls down past it. The types refuse it beside `maxLines`. */
  fill?: boolean
  /** A header row above the code, outside its scroll: the title, and the copy control when `copyable`. */
  title?: string
}
```

`label` exists so the region's name is not a hard-coded English sentence. The
content identifies the region, but not the language to announce it in, and every
other string this vocabulary announces belongs to the app (Button's `label`,
FileUpload's `title`, the error copy the system does not write). Without `label`
the region is named by `title`, the words the reader sees above it. The default
stays for a block with neither, because a `region` must have a name even when the
app gives none.

## Bounds and the header

A CodeBlock is as tall as its code unless it is given a bound. A prompt to paste, a
generated config or a log excerpt can be longer than the screen it sits in, so a
block can be bounded two ways, and the types refuse both at once:

- **`maxLines`** caps the block at that many lines of its own line height, plus its
  padding. Past them the code scrolls down inside the block. A whole number of at
  least one; a fraction is rounded down, and a value below one, or not a number,
  caps nothing. A caller of a generated framework's member, whose types cannot
  refuse both, gets the cap when it gives both.
- **`fill`** makes the block as tall as its parent gives it: a grid row it shares
  with a taller neighbour, or a box of a set height. The code's length never makes
  the parent taller: the block's own height is zero and its least height is all of
  the row its wrapper gives it, so the neighbour sets the row's height and the code
  scrolls down past it. Only the height is taken from the parent. The width follows
  the code as a block's that does not fill, so in a parent sized by its content (a
  flex row, a fit-content box) the block is as wide as its code, and in a Grid cell
  it is as wide as the cell. In a parent that gives it no height, such as a Stack,
  the block shows two lines, so `fill` belongs where the parent sets the height.

**`wrap`** wraps long lines inside the block instead of scrolling them sideways
(`white-space: pre-wrap`, `overflow-wrap: anywhere`, so a word longer than the line
breaks where it must). Whitespace is still content: indentation and line breaks are
kept. It is for prose, such as a prompt; code keeps its lines, because a wrapped
line of code reads as two.

**`title`** draws a header row above the code: the title at the start, and, when
`copyable`, the copy control at the end as `CopyButton showLabel`, named by
`copyLabel`, which announces `copiedLabel` itself. The header is outside the scroll
container, so it stays put while the code scrolls under it, and the frame around
both draws the block's surface. A titled block is often there to be copied (a
setup prompt, a key shown once), so its control shows its words.

**The copy control's place.** A block that is not bounded and has no `title` draws
the copy control in its corner, the glyph alone. A bounded block scrolls down, and
its vertical scrollbar is drawn at the inline end, outside the padding, where the
corner control sits, so the control would cover the scrollbar's top. A copyable
block with `maxLines` or `fill` therefore always draws the header, outside the
scroll, with the copy control at its end as `CopyButton showLabel`, and draws no
title in it when `title` is absent.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| block | `--pm-font-mono` · `--pm-text-sm-size` · `--pm-text-sm-line-height`, stated so the copy control can be sized in lines · `--pm-text-primary` · `--pm-bg-subtle` · border `1px solid --pm-border-subtle` · radius `--pm-radius-md` · padding `--pm-space-4` · `overflow-x: auto` · `white-space: pre` |
| wrap | `white-space: pre-wrap` · `overflow-wrap: anywhere`; the block carries `data-wrap` |
| maxLines | `max-block-size: calc(N × --pm-text-sm-line-height × --pm-text-sm-size + 2 × --pm-space-4 + 2 × --pm-border-width)`, the count written on the block as `--pm-code-block-lines` (data, not a decision) · `overflow-y: auto`; the block carries `data-max-lines="N"` |
| fill | `block-size: 0` · `min-block-size: 100%` · `overflow-y: auto`, so the code adds nothing to the parent's height and the block fills the row its wrapper gives it; its width is not contained and follows the code. Without a header the block sits in the filling wrapper: a one-cell grid, `block-size: 100%`, its row `minmax(` two lines plus padding and border `, 1fr)`, its column `minmax(0, 1fr)`. With a header the frame takes `block-size: 100%` and its code row is `minmax(` two lines plus padding `, 1fr)`. The block and the frame carry `data-fill` |
| frame (`title`, or copyable and bounded) | `--pm-bg-subtle` · border `1px solid --pm-border-subtle` · radius `--pm-radius-md` · a grid of two rows, `auto` and `minmax(0, 1fr)`, so a frame that fills gives the code what the header leaves. It does not clip, so a focus mark drawn outside the `<pre>` stays whole; the `<pre>` inside has no border, surface or start radius of its own, and rounds its end corners at `--pm-radius-md` less the border |
| header (`title`, or copyable and bounded) | one row, `justify-content: flex-end`, gap `--pm-space-3` · padding `--pm-space-2` block, `--pm-space-4` at the start (where the code starts) and `--pm-space-2` at the end (the ghost Button has inline padding of its own) · `min-block-size` a small control plus its padding, with or without the control · `border-block-end: 1px solid --pm-border-subtle` |
| title | `--pm-text-sm-*` at `--pm-text-label-weight` · `--pm-text-secondary` · one line, cut with an ellipsis before the control is squeezed · `margin-inline-end: auto`, so it starts the row and the control ends it; absent when `title` is |
| header copy control | `CopyButton size="sm" showLabel` (`copy-button.md`) |
| token | `<span data-token="<kind>">` around each run of a kind, coloured by the shared code convention (`conventions/code`), which maps each kind to its role (Highlighting, below) · colour only |
| copy control (`copyable`, no `title`, not bounded) | Button `ghost/neutral/sm iconOnly icon="copy" label={copyLabel}`, using the corner-control grammar of Dialog's close (`dialog.md`): absolute, the button inset `--pm-space-4` from the top and the inline end. The control reaches the block's corner inside its border and paints the block's surface, `--pm-bg-subtle`, with `--pm-space-2` between the button and the code. It ends where the second line of code ends, so it covers whole lines only, and on a one-line block it stops at the bottom padding. The wrapper is a one-cell grid (`minmax(0, 1fr)`), so the block fills it and the control is measured against the block when a row stretches the wrapper. While it has the corner control, the block carries `data-copyable` and reserves `padding-inline-end: calc(var(--pm-space-2) + var(--pm-control-height-sm) + var(--pm-space-4))`, so the longest line scrolls clear of the control (container-first rule: content pans and is never covered at rest), and a line that reaches the corner before it is scrolled is cut off at the control's edge and never shows through the glyph |
| copied | icon swaps `copy` → `confirm`; the root carries `data-state="copied"` while the confirmation shows, then reverts after **2000ms**. This is the same duration as `copy-button.md`, so both members give the same feedback. It is long enough to be seen after the eye returns from the click, and short enough that the control never looks stuck. It is a raw number on purpose: two consumers share it by citation, and a third consumer would make it a motion token (the rule of three) |

## Highlighting

With a `language`, the block draws its code in the theme's code colours. Without one, or
with a language the system does not highlight, it draws its code in one colour, exactly as
it did before highlighting existed. Highlighting is opt-in because a block that names no
language is often not code in a grammar at all: a command's output, a log, a path.

**Six kinds.** The tokenizer reports each run of code as one of six kinds, or as none:

| Kind | What it covers | Colour role (`CODE_COLORS`) |
| --- | --- | --- |
| `comment` | comments, doctypes, a shebang | `text.muted` |
| `keyword` | keywords, at-rules, selectors, markup tags, a diff's removed line | `danger.text` |
| `string` | strings, characters, regular expressions, URLs, attribute values, a diff's added line | `success.text` |
| `number` | numbers, booleans, `null`, constants, symbols, entities | `warning.text` |
| `function` | functions, class and type names, builtins, decorators | `info.text` |
| `punctuation` | punctuation and operators | `text.secondary` |
| none | names a reader reads as the code's own words: variables, parameters, properties, attribute names, keys, and code inside an interpolation | the block's `text.primary` |

What a reader skims past is grey, and what a reader looks for takes one of the four status
hues, which every palette keeps apart. The accent is not used: an accent beside a status
hue, such as a blue brand beside the info hue, would draw two kinds alike. Each kind is a
colour role the pairing already derives, so a pairing's stylesheet grows by no byte, the
colours follow the palette in both modes and in a more-contrast partner, and the contrast
law holds each on the code surface at its floor: a comment at the muted floor, every other
kind at the secondary floor, and every kind at 4.5:1 (`CODE_SURFACES` in
`packages/theme/src/pairings.ts`). Under forced colours the browser draws every kind in its
own text colour. A kind changes only colour, never weight, style or size, so no glyph moves
when the colours arrive.

**The tokenizer.** `@polymorph/engine/syntax` holds the table of languages and the loader,
about 1.3 kB compressed, which every member that draws code carries. The first time a member
names a language, it fetches the tokenizer, a Prism-compatible core ported into the engine
(about 2 kB compressed), and that language's grammar, refractor's Prism grammar for it
(`refractor/<language>`, 0.3 to 3 kB compressed), each once.
A product that names no language fetches neither. Until the grammar arrives, and on the
server, the block draws plain code; the server's render and the browser's first render are
the same, so hydration matches.

Prism's grammars were chosen over highlight.js and Shiki for size. Prism's core is about a
third of highlight.js's (whose core is 8.5 kB compressed), and its grammars are smaller,
one module each. Shiki draws from TextMate grammars and VS Code themes, which are an order
of magnitude larger and bring a colour theme of their own, where Polymorph's colours come
from the pairing. refractor packages Prism's grammars as modules with no global state;
its own core is not used, because it builds a syntax tree through `hastscript`, which
would triple the cost.

**Languages.** `bash`, `c`, `cpp`, `csharp`, `css`, `diff`, `docker`, `go`, `graphql`,
`ini`, `java`, `javascript`, `json`, `jsx`, `kotlin`, `lua`, `makefile`, `markdown`,
`markup` (HTML, XML, SVG), `php`, `powershell`, `python`, `ruby`, `rust`, `scss`, `sql`,
`swift`, `toml`, `tsx`, `typescript` and `yaml`, by those names and the ones code is
written as (`ts`, `py`, `sh`, `html`, `yml`, `rs` …). The name is read by its first word,
without case, and with or without a `language-` prefix, so a fence's info string passes
through as it is. Each grammar is its own chunk, so a language costs only the pages that
name it.

**Native.** SwiftUI and Compose draw the code in one colour, a recorded difference
(`design/platforms/ios.json`, `android.json`): a native renderer would need a tokenizer of
its own, which the native laws' dependency rule does not admit. The colour roles are in
every pairing's native theme already, so a native highlighter needs no new token.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| command | `<CodeBlock>pnpm add …</CodeBlock>` | pre whitespace, mono, subtle bg, own scroll |
| wide line | a long single line | scrollWidth > clientWidth on the block, not the page |
| copyable | `copyable` | the control present, named "Copy" |
| highlighted | `language="ts" copyable` | once the grammar arrives, a `[data-token]` span per run of a kind, each in its role's colour, and the same text |
| wrapped | `wrap`, one paragraph wider than the viewport | `data-wrap`, no `data-overflowing` |
| capped | `maxLines={4}`, twelve lines | `data-max-lines="4"`, `data-overflowing`, `tabindex="0"`, `role="region"` |
| filling | `fill`, twelve lines, in a harness box of `3 × --pm-space-10` | the block as tall as the box, overflowing |
| titled | `title="Setup prompt" copyable wrap maxLines={6}`, ten lines | the header with the title and `CopyButton showLabel`; the region named "Setup prompt" |
| bounded and copyable | `copyable maxLines={4}`, twelve lines | the header with `CopyButton showLabel` and no title, above the scroll container; no corner control |

`requiredSelectors`: none. The copied state follows a press, which no prop renders, and
it styles nothing: its feedback is the glyph's swap, which the member starts
(`codeblock.glyph`), and the polite region's words. The browser test performs the press.
The filling, titled and bounded entries render a harness and frames around the block,
so the browser test reads their blocks.

## Motion — the `copy`→`confirm` glyph is a `swap` (`codeblock.glyph`)
in the corner Button's glyph slot, and so is the revert; nothing else moves.
Icons: `copy` and `confirm`, both decorative, because `copyLabel` names the button
and the live region announces the outcome. A11y: `<pre><code>`. The scroll container
is keyboard-reachable (`tabindex=0` when it overflows, sideways or down, with a
label), because a keyboard reader cannot see the overflow of a pannable region that a
keyboard cannot reach. A block cut by less than a pixel down does not overflow. The copy control is a real Button outside the scroll region, so it is
reachable whether or not the block pans. The confirmation is announced politely
from a visually hidden live region, in `copiedLabel`'s words, as CopyButton's is
(`copy-button.md`). Its default, "Copied", exists for the same reason `label` has
one: an outcome must be announced even when the app supplies no text. A page with no
clipboard and a refused write leave the control as it was, with no confirmation and a
development warning, as CopyButton's do (`copy-button.md`, Behavior). A headed block's
control is a CopyButton, which announces the confirmation from its own status region,
and the block draws no second one.
