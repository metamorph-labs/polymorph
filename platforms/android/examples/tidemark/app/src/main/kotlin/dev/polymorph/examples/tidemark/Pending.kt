package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable

@Composable fun OverviewRoute(store: TidemarkStore, session: Session) {}
@Composable fun ReportsRoute(store: TidemarkStore, session: Session) {}
@Composable fun AccountsRoute(store: TidemarkStore, session: Session) {}
@Composable fun SegmentsRoute(store: TidemarkStore, session: Session) {}
@Composable fun AnnotationsRoute(store: TidemarkStore, session: Session) {}
@Composable fun ReportRoute(store: TidemarkStore, session: Session, reportId: String?, kind: ReportKind?) {}
@Composable fun AccountRoute(store: TidemarkStore, session: Session, accountId: String) {}
@Composable fun SegmentFormRoute(store: TidemarkStore, session: Session, segmentId: String?) {}
@Composable fun SettingsRoute(store: TidemarkStore, session: Session, onSignOut: () -> Unit) {}
@Composable fun SearchRoute(store: TidemarkStore, session: Session) {}
