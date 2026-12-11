---
'@polymorph/native': patch
---

iOS: `PMPricingTable` reads a plan's `current` and the table's `currentLabel`. The current plan's badge says `currentLabel`, "Current plan" by default, in the success tone in place of its own badge, and its action is a disabled Button with the same words in the plan's own look, whatever `action` holds. `PMStrings.currentPlan` is the default's catalog entry.
