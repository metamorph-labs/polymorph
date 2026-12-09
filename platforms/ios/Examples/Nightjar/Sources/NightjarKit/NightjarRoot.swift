// The app's root: the sign-in screen until someone signs in, then AppShell,
// whose five NavItems are the system's tab bar on a phone. It installs the
// pairing, the mode and the density the person chose, runs the clock while
// live data runs, carries the frame's Banner (the open incident, or the
// paused notice), the sheets, and the app's one Toast on the page in front.
//
// The router holds the tab and the screens pushed on each tab's stack. Each
// page pushes the next with `navigationDestination(item:)`, bound to the
// router, so the system draws Back and takes the edge swipe.

import PolymorphTokens
import PolymorphUI
import SwiftUI

public struct NightjarRoot: View {
  @State private var app: AppModel
  @Environment(\.scenePhase) private var phase

  public init(app: AppModel) {
    _app = State(initialValue: app)
  }

  public var body: some View {
    themed
      .pmTheme(app.theme)
      .preferredColorScheme(app.colorScheme)
      .environment(app)
      // The addresses in the data are made up, and the app uses no network.
      .environment(\.openURL, OpenURLAction { _ in .discarded })
      .task {
        while !Task.isCancelled {
          try? await Task.sleep(for: .seconds(1))
          app.store.tick()
        }
      }
      .onChange(of: phase) { _, phase in
        if phase != .active { app.store.flush() }
      }
  }

  @ViewBuilder
  private var themed: some View {
    switch app.store.state.settings.density {
    case .system: content
    case .compact:
      // Rung 2, declared: the person's own density choice in Settings, which the web applies to
      // the whole page as the theme's default density.
      PMDensityScope(value: .compact) { content }
    case .standard: PMDensityScope(value: .standard) { content }
    case .comfortable: PMDensityScope(value: .comfortable) { content }
    }
  }

  @ViewBuilder
  private var content: some View {
    if app.store.signedIn {
      shell
        .sheet(item: Bindable(app.router).sheet) { sheet in
          SheetContent(sheet: sheet)
            .pmTheme(app.theme)
            .environment(app)
        }
    } else {
      SignInRoute()
    }
  }

  private var shell: some View {
    let router = app.router
    let words = app.words.shell
    return PMAppShell(
      sidebar: {
        ForEach(Tab.allCases, id: \.self) { tab in
          PMAppShell.NavItem(
            label: [words.overview, words.services, words.deploys, words.incidents, words.more][
              tab.rawValue],
            icon: tab.icon, current: router.tab == tab,
            onSelect: {
              // A second tap on the tab shown goes back to its first screen, as the system's do.
              if router.tab == tab {
                router.show(tab)
              } else {
                router.tab = tab
              }
            })
        }
      },
      compactNavigation: .bar,
      banner: { FrameBanner() },
      transitionKey: "\(router.tab)"
    ) {
      first(router.tab)
        .pushing(0, on: router.tab, app: app) { destination(for: $0, at: 1) }
    }
  }

  /// A tab's first screen.
  @ViewBuilder
  private func first(_ tab: Tab) -> some View {
    switch tab {
    case .overview: OverviewRoute()
    case .services: ServicesRoute()
    case .deploys: DeploysRoute()
    case .incidents: IncidentsRoute()
    case .more: MoreRoute()
    }
  }

  /// The screen a destination names, `depth` screens above its tab's first one, under the
  /// system's navigation bar.
  private func destination(for destination: Destination, at depth: Int) -> AnyView {
    let tab = app.router.tab
    let next = { (pushed: Destination) in self.destination(for: pushed, at: depth + 1) }
    let page: AnyView
    switch destination {
    case .service(let id): page = AnyView(ServiceScreen(id: id))
    case .deploy(let id): page = AnyView(DeployRoute(id: id))
    case .incident(let id): page = AnyView(IncidentRoute(id: id))
    case .logs(let stream): page = AnyView(LogsRoute(initial: stream))
    case .rules: page = AnyView(RulesRoute())
    case .rule(let id): page = AnyView(RuleRoute(id: id))
    case .access: page = AnyView(AccessRoute())
    case .token(let id): page = AnyView(TokenRoute(id: id))
    case .audit: page = AnyView(AuditRoute())
    case .event(let id): page = AnyView(EventRoute(id: id))
    case .settings: page = AnyView(SettingsRoute())
    }
    return AnyView(page.pushed(depth, on: tab, app: app, then: next))
  }
}

/// The frame's notice: the most severe open incident, or, while live data is paused, that.
struct FrameBanner: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let store = app.store
    let words = app.words
    let open = store.state.openIncidents
    if store.state.settings.notifyIncidents, let first = open.first {
      PMBanner(
        words.shell.incidentBanner(
          first.id, words.severity(first.severity), first.title,
          Format.span(store.now - first.startedAt))
          + (open.count > 1 ? words.shell.moreIncidents(open.count - 1) : ""),
        tone: first.severity == .sev1 ? .danger : .warning,
        action: {
          PMButton(
            label: words.shell.openIncident, appearance: .outlineNeutral, size: .sm,
            onClick: { app.router.show(.incidents, [.incident(first.id)]) })
        })
    } else if let paused = store.state.pausedAt {
      PMBanner(
        words.shell.pausedBanner(app.format.seconds(paused)), tone: .info,
        action: {
          PMButton(
            label: words.shell.resumeShort, appearance: .outlineNeutral, size: .sm,
            onClick: { store.setLive(true) })
        })
    }
  }
}

/// What a sheet holds.
struct SheetContent: View {
  @Environment(AppModel.self) private var app
  let sheet: Sheet

  var body: some View {
    Group {
      switch sheet {
      case .newDeploy: NewDeployRoute()
      case .newIncident: NewIncidentRoute()
      case .newRule: RuleFormRoute(id: nil)
      case .newToken: NewTokenRoute()
      case .secret(let id, let reason): SecretRoute(id: id, reason: reason)
      }
    }
    .noticed(by: app)
  }
}

extension View {
  /// The app's notice as a Toast over this view, when `shown`.
  func noticed(by app: AppModel, shown: Bool = true) -> some View {
    modifier(Noticed(app: app, shown: shown))
  }

  /// A page `depth` screens up `tab`'s stack: it pushes the screen the router holds above it,
  /// and shows the Toast while it is the page in front and no sheet is up, so the Toast sits
  /// above the tab bar and one Toast times the notice out.
  func pushing(
    _ depth: Int, on tab: Tab, app: AppModel, then next: @escaping (Destination) -> AnyView
  ) -> some View {
    modifier(Pushing(depth: depth, tab: tab, app: app, next: next))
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

// Each reads the model in a modifier's own body, so the page updates when the notice or the
// router changes. A page built in a navigation destination's closure is not observed there.

private struct Noticed: ViewModifier {
  let app: AppModel
  let shown: Bool

  func body(content: Content) -> some View {
    content.overlay {
      if shown, let notice = app.notice {
        PMToast(
          title: notice.title, tone: notice.tone, action: notice.action,
          durationMs: notice.seconds * 1000, id: String(notice.id),
          onDismiss: { app.dismissNotice(notice.id) })
      }
    }
  }
}

private struct Pushing: ViewModifier {
  let depth: Int
  let tab: Tab
  let app: AppModel
  let next: (Destination) -> AnyView

  func body(content: Content) -> some View {
    let router = app.router
    content
      .navigationDestination(item: router.pushed(depth, on: tab), destination: next)
      .modifier(
        Noticed(
          app: app,
          shown: router.tab == tab && router.depth(of: tab) == depth && router.sheet == nil))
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
