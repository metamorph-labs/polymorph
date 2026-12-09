package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable

@Composable fun OverviewRoute(app: Nightjar) = Missing("Overview", "", "Back") { app.router.back() }
@Composable fun ServiceRoute(app: Nightjar, id: String) = Missing("Service", id, "Back") { app.router.back() }
@Composable fun DeployRoute(app: Nightjar, id: String) = Missing("Deploy", id, "Back") { app.router.back() }
@Composable fun IncidentRoute(app: Nightjar, id: String) = Missing("Incident", id, "Back") { app.router.back() }
@Composable fun LogsRoute(app: Nightjar) = Missing("Logs", "", "Back") { app.router.back() }
@Composable fun AlertsRoute(app: Nightjar) = Missing("Alerts", "", "Back") { app.router.back() }
@Composable fun RuleRoute(app: Nightjar, d: Destination.RuleForm) = Missing("Rule", "", "Back") { app.router.back() }
@Composable fun AccessRoute(app: Nightjar) = Missing("Access", "", "Back") { app.router.back() }
@Composable fun AuditRoute(app: Nightjar) = Missing("Audit", "", "Back") { app.router.back() }
@Composable fun SecretDialog(app: Nightjar) {}
