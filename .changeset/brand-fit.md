---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/tools': patch
---

A system file may fill a ToggleGroup chip that is on with the accent: `overrides.chip.on: "solid"`
draws it as a solid Button is drawn, with its label and its check in the accent's contrast colour.
The default, `wash`, is unchanged. A heading weight (`overrides.type.titleWeight`,
`overrides.type.displayWeight`) may now be 800 or 900. The system card names both, and says that
`presentation="sheet"` draws a Dialog as a bottom sheet on a phone. The SwiftUI and Compose chips
do not read `chip.on`.
