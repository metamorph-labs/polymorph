// Placeholder until the library, accounts and search are written.
import PolymorphUI
import SwiftUI

struct ReportsRoute: View {
  var body: some View { PMText("Reports") }
}

struct DetailsSheet: View {
  let reportId: String
  var body: some View { PMText("Details") }
}

struct AccountsRoute: View {
  let drill: Drill?
  var body: some View { PMText("Accounts") }
}

struct AccountRoute: View {
  let accountId: String
  var body: some View { PMText("Account") }
}

struct SearchRoute: View {
  var body: some View { PMText("Search") }
}
