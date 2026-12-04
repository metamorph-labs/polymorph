---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A small `Avatar`'s initials are drawn at 0.44 of its diameter, 10.6px in the 24px circle, where
they were `text.xs` (12.5px) and two capitals reached the circle's edge. The family, weight and
tracking stay `text.xs`'s. The `md` and `lg` sizes are unchanged.

In an `Avatar.Group`, each mark overlaps the one before it by an eighth of its diameter, where it
was a quarter: 3px, 4px and 6px at `sm`, `md` and `lg`, where they were 6px, 8px and 12px. With
the 2px ring, a quarter reached into the second initial of the mark it covered. A group is wider
by the difference for each mark after the first.
