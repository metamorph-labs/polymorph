---
'@polymorph/recipes': patch
---

AppShell's content region wraps with `overflow-wrap: break-word` in place of `anywhere`. A word wider
than the region still breaks where it would overflow, and a member's text inside the shell keeps its
minimum width, so a label in a narrow cell (a horizontal Stepper's step, a SegmentedControl's
segment, a Table's header) breaks between words instead of letter by letter at a phone's width.
