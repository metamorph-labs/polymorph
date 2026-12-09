// The choice of a new report's kind, as a sheet over the tab (the web's "New report" Menu,
// `screens/ReportsPage.tsx`). Each of the seven kinds is a row that says what it answers; a press
// closes the sheet and opens a new report of that kind on the Reports tab, unsaved until the
// person saves it. Written by hand: a row that closes the sheet and moves to another tab is an
// action a screen spec's list cannot name.

import PolymorphUI
import SwiftUI

struct NewReportSheet: View {
  @Environment(Tidemark.self) private var app

  var body: some View {
    NewReportView(
      onPick: { kind in
        let router = app.router
        router.dismiss()
        if router.area == .reports {
          router.open(.newReport(kind))
        } else {
          router.show(.reports, [.newReport(kind)])
        }
      },
      onCancel: { app.router.dismiss() })
  }
}

/// The sheet itself: the kinds, and a way out. It holds no state.
struct NewReportView: View {
  let onPick: @MainActor (ReportKind) -> Void
  let onCancel: @MainActor () -> Void

  var body: some View {
    PMFormPage(
      loadStatus: .ready, title: AppWords.newReportTitle,
      actions: {
        PMButton(label: Words.Common.cancel, appearance: .ghostNeutral, onClick: onCancel)
      },
      description: AppWords.newReportDescription
    ) {
      PMCard {
        PMList(label: AppWords.Report.kinds) {
          ForEach(ReportKind.allCases, id: \.self) { kind in
            PMList.Item(
              title: Words.kindLabel(kind), description: Words.kindHelp(kind),
              onSelect: { onPick(kind) },
              leading: { PMIcon(name: kindIcon(kind)) },
              trailing: { PMIcon(name: .next, size: .sm) })
          }
        }
      }
    }
  }
}
