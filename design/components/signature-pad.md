# SignaturePad

A field a person signs with a finger, a pen or a mouse: accepting a delivery, a contract, a
consent form. It is a surface with a line and a mark where the signature goes, and an Undo and a
Clear Button under it. Its value is the strokes the person drew, as data, and the engine turns
them into the picture a product stores.

It rests on no substrate. Pointer events with capture draw the strokes, the engine
(`signature.ts` in `packages/engine`) records, smooths and exports them, and the ink is SVG paths,
so every framework's pad records, draws and exports the same signature. The Buttons are Button.

It is **not ImageEditor**, which frames an image a person already has and returns a file. Here
the person makes the mark. It is **not a drawing canvas**: one ink, one width rule, no colours,
no tools, no eraser beyond Undo. It is **not a typed signature**: a product that accepts a typed
name, for people who cannot draw, composes an Input beside the pad (A11y, below).

## Anatomy

```
[root]
  [surface role=img, tab stop]           the field: named by label, described by its state
    [baseline aria-hidden]               the line, with the mark (Icon "edit") at its start
      [hint?]                            messages.hint, only while the pad is empty
    [ink <svg aria-hidden>]              one <path> per stroke, over the line
  [status role=status, visually hidden]  messages.empty or messages.signed
  [tools?]                               Undo · Clear, ghost Buttons; absent when readOnly
```

## API

```ts
interface SignaturePoint {
  x: number // from the pad's left edge, in units of the pad's height: 0 to the pad's aspect ratio
  y: number // from the pad's top edge, in units of the pad's height: 0 to 1
  weight: number // 0 to 1: the pen's pressure where the pointer reports one, otherwise slower is heavier
}

interface SignatureStroke {
  points: SignaturePoint[] // one continuous line, from the press to the release
}

interface SignaturePadMessages {
  clear: string // the control that removes every stroke; default "Clear"
  undo: string // the control that removes the last stroke; default "Undo"
  hint: string // shown on the line while the pad is empty; default "Sign here"
  empty: string // said while the pad holds no stroke; default "Not signed"
  signed: string // said while it holds one; default "Signed"
}

interface SignaturePadProps {
  label: string // the surface's accessible name: "Signature"; FormField's label replaces it inside a field
  value?: SignatureStroke[] // the strokes, controlled
  defaultValue?: SignatureStroke[] // the strokes an uncontrolled pad starts with
  onChange?: (strokes: SignatureStroke[]) => void // a stroke ended, or Undo or Clear ran: every stroke the pad now holds
  size?: 'sm' | 'md' | 'lg' // the pad's shape: sm 4:1, md 5:2, lg 2:1; default md
  disabled?: boolean // takes no ink, is no tab stop, and its Buttons are disabled
  readOnly?: boolean // shows the signature it holds, which cannot be changed; no Undo or Clear
  invalid?: boolean // set by FormField when its error shows
  name?: string // posts the strokes as JSON text, in the form value takes them; an empty pad posts an empty string
  messages?: SignaturePadMessages // the localization seam: every key, or none
  id?: string // the surface's id; set by FormField, so an error summary can move focus to it
}
```

**The value is the strokes.** A stroke is a list of points, and a point's coordinates are in
units of the pad's height from its top-left corner. So the value is the same at every width the
pad is drawn at; a resize, a rotation of the phone or a stored value shown on another screen
changes nothing in it. It is small (a few kilobytes for a signature), stores as JSON, and draws
sharp at any size, which a picture does not. Coordinates keep four decimal places and weights
two. A stroke is never changed in place: each change is a new array, so a caller can compare
values by reference.

**A picture is made from the value.** `signaturePng(strokes, { size })` resolves to a PNG `Blob`
and `signatureSvg(strokes, { size })` returns an SVG document as a string. Both are cropped to
the ink with a margin of one line width, `size` is the longest edge in pixels (default 512), and
both are `null` for no strokes. The ink is black on a transparent ground whatever the theme on
screen, because the picture is placed on a document, not on the page. They are helper functions,
as `formatBytes` is beside FileUpload, and not methods on a ref: they need only the value, which
the caller already holds, so a server or a worker can make the SVG from stored strokes too. They
are the engine's, re-exported by `@polymorph/react-ui` and by every foundation.

**`onChange` runs when a stroke ends**, and on Undo and Clear: never during a stroke. A stroke
half drawn is not a value anyone stores, so there is no `onCommit` beside it. An agent's clear
calls it too, and so does a form's reset that puts back the strokes the pad was drawn with.

**The form.** With `name`, a hidden input posts the strokes as JSON text, in the form `value`
takes them, and an empty pad posts an empty string. A server that stores the picture makes it
from the posted strokes with `signatureSvg`, or the product makes it with `signaturePng` before
it sends. A disabled pad posts nothing.

**No colour, width or pen choice.** The ink is the text colour on screen, and its width is a
fixed share of the pad's height (Recipes, below). A signature is a mark, not a drawing.

Attributes: root `data-size`, `data-signed?` while it holds a stroke, `data-disabled?`,
`data-readonly?`, `data-invalid?`. Surface `data-drawing?` while a stroke is under the pointer.
The surface carries `data-signature-pad-part="surface"`, the line `"baseline"`, the ink `"ink"`
and the Buttons' row `"tools"`, so a test finds them in every renderer.

## Behaviour

- **Drawing.** A press on the surface starts a stroke, each move adds the positions the pointer
  passed (every coalesced position, so a fast stroke keeps its curve), and the release ends it.
  The pointer is captured, so a stroke that leaves the pad keeps drawing, held to the pad's
  edge as ink stops at the edge of the paper. A cancel ends the stroke and keeps what was drawn.
- **One pointer.** The first pointer draws. Another pointer that lands while it is down, a palm
  or a second finger, draws nothing. Only the primary button of a mouse draws.
- **Touch.** `touch-action: none` on the surface, so a finger on it draws and does not scroll or
  zoom the page. Only the surface takes it, so the page scrolls when a finger lands beside it.
- **Smoothing and width.** Points nearer than 0.004 of the pad's height to the last are skipped.
  Each side of a line is a quadratic curve through the midpoints of its points' offsets, and
  each end is a half circle. A point's `weight` is the pen's pressure where the pointer reports
  one; otherwise a slow hand draws heavier than a fast one, eased so the width does not jitter.
  The width runs from 0.6 to 1.4 times the mean, a little and not a lot.
- **A tap** leaves a dot: a stroke of one point, drawn as a circle one line wide.
- **Resolution.** The ink is SVG paths, so it is drawn at the screen's own resolution at every
  device pixel ratio, with nothing to scale.
- **Resizing.** The pad keeps its shape (`size`) at every width, and the ink is drawn in a box of
  that shape in the value's units, so the strokes scale with the pad and keep their place. A
  value with ink past the pad's right or bottom edge (drawn on a wider pad) is shown whole and
  smaller, never cut off or stretched.
- **Undo** removes the last stroke and **Clear** removes every stroke. Each is disabled while the
  pad is empty. When one of them empties the pad, focus moves to the surface, because the
  pressed Button has just become disabled and focus would otherwise fall to the page.
- **Direction.** In a right-to-left page the line's mark and the hint are at its right, where
  the line starts. The ink is never mirrored: what the person drew is what the pad shows.
- **Disabled** takes no ink and is no tab stop; its Buttons are disabled. **Read-only** shows its
  strokes, takes no ink, draws no Undo or Clear, and stays a tab stop, as a read-only Input does.

## On iOS and Android

The value is the same strokes in the same units, so a signature drawn on a phone draws the same
on the web, and the reverse. A finger or a pen draws; a pen's force is the weight where the
platform reports it. The surface takes the drag and the page around it does not scroll while a
stroke is drawn. Undo and Clear are the platform's Buttons. VoiceOver and TalkBack read the
surface as one element, its label and its status, and offer no way to draw, as on the web.
`id`, `aria-labelledby` and `aria-describedby` have no phone form: a phone field names its
control itself. `name` has none either, because a phone screen posts no form and the app sends
the strokes itself.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | column · gap `--pm-space-2` · full width, at most `--pm-space-10` × 6, because a pad as wide as a wide form is taller than a signature needs |
| surface | the field grammar of Textarea: `--pm-bg-surface` · 1px `--pm-border-field` · `--pm-radius-control` · `--pm-shadow-seat` · aspect ratio inline from `size`, on the box inside the border · `cursor: crosshair` · `touch-action: none` |
| surface hover | border `--pm-border-strong`, except disabled, read-only or invalid |
| surface focus | the focus convention (`focusRing`), on the surface's own edge |
| baseline | inset `--pm-space-5` from the inline sides and the bottom · 1px `--pm-border-default` underneath · padding below `--pm-space-1` · mark and hint gap `--pm-space-2` · `--pm-text-muted` · Icon `edit` `sm` |
| hint | `text.sm` quartet · `--pm-text-muted` · never wraps |
| ink | fills the surface · `fill: currentcolor` from the surface: `--pm-text-primary`. The line's mean width is 0.02 of the pad's height, so a signature reads the same at every size and in the picture |
| status | `visuallyHidden` |
| tools | flex · end-aligned · gap `--pm-space-1` · two Buttons `ghost` · `neutral` · `sm` |
| invalid | surface border `--pm-danger-border` |
| read-only | ink `--pm-text-secondary` · `cursor: default` (Textarea's read-only text) |
| disabled | surface `--pm-bg-subtle` · border `--pm-border-subtle` · no shadow · ink and mark `--pm-text-disabled` · line `--pm-border-subtle` · `cursor: not-allowed` |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| empty — ready to sign | `label` only | no `data-signed` · `data-size="md"` · the hint on the line · Undo and Clear disabled |
| signed — a signature drawn | `defaultValue` | `data-signed` · the ink · no hint |
| small — the shape a dense form takes | `size="sm"` | `data-size="sm"` · 4:1 |
| large — a pad handed to the person who signs | `size="lg"`, signed | `data-size="lg"` · 2:1 |
| disabled | `disabled`, signed | `data-disabled` · no tab stop · Buttons disabled |
| read-only — a signature already given | `readOnly`, signed | `data-readonly` · no Buttons |
| invalid — still to sign | `invalid` | `data-invalid` · the danger border |
| localized — the words in German | German `messages` | the hint, the Buttons and the status in German |
| in a FormField, in error | FormField `label` and `error` | the surface named by the field's label and described by its error |

The focused state is the surface's `:focus-visible`, which no prop reaches.

`requiredSelectors`: `:hover`, `:focus-visible`. Signed, disabled, read-only and invalid are
props. A stroke under the pointer shows only its ink, so `data-drawing` has no rule.

## Motion

None of its own. The ink follows the hand and is never animated, by the hands law Slider
states: what a person draws appears where they draw it. The surface's border and background
change with the state feedback every field has (`stateFeedback`). The Buttons' press is theirs.

## Icons

`edit` (the pencil) is the mark at the start of the line, decorative and hidden with the line.
It reads as "write here" in a form, and a new role would cost every page bytes for one mark. The
Buttons are text alone: "Undo" and "Clear" are short and clearer than their glyphs.

## A11y

The surface is an image (`role="img"`): what assistive technology is told is what the pad shows,
its name and whether it holds a signature. It is named by `label`, or by FormField's label
through `aria-labelledby`, and described first by the status text, then by what FormField adds
(its error or description). It carries `aria-invalid` when invalid and `aria-disabled` when
disabled. It is a tab stop, unless disabled, so a person moving through a form reaches the field
and hears its name and state, and so an error summary can move focus to it. It takes no keys.

**A signature cannot be drawn with the keyboard.** A signature is a path a hand makes, which
WCAG 2.1.1 exempts from keyboard operation because the function depends on the path of the
movement. No key draws on the pad, and the pad does not pretend otherwise. A product whose
signers include people who cannot draw (with a switch, a screen reader, a voice, or a hand that
cannot hold a line) offers another way to sign and accepts either: a typed name in an Input
beside the pad, "Type your full name instead", which is the product's composition and its legal
decision, not the pad's.

Undo and Clear are Buttons, reached by Tab after the surface, pressed with Enter or Space, and
disabled while the pad is empty. When one empties the pad, focus moves to the surface.

The status text is a live region (`role="status"`, polite) that holds `messages.empty` or
`messages.signed`. It is in the page from the first render, so it says nothing at load, and it
announces each change between the two: the first stroke, an Undo that removes the last one, a
Clear. An Undo that leaves strokes changes neither, and says nothing, because the number of
strokes is not something a listener can use. The line, the mark, the hint and the ink are hidden
from assistive technology; the name and the status say all of it.

```contract
role surface img
name surface from label
attr surface tabindex=0 when empty
attr surface aria-describedby when empty
announces live:polite "Not signed" when empty
announces live:polite "Signed" when signed
attr undo data-disabled when empty
attr clear data-disabled when empty
key Enter activates on clear when signed
key Space activates on undo when signed
key Enter nothing on surface when signed
attr surface aria-invalid=true when invalid
attr surface aria-disabled=true when disabled
attr root data-readonly when read-only
```

## Agent

An agent reads whether the pad holds a signature, and whether it is disabled, read-only or
invalid, and it clears the pad, as a person's Clear does: `onChange` reports no strokes. A
read-only pad refuses the clear. An agent never signs, and the pad declares no action that adds
a stroke. A signature is a person's own mark of consent, and a pad an agent could draw in would
put a person's name to what they did not sign; a product that lets an assistant fill a form
leaves the signature to the person. Undo and Clear are the pad's own Buttons, so the pad
withholds them, and an agent sees one SignaturePad, named by its label, where a person sees one
field. The agent's clear leaves focus where it is.

```agent
state signed boolean as root data-signed
state disabled boolean
state readonly boolean
state invalid boolean
action clear sets signed calls onChange when signed
withholds contents
```
