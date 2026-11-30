---
"@polymorph/native": patch
---

The red rules for SwiftUI and Compose application code. They refuse what the web's red rules
refuse, under the same names: a colour, a font or a length written out (`Color.red`,
`.font(.title)`, `.padding(12)`, `Color(0xFF…)`, `FontWeight.Bold`, `16.dp`), a style put on a
member, a platform control, overlay or gesture where a member exists (`Button`, `.onTapGesture`,
Material's `Button`, `Modifier.clickable`), an SF Symbol or a Compose icon named outside
`PMIcon`, an animation or a motion library, a chart library, two openers on one page, and a
trailing icon that does not point onward. A value read from the theme is lawful, the tab bar and
the navigation stack stay the app's, and a `PMBespoke` zone lifts the rules for what it holds.
Nothing turns a rule off but a zone, and the inventory lists every zone, scope and patch.

Nothing changes for an app that does not turn them on. On iOS, add the build tool plugin to the
app's target (`plugins: [.plugin(name: "PolymorphLint", package: "polymorph")]`, or Run Build
Tool Plug-ins in Xcode), and run `swift package polymorph-lint --inventory` for the exceptions.
On Android, add `lintChecks("com.github.metamorph-labs.polymorph:lint:v<version>")` to the app's
module. `docs/native.md` has the steps and `docs/rules.md` the rules.
