---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

A `ProviderButton`, a `SplitButton`, a `CopyButton` and an `AvatarButton` in a `SettingsRow` are
described by the row's label and description. Each takes `aria-labelledby` and `aria-describedby`
(`ProviderButton` already took the second), and both describe it: the member keeps its required
`label` as its accessible name, which a ProviderButton and a SplitButton's primary half draw and a
CopyButton and an AvatarButton show in their name tip. A SplitButton's chevron keeps `menuLabel`.
Before, the row's ids did not reach these members on the web, so nothing tied the row's words to
the control. On iOS the row was one element named by its own label, which hid the words a
ProviderButton or a SplitButton draws and left a SplitButton's chevron with nothing VoiceOver could
press. The row is now named by the member's `label`, with the row's label first in the hint, and a
SplitButton stays two controls: its primary half takes the row's label and description as its
hint, and its chevron is an element of its own. On Android the row's label, which the row hid from
TalkBack, is read as a node of its own.
