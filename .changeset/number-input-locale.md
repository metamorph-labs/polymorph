---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`NumberInput` takes `locale`, a BCP 47 tag (`de-DE`), the same prop the charts and DatePicker
take. The field writes its number in that locale, its grouping, decimal mark and digits, and reads
what a person types or pastes the same way, so `de-DE` shows `184.000 $` and reads `1.234,50` as
1234.5. Without it the field keeps the locale it uses today. On React the stepper Buttons' default
names follow the locale too; `messages` still overrides them.
