---
'@polymorph/native': patch
---

iOS: `PMNumberInput` reads `locale`, a BCP 47 tag. With it the field writes and reads its number in that locale in place of the environment's, so a figure keeps one form whatever the device is set to. Without it the field follows the environment's locale as before.
