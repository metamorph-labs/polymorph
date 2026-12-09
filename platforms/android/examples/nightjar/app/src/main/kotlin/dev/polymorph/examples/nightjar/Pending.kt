package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable

@Composable fun AccessRoute(app: Nightjar) = Missing("Access", "", "Back") { app.router.back() }
@Composable fun AuditRoute(app: Nightjar) = Missing("Audit", "", "Back") { app.router.back() }
@Composable fun SecretDialog(app: Nightjar) {}
