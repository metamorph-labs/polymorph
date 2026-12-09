package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable

@Composable fun TeamRoute(store: PlumblineStore, state: AppState) {}
@Composable fun SettingsRoute(store: PlumblineStore, state: AppState, onSignOut: () -> Unit) {}
@Composable fun SearchRoute(store: PlumblineStore, state: AppState) {}
