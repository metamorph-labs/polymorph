---
'@polymorph/rules': patch
'@polymorph/tools': patch
---

`polymorph/no-raw-styles` answers two cases with the route that applies to them.

- A length in a media or container query (`matchMedia('(width < 30rem)')`, an `@media` key) is a
  breakpoint, not a space step. Its report says members follow the width themselves, names
  `docs/layout.md`, and offers the layout members that adapt to their container, where it used to
  offer `gap={…}` and `p={…}`.
- A `className`, `class` or `style` on a member says which rung answers it. One that sets a space
  or a radius step names the member's `patch` (`p-0` on a `Card` is
  `<Card patch={{ p: 0 }}>`, rung 3). Otherwise the report names the `patch` on a member that
  takes one, the member's own `variant` and `tone` on one that does not (rung 1), and a
  `<Bespoke>` zone for any other look (rung 4).

The rule reports the same code as before, and only the messages change. A test that matches the
old text of either message needs the new text.
