# Localisation

Polymorph ships no translations. It makes a product in any language possible: every word a
component shows or announces comes from the app, dates and numbers are written in the reader's
conventions, and every layout mirrors for a language read right to left. Tests hold the
components to each of these.

## Words

Every word a component draws or announces has a prop with an English default. This includes the
words a screen reader hears and nobody sees: a button's name, a count read out, an announcement
that something was removed.

A single word or phrase is a prop of its own, such as CodeBlock's `copyLabel` or TagInput's
`removedLabel`. A component with several takes them as one `messages` object:

```tsx
<Pagination
  page={page}
  pageCount={pageCount}
  onPageChange={setPage}
  messages={{
    previous: 'Page précédente',
    next: 'Page suivante',
    page: (n) => `Page ${n}`,
  }}
/>
```

A sentence that holds a number or a name is a function, because plural rules and word order
differ between languages. The chart members share one catalogue, `ChartMessages`. Its English
defaults are exported as `DEFAULT_CHART_MESSAGES`, so an app can replace one sentence and keep
the rest ([charts.md](charts.md)).

The props have the same names in Vue, Svelte, Solid and Angular. On a page with no build, a
catalogue that holds a function is set on the element's property from script, because an
attribute holds only JSON ([frameworks.md](frameworks.md)).

Two laws hold this. `packages/rules/src/localization.test.ts` fails when a React member, or a
description the other web frameworks' members are generated from, writes a word its host cannot
replace. It also reads the state machines the generated members are built on for words they
write themselves. `packages/react-ui/src/charts/chart-messages.test.tsx` renders every chart for
a French host and fails on any English default left on the page.

## Dates, times and numbers

A component that writes a date, a time, a number or a duration formats it with `Intl`, and takes
a `locale` prop. Without one, it uses the browser's language. The locale decides:

- the names of months and days, and the first day of the week in a Calendar;
- the order of a date field's parts (day, month, year) and the separator between them;
- whether a time field uses a 12-hour or a 24-hour clock, which TimeInput's `hourCycle` can
  override;
- how a number is grouped and where its decimal point goes;
- in an EventCalendar, the name of the period, the first day of the week and whether the hours
  are labelled on a 12-hour or a 24-hour clock.

A word `Intl` has no entry for, such as the name of an empty date segment, is in the
component's `messages`.

## Right to left

A product in a right-to-left language sets `dir="rtl"` on `<html>`. Every component in every
web framework follows it, the elements included. The recipes are written in logical CSS
properties, so a layout mirrors without a second stylesheet. The arrow keys, a Slider's track,
a submenu's side and a Tabs strip turn with the page. A section of a page can set its own `dir`,
and the components inside it follow that. Each foundation exports `useDirection` for an app's
own code ([consuming.md](consuming.md#right-to-left)).

## iOS and Android

The SwiftUI and Compose components write no text of their own: every word comes from a prop,
and a law on each platform fails a component that writes one. Where a spec names a default,
such as a dialog's "Close" or a page's "Try again", it is in `PMStrings`, in English. On iOS each
default is looked up in the app's string catalog, so translating it there replaces it. On
Android, an app provides its translations through `LocalPMStrings`. Both follow the platform's
layout direction ([native.md](native.md)).

## What the app does

- It holds the translations, and passes them to the components.
- It chooses the reader's language and sets `locale` and `dir` from it.
- It translates its own words: the headings, labels and content it passes in.
