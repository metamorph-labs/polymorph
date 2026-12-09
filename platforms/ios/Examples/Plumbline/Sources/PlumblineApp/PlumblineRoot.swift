// The app's root: the sign-in screen until someone signs in, then AppShell,
// whose five NavItems are the system's tab bar on a phone. It installs the
// pairing, the mode and the density the person chose, the loader for the
// bundled picture, the topbar's Search, New deal and account menu, the deal
// overlays any screen opens, and the app's one Toast on the page in front.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct PlumblineRoot: View {
  @State private var app: AppModel
  @State private var signingOut = false
  @Environment(\.scenePhase) private var phase

  init(app: AppModel) {
    _app = State(initialValue: app)
  }

  var body: some View {
    Group {
      if app.state.accountId != nil {
        shell
      } else {
        SignInRoute()
      }
    }
    // A change is felt as well as shown, as the system's own confirmations are.
    .sensoryFeedback(.success, trigger: app.flash?.id)
    .pmTheme(app.theme)
    // Corvane sells in US dollars, so numbers and dates are written as in the United States, as
    // the web's formats are, whatever the phone's region.
    .environment(\.locale, Locale(identifier: "en_US"))
    .environment(\.pmImageLoader, .assets())
    .preferredColorScheme(app.colorScheme)
    .environment(app)
    .onChange(of: phase) { _, next in
      if next != .active { app.saveNow() }
    }
  }

  private var shell: some View {
    let router = app.router
    // The overlays sit beside the frame, so a sheet they present stays on screen whichever tab or
    // page is in front.
    return ZStack {
      frame(router)
      DealOverlays()
      PMConfirmDialog(
        title: Words.SettingsPage.signOutTitle, confirmLabel: Words.Shell.signOut,
        onConfirm: {
          signingOut = false
          app.signOut()
        }, description: Words.SettingsPage.signOutBody, cancelLabel: Words.Common.cancel,
        open: signingOut, onOpenChange: { signingOut = $0 })
    }
  }

  private func frame(_ router: Router) -> some View {
    PMAppShell(
      sidebar: {
        ForEach(Tab.allCases, id: \.self) { tab in
          PMAppShell.NavItem(
            label: tab.label, icon: tab.icon, current: router.tab == tab,
            onSelect: { router.select(tab) })
        }
      },
      compactNavigation: .bar,
      topbar: PMAppShellTopbar(trailing: AnyView(topbar)),
      transitionKey: router.tab.rawValue
    ) {
      dense {
        first(router.tab)
          .pushing(0, on: router.tab, app: app) { destination(for: $0, at: 1) }
      }
    }
  }

  /// Search, New deal and the account menu, at the end of every tab's bar.
  private var topbar: some View {
    PMInline(gap: .s1, align: .center) {
      PMButton(
        label: Words.Shell.search, appearance: .ghostNeutral, icon: .search, iconOnly: true,
        onClick: { app.router.open(.search) })
      PMButton(
        label: Words.Shell.newDeal, appearance: .ghostNeutral, icon: .add, iconOnly: true,
        onClick: { app.overlay = .form(dealId: nil) })
      PMMenu(
        trigger: {
          PMAvatarButton(name: app.me?.name ?? "", label: Words.Shell.account, size: .sm)
        },
        items: [
          .item(
            PMMenuItemEntry(
              label: Words.Shell.settings, icon: .settings,
              onSelect: { app.router.open(.settings) })),
          .separator,
          .item(
            PMMenuItemEntry(
              label: Words.Shell.signOut, icon: .signout, onSelect: { signingOut = true })),
        ])
    }
  }

  /// The page at the density the person chose, or the theme's own.
  @ViewBuilder
  private func dense<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
    switch app.state.settings.density {
    case .compact: PMDensityScope(value: .compact) { content() }
    case .standard: PMDensityScope(value: .standard) { content() }
    case .comfortable: PMDensityScope(value: .comfortable) { content() }
    case .system: content()
    }
  }

  /// A tab's first screen.
  @ViewBuilder
  private func first(_ tab: Tab) -> some View {
    switch tab {
    case .overview: OverviewRoute()
    case .pipeline: PipelineScreen()
    case .forecast: ForecastRoute()
    case .accounts: AccountsRoute()
    case .team: TeamRoute()
    }
  }

  /// The screen a destination names, `depth` screens above its tab's first one.
  private func destination(for destination: Destination, at depth: Int) -> AnyView {
    let tab = app.router.tab
    let next = { (pushed: Destination) in self.destination(for: pushed, at: depth + 1) }
    let page: AnyView =
      switch destination {
      case .deal(let id): AnyView(DealScreen(id: id))
      case .account(let id): AnyView(AccountScreen(id: id))
      case .settings: AnyView(SettingsRoute())
      case .search: AnyView(SearchRoute())
      }
    return AnyView(dense { page }.pushed(depth, on: tab, app: app, then: next))
  }
}

extension View {
  /// The app's Toast over this view, when `shown`. A change that can be
  /// undone offers Undo for eight seconds.
  func flashed(by app: AppModel, shown: Bool = true) -> some View {
    overlay {
      if shown, let flash = app.flash {
        PMToast(
          title: flash.title, tone: flash.undo == nil ? .info : .success,
          action: flash.undo != nil
            ? PMToastAction(label: Words.Common.undo, onClick: { app.undo() }) : nil,
          durationMs: flash.undo != nil ? 8000 : nil,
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
