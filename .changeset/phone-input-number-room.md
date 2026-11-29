---
'@polymorph/recipes': patch
'@polymorph/native': patch
---

`PhoneInput`'s number keeps room for fourteen digits, the longest national number E.164 allows,
on every platform. On a phone the country took more than half the row and the number held about
ten digits. The number's floor is now nine text-entry ems (nine of the field's type size on iOS
and Android) and its padding, and the country gives up the row's shortfall first, so on a phone it
shows its calling code and the start of its name. Wider rows are unchanged.
