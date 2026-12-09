// The app's root: the sign-in screen until someone signs in, then AppShell,
// whose five NavItems are the system's tab bar on a phone. It installs the
// pairing, the mode and the density the person chose, the loader for the
// bundled picture, the new-issue form's sheet, a person's profile and the
// app's one Toast on the page in front.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct CairnRoot: View {
  @State private var app: AppModel
  @Environment(\.scenePhase) private var phase

  init(app: AppModel) {
    _app = State(initialValue: app)
  }

  var body: some View {
    Group {
      if app.accountId != nil {
        shell
      } else {
        SignInRoute().flashed(by: app)
      }
    }
    // A change is felt as well as shown, as the system's own confirmations are.
    .sensoryFeedback(.success, trigger: app.flash?.id)
    .pmTheme(app.theme)
    .environment(\.pmImageLoader, .assets())
    .preferredColorScheme(app.colorScheme)
    .environment(app)
    .onChange(of: phase) { _, next in
      if next != .active { app.saveNow() }
    }
  }

  private var shell: some View {
    let router = app.router
    return PMAppShell(
      sidebar: {
        ForEach(Tab.allCases, id: \.self) { tab in
          PMAppShell.NavItem(
            label: tab.label, icon: tab.icon, current: router.tab == tab,
            onSelect: { router.select(tab) },
            end: {
              if tab == .inbox, app.unread > 0 { PMBadge(count: Double(app.unread)) }
            })
        }
      },
      compactNavigation: .bar,
      transitionKey: router.tab.rawValue
    ) {
      dense {
        first(router.tab)
          .pushing(0, on: router.tab, app: app) { destination(for: $0, at: 1) }
      }
    }
    .sheet(item: Binding(get: { router.newIssue }, set: { router.newIssue = $0 })) { request in
      NewIssueRoute(request: request)
        .environment(app)
        .pmTheme(app.theme)
        .preferredColorScheme(app.colorScheme)
    }
  }

  /// The page at the density the person chose, or the theme's own.
  @ViewBuilder
  private func dense<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
    switch app.prefs.density {
    case "compact": PMDensityScope(value: .compact) { content() }
    case "standard": PMDensityScope(value: .standard) { content() }
    case "comfortable": PMDensityScope(value: .comfortable) { content() }
    default: content()
    }
  }

  /// A tab's first screen.
  @ViewBuilder
  private func first(_ tab: Tab) -> some View {
    switch tab {
    case .myWork: MyWorkRoute()
    case .issues: IssuesRoute()
    case .inbox: InboxRoute()
    case .projects: ProjectsRoute()
    case .settings: SettingsRoute()
    }
  }

  /// The screen a destination names, `depth` screens above its tab's first one.
  private func destination(for destination: Destination, at depth: Int) -> AnyView {
    let tab = app.router.tab
    let next = { (pushed: Destination) in self.destination(for: pushed, at: depth + 1) }
    let page: AnyView =
      switch destination {
      case .issue(let id): AnyView(IssueScreen(id: id))
      case .project(let id): AnyView(ProjectScreen(id: id))
      case .board(let id): AnyView(BoardScreen(projectId: id))
      case .cycles: AnyView(CyclesRoute())
      case .cycle(let id): AnyView(CycleScreen(id: id))
      case .team: AnyView(TeamRoute())
      }
    return AnyView(page.pushed(depth, on: tab, app: app, then: next))
  }
}

extension View {
  /// The app's Toast over this view, when `shown`. A change that can be
  /// undone offers Undo for eight seconds.
  func flashed(by app: AppModel, shown: Bool = true) -> some View {
    overlay {
      if shown, let flash = app.flash {
        PMToast(
          title: flash.title, tone: flash.tone == .success ? .success : .info,
          action: flash.undoable
            ? PMToastAction(label: Words.Undo.action, onClick: { app.undo() }) : nil,
          durationMs: flash.undoable ? 8000 : nil,
          id: String(flash.id), onDismiss: { app.dismissFlash() })
      }
    }
  }

  /// A page `depth` screens up `tab`'s stack: it pushes the screen the router
  /// holds above it, and shows the Toast while it is the page in front.
  func pushing(
    _ depth: Int, on tab: Tab, app: AppModel, then next: @escaping (Destination) -> AnyView
  ) -> some View {
    navigationDestination(item: app.router.pushed(depth, on: tab), destination: next)
      .flashed(by: app, shown: app.router.tab == tab && app.router.depth(of: tab) == depth)
  }

  /// A pushed page: on the app's background, under the system's navigation
  /// bar, which draws Back and no title, because every archetype draws its own.
  func pushed(
    _ depth: Int, on tab: Tab, app: AppModel, then next: @escaping (Destination) -> AnyView
  ) -> some View {
    modifier(PushedChrome())
      .pushing(depth, on: tab, app: app, then: next)
  }
}

private struct PushedChrome: ViewModifier {
  @Environment(\.pmTheme) private var theme

  func body(content: Content) -> some View {
    content
      .background(theme.colors.bgApp.color)
      #if os(iOS)
        .toolbar(.visible, for: .navigationBar)
        .navigationBarTitleDisplayMode(.inline)
      #endif
  }
}

// MARK: - Sign in

struct SignInRoute: View {
  @Environment(AppModel.self) private var app
  @State private var account = "ines"

  var body: some View {
    SignInView(
      model: SignInModel(
        loadStatus: .ready,
        accounts: app.accounts.map {
          PMChoiceCardOption(value: $0.id, label: $0.name, description: $0.role, icon: .user)
        },
        account: account, picture: "cairn"),
      actions: SignInActions(
        onAccountChange: { account = $0 },
        onSubmit: { app.signIn(account) }))
  }
}
