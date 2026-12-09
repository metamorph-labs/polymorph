// The app's root. Signed out, it is the welcome with the account screens
// pushed over it. Signed in, it is setup until the person finishes it or leaves
// it for later, then AppShell, whose four NavItems are the system's tab bar on
// a phone. It installs the pairing, the mode and the density the person chose,
// the pictures in the asset catalog, the sheets and the app's one Toast.
//
// The router holds the tab and the screens pushed on each tab's stack. Each
// page pushes the next with `navigationDestination(item:)`, bound to the
// router, so the system draws Back and takes the edge swipe.

import PolymorphTokens
import PolymorphUI
import SwiftUI

public struct FennelRoot: View {
  @State private var app: AppModel

  public init(app: AppModel) {
    _app = State(initialValue: app)
  }

  public var body: some View {
    themed
      .pmTheme(app.theme)
      .preferredColorScheme(app.colorScheme)
      .environment(\.pmImageLoader, .assets())
      .environment(app)
      // The addresses in the data are made up, and the app uses no network.
      .environment(\.openURL, OpenURLAction { _ in .discarded })
  }

  @ViewBuilder
  private var themed: some View {
    switch app.store.state.appearance.density {
    case .system: content
    case .compact:
      // Rung 2, declared: the person's own density choice in Account, which the web applies to
      // the whole page as the theme's default density.
      PMDensityScope(value: .compact) { content }
    case .standard: PMDensityScope(value: .standard) { content }
    case .comfortable: PMDensityScope(value: .comfortable) { content }
    }
  }

  @ViewBuilder
  private var content: some View {
    Group {
      if !app.store.signedIn {
        EntryStack()
      } else if app.inSetup {
        NavigationStack { SetupScreen().noticed(by: app) }
      } else {
        shell
      }
    }
    .sheet(item: Bindable(app.router).sheet) { sheet in
      SheetContent(sheet: sheet)
        .pmTheme(app.theme)
        .environment(\.pmImageLoader, .assets())
        .environment(app)
    }
  }

  private var shell: some View {
    let router = app.router
    let words = app.words.shell
    let overdue = app.store.account.map {
      Ledger.summarise($0.invoices, today: app.store.today).overdueCount
    } ?? 0
    return PMAppShell(
      sidebar: {
        ForEach(Tab.allCases, id: \.self) { tab in
          PMAppShell.NavItem(
            props: .init(
              label: [words.home, words.invoices, words.clients, words.account][tab.rawValue],
              icon: tab.icon, current: router.tab == tab,
              onSelect: {
                // A second tap on the tab shown goes back to its first screen, as the system's do.
                if router.tab == tab {
                  router.show(tab)
                } else {
                  router.tab = tab
                }
              },
              end: tab == .invoices && overdue > 0
                ? AnyView(PMBadge(tone: .danger, count: Double(overdue))) : nil))
        }
      },
      compactNavigation: .bar,
      transitionKey: "\(router.tab)"
    ) {
      first(router.tab)
        .pushing(0, on: router.tab, app: app) { destination(for: $0, at: 1) }
    }
  }

  @ViewBuilder
  private func first(_ tab: Tab) -> some View {
    switch tab {
    case .home: HomeScreen()
    case .invoices: InvoicesRoute()
    case .clients: ClientsRoute()
    case .account: AccountRoute()
    }
  }

  private func destination(for destination: Destination, at depth: Int) -> AnyView {
    let tab = app.router.tab
    let next = { (pushed: Destination) in self.destination(for: pushed, at: depth + 1) }
    let page: AnyView
    switch destination {
    case .invoice(let id): page = AnyView(InvoiceScreen(id: id))
    case .plan: page = AnyView(PlanScreen())
    case .password: page = AnyView(PasswordRoute())
    }
    return AnyView(page.pushed(depth, on: tab, app: app, then: next))
  }
}

/// The welcome, with the account screens pushed over it.
struct EntryStack: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    NavigationStack(path: Bindable(app.router).entry) {
      WelcomeScreen()
        .noticed(by: app, shown: app.router.entry.isEmpty)
        .navigationDestination(for: Entry.self) { entry in
          Group {
            switch entry {
            case .signUp: SignUpScreen()
            case .verify: VerifyScreen()
            case .signIn: SignInRoute()
            case .reset: ResetScreen()
            }
          }
          .modifier(PushedChrome())
          .noticed(by: app, shown: app.router.entry.last == entry)
        }
    }
  }
}

/// What a sheet holds.
struct SheetContent: View {
  @Environment(AppModel.self) private var app
  let sheet: Sheet

  var body: some View {
    NavigationStack {
      Group {
        switch sheet {
        case .newInvoice(let client): InvoiceEditor(id: nil, client: client)
        case .editInvoice(let id): InvoiceEditor(id: id, client: nil)
        case .newClient: ClientRoute(id: nil)
        case .client(let id): ClientRoute(id: id)
        case .checkout(let plan, let period, let setup):
          CheckoutScreen(plan: plan, period: period, fromSetup: setup)
        case .export: ExportScreen()
        }
      }
      .modifier(SheetChrome())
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
  /// and shows the Toast while it is the page in front and no sheet is up.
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

/// A sheet's page: on the app's background, with no navigation bar, because a sheet's archetype
/// draws its own title and its own way out.
struct SheetChrome: ViewModifier {
  @Environment(\.pmTheme) private var theme

  func body(content: Content) -> some View {
    content
      .background(theme.colors.bgApp.color)
      #if os(iOS)
        .toolbar(.hidden, for: .navigationBar)
      #endif
  }
}

struct PushedChrome: ViewModifier {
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
