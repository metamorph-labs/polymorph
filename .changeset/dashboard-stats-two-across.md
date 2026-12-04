---
"@polymorph/recipes": minor
"@polymorph/react-ui": minor
"@polymorph/vue-ui": minor
"@polymorph/svelte-ui": minor
"@polymorph/solid-ui": minor
"@polymorph/angular-ui": minor
"@polymorph/elements-ui": minor
"@polymorph/native": minor
---

Dashboard's stat row is two across below `52rem` on the web, and below `44rem` in SwiftUI and
Compose, where it followed Grid's rule and fell to one stat per row below `28rem`. Three stats no
longer fill a phone's first screen before the first panel. A stat's figure steps down to fit its
half-width card rather than break, so the numbers stay whole. What changes for a consumer: a
Dashboard on a phone, or in any page narrower than that line, draws its stats two to a row (two
side by side, three as two and one, four as two and two). The web's line is `52rem`, not the
body's `44rem`, because four across between the two leaves a card narrower than a label of three
words and its icon, and the label takes three lines. Nothing else moves, and Grid itself is
unchanged.
