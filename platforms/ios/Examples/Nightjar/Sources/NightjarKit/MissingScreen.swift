// A record that is not there: a made-up number, a deleted rule, a revoked
// token, or a deploy whose archived record is gone. The web draws its
// NotFound page with one way back, and a phone draws the same as a
// DetailPage under the system's navigation bar.

import PolymorphUI
import SwiftUI

struct MissingScreen: View {
  @Environment(AppModel.self) private var app
  let title: String
  let description: String

  var body: some View {
    // The web draws its NotFound page with one way back; on a phone that is a DetailPage whose
    // meta says what is missing, with the system's Back beside its own.
    PMDetailPage(
      loadStatus: .ready, title: title,
      meta: { PMText(description, tone: .secondary) },
      actions: {
        PMButton(
          label: app.words.missing.back, appearance: .outlineNeutral, icon: .back,
          onClick: { app.router.back() })
      }
    ) {
      EmptyView()
    }
  }
}
