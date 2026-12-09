// The app's root: a spinner while the stream is built, sign-in until someone
// signs in, then AppShell, whose NavItems are the system's tab bar on a phone.
// It owns the store, installs the pairing, the mode and the density the person
// chose, the loader for the bundled picture, and the sheet the router presents,
// and shows the app's one Toast on the page in front.
//
// Each page pushes the next with `navigationDestination(item:)`, bound to the
// router, so the system draws Back and takes the edge swipe. The bar on a
// tab's first screen holds Search and the account menu, which opens Settings
// and signs out.

import PolymorphTokens
import PolymorphUI
import SwiftUI

public struct TidemarkRoot: View {
  @State private var app = Tidemark()
  @State private var options = LaunchOptions()
  @Environment(\.scenePhase) private var phase

  public init() {}

  public var body: some View {
    Group {
      if let session = app.session {
        if session.state.accountId == nil {
          SignInRoute()
        } else {
          Frame()
        }
      } else {
        Starting()
      }
    }
    .densityChosen(app.state?.settings.density ?? .system)
    .pmTheme(app.theme)
    .preferredColorScheme(app.colorScheme)
    .environment(app)
    .task {
      guard app.session == nil else { return }
      await app.start(options.start)
      options.apply(to: app)
    }
    .onChange(of: phase) { _, next in
      if next != .active { app.flush() }
    }
  }
}

/// The ground while the stream is built at launch, with a spinner that says what it waits for.
private struct Starting: View {
  var body: some View {
    PMStack(gap: .s4, p: .s10, align: .center) {
      PMSpinner(size: .lg, label: AppWords.loading)
      PMText(AppWords.loading, tone: .secondary)
    }
  }
}

extension View {
  /// The density the person chose in Settings, around everything; the theme's own for `system`.
  @ViewBuilder
  func densityChosen(_ density: Density) -> some View {
    if density != .system, let value = PMDensityScopeValue(rawValue: density.rawValue) {
      PMDensityScope(value: value) { self }
    } else {
      self
    }
  }
}

/// The frame: a tab for each destination, the bar's Search and account menu, and the sheet the
/// router presents.
struct Frame: View {
  @Environment(Tidemark.self) private var app
  @State private var signingOut = false

  var body: some View {
    @Bindable var router = app.router
    PMAppShell(
      sidebar: {
        ForEach(Area.allCases, id: \.self) { area in
          PMAppShell.NavItem(
            label: area.label, icon: area.icon, current: router.area == area,
            onSelect: {
              // A press on the tab shown goes back to its first screen, as the system's tab bar does.
              if router.area == area { router.show(area) } else { router.area = area }
            })
        }
      },
      compactNavigation: .bar,
      topbar: PMAppShellTopbar(trailing: PMContent(TopbarActions(signingOut: $signingOut))),
      transitionKey: router.area.rawValue
    ) {
      Pages.first(router.area)
        .pushing(0, on: router.area, app: app)
        .background {
          // Held by the tab's first screen, not by the bar: a dialog held by a bar item is not
          // presented after the menu's sheet closes.
          PMConfirmDialog(
            title: AppWords.signOutTitle, confirmLabel: Words.Shell.signOut,
            onConfirm: {
              signingOut = false
              app.signOut()
            },
            description: AppWords.signOutBody, tone: .danger, cancelLabel: Words.Settings.cancel,
            open: signingOut, onOpenChange: { signingOut = $0 })
        }
    }
    .sheet(item: $router.sheet) { sheet in
      Pages.sheet(sheet)
        .environment(app)
        .pmTheme(app.theme)
        .preferredColorScheme(app.colorScheme)
        .densityChosen(app.state?.settings.density ?? .system)
        .noticed(by: app)
    }
  }
}

/// Search, and the account menu with Settings and Sign out, on the bar of a tab's first screen.
struct TopbarActions: View {
  @Environment(Tidemark.self) private var app
  @Binding var signingOut: Bool

  var body: some View {
    let me = app.session?.me ?? Catalog.people[0]
    PMInline(gap: .s2, wrap: false) {
      PMButton(
        label: AppWords.search, appearance: .ghostNeutral, icon: .search, iconOnly: true,
        onClick: { app.router.open(.search) })
      PMMenu(
        trigger: { PMAvatarButton(name: me.name, label: AppWords.accountMenu, size: .sm) },
        items: [
          .label(PMMenuLabelEntry(label: me.name)),
          .item(
            PMMenuItemEntry(
              label: Words.Shell.Nav.settings, icon: .settings, onSelect: { app.router.open(.settings) })),
          .separator,
          .item(PMMenuItemEntry(label: Words.Shell.signOut, icon: .signout, onSelect: {
                // The question opens once the menu's sheet has gone: asked while the sheet held by
                // the bar is still closing, the system presents nothing.
                Task {
                  try? await Task.sleep(for: .milliseconds(500))
                  signingOut = true
                }
              })),
        ])
    }
  }
}

extension View {
  /// The app's notice as a Toast over this view, when `shown`, with Undo when the change can be undone.
  func noticed(by app: Tidemark, shown: Bool = true) -> some View {
    overlay {
      if shown, let notice = app.notice {
        PMToast(
          title: notice.title, tone: notice.success ? .success : .info,
          action: notice.undo != nil
            ? PMToastAction(label: Words.Common.undo, onClick: { app.undo() }) : nil,
          durationMs: notice.undo != nil ? 8000 : nil,
          id: String(notice.id), onDismiss: { app.clearNotice() })
      }
    }
  }

  /// A page `depth` screens up `area`'s stack: it pushes the screen the router
  /// holds above it, and shows the Toast while it is the page in front, so the
  /// Toast sits above the tab bar.
  func pushing(_ depth: Int, on area: Area, app: Tidemark) -> AnyView {
    AnyView(
      navigationDestination(item: app.router.pushed(depth, on: area)) { destination in
        Pages.destination(destination)
          .modifier(PushedChrome())
          .pushing(depth + 1, on: area, app: app)
      }
      .noticed(
        by: app,
        shown: app.router.sheet == nil && app.router.area == area
          && app.router.depth(of: area) == depth))
  }
}

/// A pushed page: on the app's background, under the system's navigation bar,
/// which draws Back and no title, because every archetype draws its own.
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

/// Which view each place in the app is.
@MainActor
enum Pages {
  /// A tab's first screen.
  @ViewBuilder
  static func first(_ area: Area) -> some View {
    switch area {
    case .overview: OverviewRoute()
    case .reports: ReportsRoute()
    case .accounts: AccountsRoute(drill: nil)
    case .segments: SegmentsRoute()
    case .annotations: AnnotationsRoute()
    }
  }

  /// The screen a destination names.
  @ViewBuilder
  static func destination(_ destination: Destination) -> some View {
    switch destination {
    case .report(let id): ReportRoute(reportId: id, kind: nil)
    case .newReport(let kind): ReportRoute(reportId: nil, kind: kind)
    case .accounts(let drill): AccountsRoute(drill: drill)
    case .account(let id): AccountRoute(accountId: id)
    case .settings: SettingsRoute()
    case .search: SearchRoute()
    }
  }

  /// The task a sheet presents.
  @ViewBuilder
  static func sheet(_ sheet: Sheet) -> some View {
    switch sheet {
    case .segment(let id): SegmentFormRoute(segmentId: id)
    case .annotation(let id, let day): AnnotationSheet(annotationId: id, day: day)
    case .details(let id): DetailsSheet(reportId: id)
    case .newReport: NewReportSheet()
    }
  }
}
