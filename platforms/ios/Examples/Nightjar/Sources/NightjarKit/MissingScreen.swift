// A record that is not there: a made-up number, a deleted rule, a revoked
// token, or a deploy whose archived record is gone. The web draws its
// NotFound page with one way back; on a phone it is a DetailPage whose
// body is an EmptyState, and the system's Back is the other way out.

import PolymorphUI
import SwiftUI

struct MissingScreen: View {
  @Environment(AppModel.self) private var app
  let title: String
  let description: String

  var body: some View {
    PMDetailPage(loadStatus: .ready, title: title) {
      PMEmptyState(
        title: title, icon: .search, description: description,
        action: {
          PMButton(
            label: app.words.missing.back, appearance: .outlineNeutral,
            onClick: { app.router.back() })
        })
    }
  }
}
