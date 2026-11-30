---
"@polymorph/native": patch
---

Compose: `PMPageHeader`, `PMDetailPage`'s header, `PMPhoneInput` and `PMPageRegions` no longer
throw when a parent offers them no width to fill, as a row that asks for an intrinsic width or a
horizontal scroll does. Each read the unbounded width as a size: the header and the regions laid
themselves out at it, and the phone row gave the number a width no constraint can hold. Offered no
bound, a header is as wide as its text and its actions side by side, the phone row asks for the
country at its width and the number at its least, and the regions stack at their own widths.
