---
'@polymorph/recipes': patch
'@polymorph/native': patch
---

`Stepper`'s labels no longer break letter by letter inside `AppShell`. The shell's content region
breaks a word anywhere, and every member in it inherited that, so a horizontal Stepper's steps
shrank to one letter of their labels on a phone. A step's copy now breaks a word only where it
would run out of the step, so the row wraps steps onto the next line as its spec says. On iOS a
phone-width row insets each label by half the step gap, so two labels never meet.
