// The app's root: the sign-in screens until someone signs in, then AppShell,
// whose four NavItems are the system's tab bar on a phone. It owns the
// stores, installs the pairing and the mode the person chose in Settings and
// the loader for the bundled pictures, and shows the app's one Toast on the
// page in front.
//
// The router holds the tab and the screens pushed on each tab's stack. Each
// page pushes the next with `navigationDestination(item:)`, bound to the
// router, so the system draws Back and takes the edge swipe.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct OutboundRoot: View {
  @State private var app: AppModel
  @State private var signIn: SignInStore
  @State private var explore: ExploreStore
  @State private var trips: TripsStore
  @State private var assistant: AssistantStore
  @State private var settings: SettingsStore
  private let scenes: SceneLibrary

  init(app: AppModel, scenes: SceneLibrary) {
    _app = State(initialValue: app)
    _signIn = State(initialValue: SignInStore(app: app, picture: scenes.lead(of: app.data.stays)))
    _explore = State(initialValue: ExploreStore(stays: app.data.stays))
    _trips = State(initialValue: TripsStore(app: app, scenes: scenes))
    _assistant = State(initialValue: AssistantStore(app: app))
    _settings = State(initialValue: SettingsStore(app: app))
    self.scenes = scenes
  }

  var body: some View {
    Group {
      if app.signedIn {
        shell
      } else {
        SignInRoute(store: signIn).noticed(by: app)
      }
    }
    // A notice is felt as well as shown, as the system's own confirmations are.
    .sensoryFeedback(.success, trigger: app.notice?.id)
    .pmTheme(app.theme)
    .environment(\.pmImageLoader, .assets())
    .preferredColorScheme(app.colorScheme)
    .environment(app)
    // The sources the assistant cites are addresses that do not exist, and the app uses no network.
    .environment(\.openURL, OpenURLAction { _ in .discarded })
    .onChange(of: app.signedIn) { _, signedIn in
      if !signedIn { signIn = SignInStore(app: app, picture: scenes.lead(of: app.data.stays)) }
    }
  }

  private var shell: some View {
    let router = app.router
    return PMAppShell(
      sidebar: {
        ForEach(Tab.allCases, id: \.self) { tab in
          PMAppShell.NavItem(
            label: app.words.tabs[tab.rawValue], icon: tab.icon, current: router.tab == tab,
            onSelect: { router.tab = tab })
        }
      },
      compactNavigation: .bar,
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
    case .explore: ExploreScreen(store: explore, scenes: scenes)
    case .trips: TripsRoute(store: trips)
    case .assistant: AssistantScreen(store: assistant)
    case .settings: SettingsView(model: settings.model, actions: settings.actions)
    }
  }

  /// The screen a destination names, `depth` screens above its tab's first
  /// one, under the system's navigation bar. A record that no longer exists
  /// shows nothing.
  private func destination(for destination: Destination, at depth: Int) -> AnyView {
    let tab = app.router.tab
    let next = { (pushed: Destination) in self.destination(for: pushed, at: depth + 1) }
    switch destination {
    case .stay(let id):
      guard let stay = app.stay(id) else { return AnyView(EmptyView()) }
      return AnyView(
        StayScreen(stay: stay, scenes: scenes).pushed(depth, on: tab, app: app, then: next))
    case .book(let id):
      guard let stay = app.stay(id) else { return AnyView(EmptyView()) }
      return AnyView(
        BookRoute(
          store: BookingStore(stay: stay, app: app, dates: explore.dates, guests: explore.guests)
        )
        .pushed(depth, on: tab, app: app, then: next))
    case .itinerary(let id):
      guard let trip = app.trip(id) else { return AnyView(EmptyView()) }
      return AnyView(ItineraryScreen(trip: trip).pushed(depth, on: tab, app: app, then: next))
    case .budget(let id):
      guard let trip = app.trip(id) else { return AnyView(EmptyView()) }
      return AnyView(BudgetRoute(trip: trip).pushed(depth, on: tab, app: app, then: next))
    }
  }
}

extension View {
  /// The app's notice as a Toast over this view, when `shown`.
  func noticed(by app: AppModel, shown: Bool = true) -> some View {
    overlay {
      if shown, let notice = app.notice {
        PMToast(
          title: notice.title, tone: .success, id: String(notice.id),
          onDismiss: { app.dismissNotice() })
      }
    }
  }

  /// A page `depth` screens up `tab`'s stack: it pushes the screen the router
  /// holds above it, and shows the Toast while it is the page in front, so
  /// the Toast sits above the tab bar and one Toast times the notice out.
  func pushing(
    _ depth: Int, on tab: Tab, app: AppModel, then next: @escaping (Destination) -> AnyView
  ) -> some View {
    navigationDestination(item: app.router.pushed(depth, on: tab), destination: next)
      .noticed(by: app, shown: app.router.tab == tab && app.router.depth(of: tab) == depth)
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

// MARK: - Routes: an emitted screen, rendered from its store

struct SignInRoute: View {
  let store: SignInStore

  var body: some View {
    SignInView(model: store.model, actions: store.actions)
      // Each step is a page of its own, which starts at its top.
      .id(store.step)
      // The demo asks Apple for no name or address.
      .pmAppleSignIn(
        onRequest: { _ in },
        onCompletion: { store.appleAnswered(signedIn: (try? $0.get()) != nil) })
  }
}

struct BookRoute: View {
  @State var store: BookingStore

  var body: some View {
    BookView(model: store.model, actions: store.actions)
      .id(store.step)
  }
}
