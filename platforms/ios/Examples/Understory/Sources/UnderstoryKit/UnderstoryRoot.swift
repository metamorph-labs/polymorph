// The app's root: sign-in until someone signs in, then AppShell, whose four
// NavItems are the system's tab bar on a phone. It installs the pairing, the
// mode and the density the person chose, the loader for the bundled picture,
// the sheet that holds the project form and the add-sources form, and the
// app's one Toast on the page in front.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct UnderstoryRoot: View {
  @State private var app: AppModel
  @Environment(\.scenePhase) private var phase

  init(app: AppModel) {
    _app = State(initialValue: app)
  }

  var body: some View {
    Group {
      if app.signedIn {
        shell
      } else {
        SignInRoute().noticed(by: app)
      }
    }
    .sensoryFeedback(.success, trigger: app.notice?.id)
    .density(app.signedIn ? app.preferences.density : .system)
    .pmTheme(app.theme)
    .environment(\.pmImageLoader, .assets())
    .preferredColorScheme(app.colorScheme)
    .environment(app)
    .onChange(of: phase) { _, next in
      if next != .active { app.store.flush() }
    }
  }

  private var shell: some View {
    let router = app.router
    return PMAppShell(
      sidebar: {
        ForEach(Tab.allCases, id: \.self) { tab in
          PMAppShell.NavItem(
            label: tab.label, icon: tab.icon, current: router.tab == tab,
            onSelect: { router.select(tab) })
        }
      },
      compactNavigation: .bar,
      transitionKey: router.tab.rawValue
    ) {
      first(router.tab)
        .followsLinks(app)
        .pushing(0, on: router.tab, app: app) { destination(for: $0, at: 1) }
    }
    .sheet(item: Binding(get: { router.sheet }, set: { router.sheet = $0 })) { sheet in
      Group {
        switch sheet {
        case .projectForm(let id): ProjectFormRoute(projectId: id)
        case .addSources(let id): AddSourcesRoute(projectId: id)
        }
      }
      .density(app.preferences.density)
      .environment(app)
      .pmTheme(app.theme)
      .preferredColorScheme(app.colorScheme)
    }
  }

  /// A tab's first screen.
  @ViewBuilder
  private func first(_ tab: Tab) -> some View {
    switch tab {
    case .projects: ProjectsRoute()
    case .artifacts: ArtifactsRoute()
    case .history: HistoryRoute()
    case .settings: SettingsRoute()
    }
  }

  /// The screen a destination names, `depth` screens above its tab's first one.
  private func destination(for destination: Destination, at depth: Int) -> AnyView {
    let tab = app.router.tab
    let next = { (pushed: Destination) in self.destination(for: pushed, at: depth + 1) }
    let page: AnyView =
      switch destination {
      case .projectView(let id, let tab): AnyView(ProjectScreen(projectId: id, tab: tab))
      case .chat(let id, let projectId):
        AnyView(ChatScreen(conversationId: id, projectId: projectId))
      case .artifactView(let id, let version):
        AnyView(ArtifactScreen(artifactId: id, opened: version))
      case .sourceView(let id, let paragraph):
        AnyView(SourceScreen(sourceId: id, paragraph: paragraph))
      // The forms are the sheet's, and are never pushed.
      case .projectForm(let id): AnyView(ProjectFormRoute(projectId: id))
      case .addSources(let id): AnyView(AddSourcesRoute(projectId: id))
      }
    return AnyView(page.followsLinks(app).pushed(depth, on: tab, app: app, then: next))
  }
}

extension View {
  /// The app's notice over this view, when `shown`. A notice with an action offers it for eight
  /// seconds.
  func noticed(by app: AppModel, shown: Bool = true) -> some View {
    overlay {
      if shown, let notice = app.notice {
        PMToast(
          title: notice.title, tone: .success,
          action: notice.action.map { act in
            PMToastAction(
              label: notice.actionLabel ?? Words.Shell.undo,
              onClick: {
                app.clearNotice()
                act()
              })
          },
          durationMs: notice.action == nil ? nil : 8000,
          id: String(notice.id), onDismiss: { app.clearNotice() })
      }
    }
  }

  /// A page `depth` screens up `tab`'s stack: it pushes the screen the router holds above it,
  /// and shows the notice while it is the page in front.
  func pushing(
    _ depth: Int, on tab: Tab, app: AppModel, then next: @escaping (Destination) -> AnyView
  ) -> some View {
    navigationDestination(item: app.router.pushed(depth, on: tab), destination: next)
      .noticed(
        by: app,
        shown: app.router.sheet == nil && app.router.tab == tab
          && app.router.depth(of: tab) == depth)
  }

  /// A pushed page: on the app's background, under the system's navigation bar, which draws
  /// Back and no title, because every archetype draws its own.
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
