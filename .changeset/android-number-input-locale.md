---
'@polymorph/native': patch
---

Android: `PMNumberInput` reads `locale`, a BCP 47 tag. The field writes its number with the platform's number format for the tag, as the charts do, and reads typed text with the tag's decimal mark, grouping mark and minus sign, so `de-DE` writes 184000 dollars as "184.000 $" and reads that text back as 184000. Without `locale` the field writes and reads as before.
