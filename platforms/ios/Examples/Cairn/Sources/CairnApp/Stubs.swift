import PolymorphUI
import SwiftUI

private struct Stub: View {
  let title: String
  var body: some View {
    PMListPage(
      loadStatus: .empty, title: title, emptyState: PMEmptyStateProps(title: title)
    ) { EmptyView() }
  }
}

struct MyWorkRoute: View { var body: some View { Stub(title: "My work") } }
struct IssuesRoute: View { var body: some View { Stub(title: "Issues") } }
struct InboxRoute: View { var body: some View { Stub(title: "Inbox") } }
struct ProjectsRoute: View { var body: some View { Stub(title: "Projects") } }
struct SettingsRoute: View { var body: some View { Stub(title: "Settings") } }
struct CyclesRoute: View { var body: some View { Stub(title: "Cycles") } }
struct TeamRoute: View { var body: some View { Stub(title: "Team") } }
struct IssueScreen: View { let id: String; var body: some View { Stub(title: id) } }
struct ProjectScreen: View { let id: String; var body: some View { Stub(title: id) } }
struct BoardScreen: View { let projectId: String; var body: some View { Stub(title: projectId) } }
struct CycleScreen: View { let id: String; var body: some View { Stub(title: id) } }
struct NewIssueRoute: View { let request: NewIssueRequest; var body: some View { Stub(title: "New") } }
