---
'@polymorph/native': patch
---

OTPInput on Android adds two digits typed before the screen is drawn again to the code. The field
compared what arrived with the code its last composition drew, so the second digit read as two
digits at once, which is how a paste arrives, and the two replaced the digits already entered.
It now compares with the code it last wrote.
