package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable

@Composable fun AuditRoute(app: Nightjar) = Missing("Audit", "", "Back") { app.router.back() }
