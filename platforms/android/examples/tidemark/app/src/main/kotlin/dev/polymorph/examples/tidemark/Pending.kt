package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable

@Composable fun SegmentsRoute(store: TidemarkStore, session: Session) {}
@Composable fun AnnotationsRoute(store: TidemarkStore, session: Session) {}
@Composable fun SegmentFormRoute(store: TidemarkStore, session: Session, segmentId: String?) {}
@Composable fun SettingsRoute(store: TidemarkStore, session: Session, onSignOut: () -> Unit) {}
@Composable fun SearchRoute(store: TidemarkStore, session: Session) {}
