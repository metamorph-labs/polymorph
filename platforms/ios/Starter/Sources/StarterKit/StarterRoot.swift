// The app's root: AppShell, whose NavItems are the system's tab bar on a phone
// and a sidebar on an iPad, around the page of the destination shown. The
// pairing is installed here, once. A row of Home pushes its item's page onto
// the shell's navigation stack, where the system draws Back.

import PolymorphTokens
import PolymorphUI
import SwiftUI

public struct StarterRoot: View {
  @State private var store: Store

  public init() {
    let store = Store()
    store.launch()
    _store = State(initialValue: store)
  }

  public var body: some View {
    PMAppShell(
      sidebar: {
        PMAppShell.NavItem(
          label: "Home", icon: .home, current: store.destination == .home,
          onSelect: { store.destination = .home })
        PMAppShell.NavItem(
          label: "Settings", icon: .settings, current: store.destination == .settings,
          onSelect: { store.destination = .settings })
      },
      compactNavigation: .bar,
      transitionKey: store.destination.rawValue
    ) {
      switch store.destination {
      case .home:
        HomeView(
          model: HomeModel(loadStatus: store.status(empty: store.items.isEmpty), items: store.items),
          actions: HomeActions(onOpen: { store.item = $0 }, onRetry: store.retry)
        )
        .navigationDestination(item: $store.item) { id in
          if let item = store.items.first(where: { $0.id == id }) {
            ItemPage(store: store, item: item)
          }
        }
      case .settings:
        SettingsPage(store: store)
      }
    }
    .pmTheme(store.theme)
    .preferredColorScheme(store.colorScheme)
  }
}
