---
"@polymorph/native": minor
---

SwiftUI and Compose: `Dashboard.Panel` and Table's `Head`, `Body` and `Foot` are public parts with
contracts, so a native screen can name them. `PMDashboard.Panel(props: PMDashboardPanelProps(…))`
and `PMDashboardPanel(title:) { … }` draw a titled region as a Card, as on the web;
`PMTable.Head`, `PMTableBody` and `PMTable.Foot` in SwiftUI (`Body` is the name SwiftUI's `View`
reserves), and `PMTableHead`, `PMTableBody` and `PMTableFoot` in Compose, hold their rows and draw
them as they are. Nothing an app already writes changes.
