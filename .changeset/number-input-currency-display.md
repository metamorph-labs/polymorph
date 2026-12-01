---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

NumberInput's `format` takes `currencyDisplay`, as a chart's `ValueFormat` does: `symbol` (the
default, the locale's symbol, "CA$" in American English), `narrowSymbol` ("$"), `code` ("CAD") or
`name` ("Canadian dollars"), so a field writes money the way a chart beside it does. Each reads
back what it writes. A currency field also reads a figure written with any of its currency's marks
in its locale: "CAD 1,234.50" pasted into a field that writes "CA$1,234.50" commits 1234.5, where
the web refused it before. SwiftUI's `PMNumberFormat` and Compose's take `currencyDisplay` too;
Android writes the ISO code for `name`, as its charts do, because the platform's class library has
no plural currency names. The engine exports `withoutOtherCurrency`, the rule every web renderer
reads with. What changes for an existing consumer: on React a paste that replaces the whole field
is read by the field's locale as typed text is, so "1.234,50" pasted into an American field is
refused instead of read as 1.2345.
