// The app's root: the sign-in screens until someone signs in, then the four
// tabs, each a navigation stack over its first screen. It owns the stores,
// installs the pairing and the mode the person chose in Settings, and shows
// the app's one Toast over the screen in front, above the tab bar.
//
// The tab bar and the navigation stacks are SwiftUI's own. AppShell, the
// vocabulary's frame, draws a navigation stack with a menu on an iPhone and
// has no form with a tab bar, which this product asks for.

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
    _signIn = State(initialValue: SignInStore(app: app))
    _explore = State(initialValue: ExploreStore(stays: app.data.stays))
    _trips = State(initialValue: TripsStore(app: app))
    _assistant = State(initialValue: AssistantStore(app: app))
    _settings = State(initialValue: SettingsStore(app: app))
    self.scenes = scenes
  }

  var body: some View {
    let theme = app.theme
    Group {
      if app.signedIn {
        tabs
      } else {
        SignInRoute(store: signIn).noticed(by: app)
      }
    }
    .tint(theme.colors.accentText.color)
    .pmTheme(theme)
    .preferredColorScheme(app.colorScheme)
    .environment(app)
    // The sources the assistant cites are addresses that do not exist, and the app uses no network.
    .environment(\.openURL, OpenURLAction { _ in .discarded })
    .onChange(of: app.signedIn) { _, signedIn in
      if !signedIn { signIn = SignInStore(app: app) }
    }
  }

  private var tabs: some View {
    @Bindable var router = app.router
    let words = app.words.tabs
    return TabView(selection: $router.tab) {
      NavigationStack(path: $router.explore) {
        ExploreScreen(store: explore, scenes: scenes)
          .page()
          .navigationDestination(for: Destination.self) { destination(for: $0) }
      }
      .noticed(by: app, shown: router.tab == .explore)
      .tabItem { Label(words[0], systemImage: PMIconRole.search.systemName) }
      .tag(Tab.explore)

      NavigationStack(path: $router.trips) {
        TripsRoute(store: trips)
          .page()
          .navigationDestination(for: Destination.self) { destination(for: $0) }
      }
      .noticed(by: app, shown: router.tab == .trips)
      .tabItem { Label(words[1], systemImage: PMIconRole.calendar.systemName) }
      .tag(Tab.trips)

      NavigationStack {
        AssistantScreen(store: assistant).page()
      }
      .noticed(by: app, shown: router.tab == .assistant)
      .tabItem { Label(words[2], systemImage: PMIconRole.comment.systemName) }
      .tag(Tab.assistant)

      NavigationStack {
        SettingsView(model: settings.model, actions: settings.actions).page()
      }
      .noticed(by: app, shown: router.tab == .settings)
      .tabItem { Label(words[3], systemImage: PMIconRole.settings.systemName) }
      .tag(Tab.settings)
    }
  }

  /// The screen a destination names. A record that no longer exists shows nothing.
  @ViewBuilder
  private func destination(for destination: Destination) -> some View {
    switch destination {
    case .stay(let id):
      if let stay = app.stay(id) {
        // DetailPage draws its own way back, so the bar's is hidden.
        StayScreen(stay: stay, scenes: scenes).page()
      }
    case .book(let id):
      if let stay = app.stay(id) {
        BookRoute(
          store: BookingStore(stay: stay, app: app, dates: explore.dates, guests: explore.guests)
        )
        .page(bar: true)
      }
    case .itinerary(let id):
      if let trip = app.trip(id) {
        ItineraryScreen(trip: trip).page(bar: true)
      }
    case .budget(let id):
      if let trip = app.trip(id) {
        BudgetScreen(trip: trip).page(bar: true)
      }
    }
  }
}

extension View {
  /// The app's notice as a Toast over this view. It is put on each tab's
  /// stack, not on the root, so the Toast sits above the tab bar.
  /// Only the tab in front shows it, so one Toast times the notice out.
  func noticed(by app: AppModel, shown: Bool = true) -> some View {
    overlay {
      if shown, let notice = app.notice {
        PMToast(
          props: .init(
            id: String(notice.id), onDismiss: { app.dismissNotice() }, title: notice.title,
            tone: .success))
      }
    }
  }

  /// A page archetype as a screen of a navigation stack: on the app's
  /// background, under no navigation bar unless the page has no way back of
  /// its own. Every archetype draws its own title, so the bar never has one.
  func page(bar: Bool = false) -> some View {
    modifier(PageChrome(bar: bar))
  }
}

private struct PageChrome: ViewModifier {
  @Environment(\.pmTheme) private var theme
  let bar: Bool

  func body(content: Content) -> some View {
    content
      .background(theme.colors.bgApp.color)
      #if os(iOS)
        .toolbar(bar ? .visible : .hidden, for: .navigationBar)
        .navigationBarTitleDisplayMode(.inline)
      #endif
  }
}

// MARK: - Routes: an emitted screen, rendered from its store

struct SignInRoute: View {
  let store: SignInStore

  var body: some View {
    switch store.step {
    case .phone: SignInPhoneView(model: store.phoneModel, actions: store.phoneActions)
    case .code: SignInCodeView(model: store.codeModel, actions: store.codeActions)
    }
  }
}

struct TripsRoute: View {
  let store: TripsStore

  var body: some View {
    TripsView(model: store.model, actions: store.actions)
      .refreshable { await store.refresh() }
      .task { if !store.loaded { await store.load() } }
  }
}

struct BookRoute: View {
  @State var store: BookingStore

  var body: some View {
    switch store.step {
    case .dates: BookDatesView(model: store.datesModel, actions: store.datesActions)
    case .room: BookRoomView(model: store.roomModel, actions: store.roomActions)
    case .details: BookDetailsView(model: store.detailsModel, actions: store.detailsActions)
    }
  }
}
