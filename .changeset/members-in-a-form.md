---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/shells': patch
'@polymorph/conformance': patch
'@polymorph/native': patch
---

A member that holds a value now does what a native control does inside a `<form>`, in every web
framework and as an element.

- **A reset.** `form.reset()`, or a pressed reset button, puts back the value the member was
  drawn with and reports it as one change. Before, most members kept the changed value. A reset a
  listener cancels resets nothing, except, in React, the members Radix or React Aria reset.
- **A disabled fieldset.** A member inside `<fieldset disabled>` is disabled: its look, its tab
  stop, its parts that are not native controls and what it tells an agent. It follows the
  fieldset when the attribute changes, and stays enabled in the fieldset's first `<legend>`.
- **Required.** `required` leaves a native submit to the page, and a law now holds that: no
  member writes the native `required` attribute.

`Slider`, `DateRangePicker`, `SegmentedControl`, `ToggleGroup`, `ChoiceCard` and `SignaturePad`
take a `name` and post their value. A ToggleGroup and a ChoiceCard that takes several post one
input per chosen value under the name, a range Slider its low end then its high end, and a
DateRangePicker its start then its end. A SignaturePad posts its strokes as JSON text. The prop reaches the Swift and Kotlin contracts,
where no rendering draws it. In Kotlin the generated composables take `name` before `messages`
and `id`, so a call that passes those by position needs their names.

In React the `Slider` no longer moves focus to its thumb when its form resets.

`RadioGroup` and a single `ChoiceCard` no longer report `null` or an empty string when a reset
puts back nothing chosen: their handler takes a chosen value, and they report nothing then. A
`Select` in React reports `null`, not an empty string, when a reset leaves nothing chosen. The
generated `NumberInput` no longer writes the native `required` attribute.

The engine exports `followForm`, `followFieldset` and `inDisabledFieldset`, and `@polymorph/react`
exports `useFormControl`, `useFormReset` and `useFormResetting`, for a vendored or bespoke control
that should follow its form the same way. The engine's `followFormReset` now hears the reset as it
bubbles, in the field's document or shadow root, and does nothing for a cancelled reset.
`docs/consuming.md` states what each member posts and what a reset and a fieldset do.
