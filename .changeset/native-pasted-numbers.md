---
'@polymorph/native': patch
---

SwiftUI and Compose: `PhoneInput` takes a number written with its calling code that arrives whole
wherever it lands in the field: a paste of `+44 7700 900123` into a field that held digits sets
the country and replaces them, as on the web, where it ran the digits together. Compose:
`NumberInput` reads a pasted or typed figure in either way of writing it. The last `.` or `,` is
the decimal point when the text has both, a lone `,` is one unless exactly three digits follow it,
and a separator written twice groups, so `1.234,50` reads as 1234.5 and `1,5` as 1.5, where they
read as 1.2345 and 15.
