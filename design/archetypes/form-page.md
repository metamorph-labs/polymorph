# FormPage (archetype)

The create/edit screen: header, fields in Cards, one committing action row. Relay's
NewTicketPage (the new-ticket screen of the demo product in `apps/samples`) is built on it.

## Anatomy & API

```
[root — inside AppShell content]
  [PageHeader — with the way back above the title when `backLabel` and `onBack` are given]
  [children — Card(s) of FormFields]
  [actions row — anchored: rule above, then Inline justify end gap 3]
    — with leadingAction: [leadingAction] at the row's start · [Inline justify end gap 3] at its end
```

| Prop | Type | Notes |
| --- | --- | --- |
| `title` / `description` | as PageHeader | |
| `backLabel` / `onBack` | as PageHeader | handed to the PageHeader, which draws the way back above the title when both are given (`page-header.md`, The way back) |
| `children` | Cards / FormFields | |
| `actions` | `ReactNode` required | the committing row |
| `leadingAction` | `ReactNode` | one action at the start of the actions row, apart from `actions`, which stay at its end: a destructive tertiary action such as "Delete…". Absent, the row is `actions` alone |
| `onSubmit` | `() => void` | wraps children in a real `<form>`. Enter submits from fields |
| `stepFocus` | `'heading' \| 'none'` | where focus goes when the step of a flow changes after the page is drawn ([A flow of steps](#a-flow-of-steps)). Default `'heading'`: the new step's heading. `'none'` leaves focus where it is, for a product that moves it itself |

**Actions law:** exactly one `solid` Button: the submit, `solid/accent`, or `solid/danger`
only when the form's whole purpose is deletion. Cancel or back is `ghost`/`outline`
`neutral`. A destructive tertiary action ("Delete…") goes through ConfirmDialog and sits
leftmost, in `leadingAction`, so the primary stays rightmost.

**Destructive order** (`polymorph/danger-last`): within one group of Buttons placed together, a
danger Button comes last. A destructive action in a group of its own, apart from the group that
holds the main Button, may come first. `leadingAction` is that group: the row draws it at its
start and `actions` at its end. A tertiary action passed in `actions` beside the other Buttons
is in their group, and the rule reports it.

## Pattern tokens (declared on root)

| Token | Value | (std/compact/comfortable) |
| --- | --- | --- |
| `--pm-page-padding-x` | `var(--pm-space-7)` | 32 / 28 / 36 |
| `--pm-page-padding-y` | `var(--pm-space-6)` | 24 / 20 / 28 |
| `--pm-page-max-width` | `calc(var(--pm-space-10) * 7)` | 672 / 574 / 770. A form is a reading column, and fields wider than the measure are hard to scan |
| `--pm-content-gutter` | `var(--pm-space-6)` | header → cards → actions |

Container-first responsiveness (`docs/layout.md`): in a region narrower than `40rem`
the page steps `--pm-page-padding-x` to `var(--pm-space-6)`, `--pm-page-padding-y`
to `var(--pm-space-5)` and `--pm-content-gutter` to `var(--pm-space-5)`, and below a `28rem`
region `--pm-page-padding-x` to `var(--pm-space-5)`; the root declares `container-type: inline-size`. The rule,
the mechanism and the reasoning are stated once in `list-page.md` §In a narrow region.
It matters most here. A form is already the narrowest page in the set, and a field cannot
respond to less space by rewrapping, so every bit of inset given back becomes input width.
On a desktop the content box is the measure, 608px at standard density and 518px at compact,
narrower than the page's own `40rem` line. The title and the Cards answer the members' `30rem`
line, which is under it, so a form on a desktop keeps its wide title and insets
(`docs/layout.md`, "Narrow spacing").
The two-field `Grid columns={2}` rows collapse to one column on Grid's own ladder, with no
edit to this archetype.

The actions row is **anchored**: `border-top 1px solid --pm-border-subtle`,
`padding-top --pm-space-5`, then the Inline. With `leadingAction`, the row is a wrapping flex
row at gap `--pm-space-3`: the action first, then the Inline with `margin-inline-start: auto`,
so the actions stay at the end of whichever line they land on, in either direction. Without the rule, form actions float under the
last card with nothing connecting them to the form. The rule connects the committing row to
the column it commits, under every theme. It lives in the archetype so no screen has to
remember it.

## Recipe

Root as SettingsPage's (with this file's values). Inside Cards, FormFields stack at
gap `--pm-space-5`; two-field rows use `Grid columns={2} gap={5}` and **both cells
carry descriptions or neither** (a description under one cell and not the other sets
the two controls at different heights).

### A flow of steps

A setup flow inside the shell (create a collection, upload a first file, read its served
address) is a FormPage for each step. A `Stepper` is the first child, above the step's Card,
and reports where the reader is. The committing row holds the step's actions: the way back is
`outline`/`neutral` and the way on is the row's one `solid`. A completed step is revisited
through the Stepper's `onStepSelect`. The archetype adds no layout for it: the page's gutter
already separates the progress from the card, and a step's fields are a form like any other. A
flow that runs before the shell exists, such as creating an account, is a step of `AuthPage`
(`auth-page.md`).

**Focus on a new step.** The page reads the step from the Stepper among its children, the step
that carries `aria-current="step"`, so the caller passes no second copy of it. When that step
changes after the page is drawn, the new step's heading takes focus a frame later, once the step
is drawn: the first heading after the Stepper (the step's Card title), or the page's `<h1>` when
no heading follows it. The heading takes focus as a page arrival's does (`app-shell.md`,
Routing): `tabindex="-1"` for the move, given back when focus leaves it. A screen reader then
reads the new step, and the next Tab reaches its first control. Without the move, the button that
was pressed keeps focus, and the next Tab leaves the form. Focus moves only from inside the page
or from the document's body: focus in a dialog over the page, or elsewhere in the shell, stays.
The step the page is first drawn on is no change, and neither is a change of anything else on the
page, such as a refused submit marking the step `error`. `stepFocus="none"` turns the move off,
for a product that moves focus itself, to the step's first field for example. No contract
statement can say a step change, so a law holds it in every web renderer.

On iOS and Android the page draws nothing from `stepFocus`: its children are content it cannot
read into, so it finds neither the Stepper's step nor the step's heading. A product that moves
VoiceOver's or TalkBack's focus on a new step does so itself.

## States

Entries: header + one Card + actions; two-column row; with destructive tertiary (the Delete in
`leadingAction`); a real form; a step of a flow (a Stepper above the step's Card); a way back
(`backLabel` and `onBack`, above the title). `requiredSelectors`: —.

FormPage takes no `onRefresh` (`list-page.md`, Refreshing): its body is what the reader types,
and loading it again would put the stored values over the typed ones.

## Motion / Icons — composition's. A11y — real `<form>`; the actions row is inside
it; Enter-to-submit works from any field; a new step of a flow takes focus at its heading
([A flow of steps](#a-flow-of-steps)); errors surface per FormField (the first
invalid field receives focus on a failed submit, an archetype behaviour stated here so
every form ships it). A failed submit is one made while a field is invalid, which the page does
not pass on, and one the handler refuses by marking fields invalid: once the page is drawn with
the errors, the first invalid field takes focus, unless the handler moved focus itself, to an
ErrorSummary, a dialog or the next page. On iOS and Android the page passes every submit on, and
once its fields are drawn with the errors the handler left, focus moves into the first invalid
field's control (on iOS, keyboard focus for a field that takes text and VoiceOver's for any
other). Neither platform tells the page where a handler moved focus, so this follows every submit
that leaves a field invalid.

## Keyboard

The leading action is in the tab order before the actions, as it is drawn before them.

```contract
key Tab moves-focus-next on leading when with a destructive tertiary, leftmost and quiet
role back button when a way back
name back from backLabel when a way back
click activates on back when a way back
```
