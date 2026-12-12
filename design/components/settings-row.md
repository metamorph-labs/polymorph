# SettingsRow

A row for settings screens: a label and description on the left and one control on the
right, with rows grouped and separated by rules. `SettingsRow.Group`'s title is the
lawful section heading for Settings screens.

## Anatomy

```
[SettingsRow.Group]
  [title — the overline heading]
  [Card]
    [SettingsRow]*
      [text column: [label] [description?]]  [control]
```

## API

| Component | Prop | Type | Notes |
| --- | --- | --- | --- |
| `SettingsRow.Group` | `title` | `string` required | the section heading |
| | `children` | SettingsRows | |
| `SettingsRow` | `label` | `string` required | |
| | `description` | `string` | |
| | `control` | `ReactNode` required | exactly one governed control (Switch, Select, Checkbox, Button…) |

No error surface: settings apply instantly and report failure through a toast (Relay's
pattern, and the rule here). A settings screen that needs validation is a FormPage.

A short value of one line that a person renames where they read it, such as a device's name,
is an InlineEdit in the row. InlineEdit saves on Enter or its save control and holds its own
error (`inline-edit.md`). A value of more than one line or more than one field, such as a
signature or an automatic reply, is not edited in its row, because InlineEdit edits one line of
plain text and the row has no error surface. Its row's control is a Button (`outline/neutral`)
that opens a Dialog holding the fields. The Dialog's footer holds
the one solid Button, which saves, and a field's error belongs to its FormField in the Dialog.
On a page whose server stores the settings under a revision, every typed or composed value, a
name included, is edited in a Dialog (`settings-page.md`, Revisioned saves).

Attributes: none on rows beyond composition.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| group title | `text.xs` quartet in the overline case (`--pm-overline-case`) · `--pm-text-secondary` · padding-bottom `--pm-space-2`; the overline style (conventions §6). **This is the section-heading recipe**, and other surfaces may not invent their own |
| group card | Card unchanged; the rows container cancels Card's padding by the inset the Card gives back (`margin: calc(var(--pm-surface-bleed) * -1)`, Card's inset at every width, the narrow one in a container narrower than `30rem`) so the row rules reach the card's edges and the rows set their own padding. This is the group's own CSS, not a `patch`, because the exception ladder is for screens, not for a component laying out its own parts |
| row | row layout · padding `--pm-space-4` and the Card's inset (`--pm-surface-bleed`); a row outside a group pads by `--pm-inset-surface`, `--pm-inset-surface-narrow` in a container narrower than `30rem`, so its control keeps room for its focus mark in a box that clips · gap between the text and the control `--pm-space-6`, `--pm-space-5` in a container narrower than `30rem` · text column gap `--pm-space-1` · control right, vertically centered, never grows (text column takes the space) |
| row, narrow group | the row wraps: the text column grows from a basis of `calc(var(--pm-space-9) * 2)`, and a control that cannot share the line with that basis moves under the text, at the start of its own line, row-gap `--pm-space-3`. The control is at most the row's width *(a Switch stays beside its label in a 320px window; an Input or a NumberInput moves under it in a phone-width group. Without the wrap the wide control takes the row and the text column is left no width)* |
| row rule | rows separated by `1px solid --pm-border-subtle`; first/last none (the Card border is the outer boundary) |
| label | `text.sm` quartet · `--pm-text-primary` |
| description | `text.xs` · `--pm-text-secondary` · max-width `calc(var(--pm-space-10) * 5)` (measure) |

## States

Entries: group of three rows (Switch, Select, Button control), controls that show their own
words (a Button, a Link drawn as a button, a Checkbox and a Switch each with its own label) and an
icon-only Button, Button presets that keep their own names (a ProviderButton, a SplitButton, a
CopyButton and an AvatarButton), row without description, two groups stacked (gap `--pm-space-6`
between groups via page Stack).
`requiredSelectors`: —.

## Motion — none of its own. Icons — none. A11y — the control is labelled by the row:
SettingsRow assigns ids and sets `aria-labelledby` (label) and `aria-describedby`
(description) on the control it renders. This does FormField's job for the row layout. A control
that draws its own words keeps them as its name, and the row's label describes it instead, because
a name that leaves out the words a person sees breaks WCAG 2.5.3: a Button's label (`button.md`), a
Link's text (`link.md`), and the label a Checkbox or a Switch draws beside itself (`checkbox.md`,
`switch.md`). A control that draws no words of its own takes the row's label as its name: an
icon-only Button, a Switch or a Checkbox without a label, and a Select, whose drawn words are its
value, not its name. A Button preset keeps its required `label` as its name and the row's label
describes it: a ProviderButton and a SplitButton's primary half draw the label, and a CopyButton
and an AvatarButton show it in their name tip, where it says what the press does
(`provider-button.md`, `split-button.md`, `copy-button.md`, `avatar-button.md`). A SplitButton's
chevron keeps `menuLabel`. A SegmentedControl takes no ids: it is named by its required `label`,
which it does not draw. `settingsRowNamesLaw` (`packages/conformance/src/settings-row.ts`) holds
this in every web renderer. On iOS the row is one element named by the control's own words, with
the row's label first in its hint, except a SplitButton, which stays two controls with the row's
label and description as its primary half's hint; on Android
the control reports that it keeps its own words, and the row's label is read as a node of its
own, as the description is.
FormField is **not** used inside, because two labelling systems on one control would
announce it twice. The group title is a real heading (`h2`/`h3` per the page outline; the
archetype states the level).
