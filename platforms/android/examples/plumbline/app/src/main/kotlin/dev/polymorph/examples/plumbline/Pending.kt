package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable

@Composable fun PipelineRoute(store: PlumblineStore, state: AppState) {}
@Composable fun ForecastRoute(store: PlumblineStore, state: AppState) {}
@Composable fun AccountsRoute(store: PlumblineStore, state: AppState) {}
@Composable fun TeamRoute(store: PlumblineStore, state: AppState) {}
@Composable fun DealRoute(store: PlumblineStore, state: AppState, id: String) {}
@Composable fun AccountRoute(store: PlumblineStore, state: AppState, id: String) {}
@Composable fun SettingsRoute(store: PlumblineStore, state: AppState, onSignOut: () -> Unit) {}
@Composable fun SearchRoute(store: PlumblineStore, state: AppState) {}
@Composable fun DealOverlays(store: PlumblineStore, state: AppState) {}
