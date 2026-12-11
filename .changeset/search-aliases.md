---
'@polymorph/mcp': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

`search_components` and `polymorph search` find a member by what other systems call it, from the
alias table `design/aliases.json`, which now gives every member a few other names: `wizard` finds
`Stepper`, `profile picture` finds `Avatar`, `key value` finds `DescriptionList`, `sidebar
navigation` finds `AppShell` and `SectionNav`, and `popup` finds `Dialog` and `Popover` before a
date field. A word in a purpose counts where it starts a word, above a match inside one. Such a hit
says what it matched (`` alias `wizard` ``). A query that matches nothing is answered with up to
three members whose names are nearest it, each marked `nearest name`, and `polymorph search` says
that nothing matched above them.
