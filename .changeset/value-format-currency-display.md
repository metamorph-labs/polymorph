---
"@polymorph/engine": minor
"@polymorph/react-ui": minor
"@polymorph/native": minor
---

A chart's `ValueFormat` takes `currencyDisplay`, `Intl`'s own option: `symbol` (the default, the
locale's symbol, "JP¥" in English), `narrowSymbol` ("¥"), `code` or `name`. SwiftUI's
`PMValueFormat` takes it too, and SwiftUI's charts now round a half away from zero, as `Intl` does
on the web, where Foundation's default rounded a half to even: £208.50 is £209 on both. An iOS app
formats a figure as its charts do with `PMValueFormat.string(_:locale:)`. What changes for an
existing consumer: an iOS chart value that ends in exactly a half of its last digit rounds up,
as on the web. NumberInput's `format` does not take `currencyDisplay`.
