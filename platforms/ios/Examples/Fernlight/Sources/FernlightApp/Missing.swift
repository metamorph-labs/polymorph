// The page a picture, an album or an episode shows when it is not in the
// studio: an address from the activity that names something deleted for good,
// or a launch that names an id that does not exist.

import PolymorphUI
import SwiftUI

struct MissingPage: View {
  let title: String
  let body_: String
  let action: String
  let onAction: () -> Void

  init(title: String, body: String, action: String, onAction: @escaping () -> Void) {
    self.title = title
    body_ = body
    self.action = action
    self.onAction = onAction
  }

  var body: some View {
    PMDetailPage(loadStatus: .ready, title: Words.Missing.title) {
      PMEmptyState(
        title: title, icon: .search, headingLevel: .headingLevel2, description: body_,
        action: {
          PMButton(label: action, appearance: .softAccent, onClick: onAction)
        })
    }
  }
}
