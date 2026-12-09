package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable

@Composable fun CalendarRoute(app: LindenDeskModel, state: AppState, now: Now) {}
@Composable fun PatientsRoute(app: LindenDeskModel, state: AppState, now: Now) {}
@Composable fun WaitingRoute(app: LindenDeskModel, state: AppState, now: Now) {}
@Composable fun RotaRoute(app: LindenDeskModel, state: AppState, now: Now) {}
@Composable fun SettingsRoute(app: LindenDeskModel, state: AppState, now: Now) {}
@Composable fun MoreRoute(app: LindenDeskModel, state: AppState) {}
@Composable fun PatientRoute(app: LindenDeskModel, state: AppState, now: Now, patientId: String) {}
@Composable fun IntakeRoute(app: LindenDeskModel, state: AppState, now: Now) {}
@Composable fun ClinicsRoute(app: LindenDeskModel, state: AppState, now: Now) {}
@Composable fun InsightsRoute(app: LindenDeskModel, state: AppState, now: Now) {}
