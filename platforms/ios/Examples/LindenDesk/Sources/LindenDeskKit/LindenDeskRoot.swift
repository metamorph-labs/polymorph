// The app's root: sign-in until someone signs in, the lock while the desk is
// locked, then AppShell, whose NavItems are the system's tab bar on a phone.
// It owns the state, installs the pairing, the mode and the density the person
// chose, the loader for the bundled picture, and the sheet the router presents,
// and shows the app's one Toast on the page in front.
//
// Each page pushes the next with `navigationDestination(item:)`, bound to the
// router, so the system draws Back and takes the edge swipe.

import PolymorphTokens
import PolymorphUI
import SwiftUI

public struct LindenDeskRoot: View {
  @State private var desk: Desk
  @Environment(\.scenePhase) private var phase

  public init() {
    let options = LaunchOptions()
    if options.fresh { DeskFile().remove() }
    let desk = Desk()
    options.apply(to: desk)
    _desk = State(initialValue: desk)
  }

  init(desk: Desk) {
    _desk = State(initialValue: desk)
  }

  public var body: some View {
    Group {
      if desk.me == nil {
        SignInRoute()
      } else if desk.locked {
        LockScreen()
      } else {
        DeskShell()
      }
    }
    .densityChosen(desk.prefs.density)
    .sensoryFeedback(.success, trigger: desk.notice?.id)
    .pmTheme(desk.theme)
    .environment(\.pmImageLoader, .assets())
    .preferredColorScheme(desk.colorScheme)
    .environment(desk)
    // The minute moves on, so a visit turns late and today turns into tomorrow while the app runs.
    .task {
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(20))
        desk.tick()
      }
    }
    .onChange(of: phase) { _, next in
      if next != .active { desk.flush() } else { desk.tick() }
    }
  }
}

extension View {
  /// The density the person chose in Settings, around everything; the theme's own when `nil`.
  @ViewBuilder
  func densityChosen(_ density: Density?) -> some View {
    if let density, let value = PMDensityScopeValue(rawValue: density.rawValue) {
      PMDensityScope(value: value) { self }
    } else {
      self
    }
  }
}

/// The frame: a tab for each destination the role has, the rota's banner while
/// a month holds unpublished changes, and the sheet the router presents.
struct DeskShell: View {
  @Environment(Desk.self) private var desk

  /// The tabs a role sees, in order. A role without the desk's work has no waiting list.
  static func tabs(for rights: Rights) -> [Tab] {
    rights.desk ? [.today, .calendar, .patients, .waitlist, .more] : [.today, .calendar, .patients, .more]
  }

  static func label(_ tab: Tab) -> String {
    switch tab {
    case .today: Words.nav.today
    case .calendar: Words.nav.calendar
    case .patients: Words.nav.patients
    case .waitlist: Words.nav.waitlist
    case .more: Words.nav.more
    }
  }

  var body: some View {
    @Bindable var router = desk.router
    let tabs = Self.tabs(for: desk.can)
    PMAppShell(
      sidebar: {
        ForEach(tabs, id: \.self) { tab in
          PMAppShell.NavItem(
            label: Self.label(tab), icon: tab.icon, current: router.tab == tab,
            onSelect: {
              // A press on the tab shown goes back to its first screen, as the system's tab bar does.
              if router.tab == tab { router.show(tab) } else { router.tab = tab }
            })
        }
      },
      compactNavigation: .bar,
      banner: { RotaBanner() },
      transitionKey: router.tab.rawValue
    ) {
      Pages.first(router.tab)
        .pushing(0, on: router.tab, desk: desk)
    }
    .sheet(item: $router.sheet) { sheet in
      Pages.sheet(sheet)
        .environment(desk)
        .pmTheme(desk.theme)
        .preferredColorScheme(desk.colorScheme)
        .densityChosen(desk.prefs.density)
        .noticed(by: desk)
    }
  }
}

/// The frame's notice while a month of the rota holds unpublished changes, for the manager, who publishes it.
/// It shows on the first screen of Today and of More only, above work that is about the day or the
/// rota. At the accessibility text sizes it is left out: there it fills half the phone, and the
/// rota's own page says which months are unpublished.
struct RotaBanner: View {
  @Environment(Desk.self) private var desk
  @Environment(\.dynamicTypeSize) private var textSize

  private var shown: Bool {
    let tab = desk.router.tab
    return (tab == .today || tab == .more) && desk.router.depth(of: tab) == 0
      && !textSize.isAccessibilitySize
  }

  var body: some View {
    if desk.can.manage, shown, let month = RotaRules.monthsWithChanges(desk.shifts).first {
      let changes = RotaRules.status(desk.shifts, month: month).changes
      PMBanner(
        Words.shell.draftBanner(desk.format.month(month), changes), tone: .info,
        action: {
          PMButton(
            label: Words.shell.draftBannerAction, appearance: .ghostAccent, size: .sm,
            onClick: {
              desk.rotaMonth = month
              desk.router.show(.more, [.rota])
            })
        })
    }
  }
}

extension View {
  /// The app's notice as a Toast over this view, when `shown`, with Undo when the change can be undone.
  func noticed(by desk: Desk, shown: Bool = true) -> some View {
    overlay {
      if shown, let notice = desk.notice {
        PMToast(
          title: notice.title, tone: notice.tone,
          action: notice.undoable
            ? PMToastAction(label: Words.undo.action, onClick: { desk.undo() }) : nil,
          durationMs: notice.undoable ? 8000 : nil,
          id: String(notice.id), onDismiss: { desk.dismissNotice() })
      }
    }
  }

  /// A page `depth` screens up `tab`'s stack: it pushes the screen the router
  /// holds above it, and shows the Toast while it is the page in front, so the
  /// Toast sits above the tab bar.
  func pushing(_ depth: Int, on tab: Tab, desk: Desk) -> AnyView {
    AnyView(
      navigationDestination(item: desk.router.pushed(depth, on: tab)) { destination in
        Pages.destination(destination)
          .modifier(PushedChrome())
          .pushing(depth + 1, on: tab, desk: desk)
      }
      .noticed(
      by: desk,
      shown: desk.router.sheet == nil && desk.router.tab == tab
          && desk.router.depth(of: tab) == depth))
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
  static func first(_ tab: Tab) -> some View {
    switch tab {
    case .today: TodayRoute()
    case .calendar: CalendarScreen()
    case .patients: PatientsRoute()
    case .waitlist: WaitlistRoute()
    case .more: MoreRoute()
    }
  }

  /// The screen a destination names.
  @ViewBuilder
  static func destination(_ destination: Destination) -> some View {
    switch destination {
    case .visit(let id): VisitScreen(id: id)
    case .patient(let id): PatientScreen(id: id)
    case .entry(let id): EntryScreen(id: id)
    case .rota: RotaScreen()
    case .clinics: ClinicsScreen()
    case .insights: InsightsRoute()
    case .settings: SettingsRoute()
    case .notYours(let page): NotYoursScreen(page: page)
    }
  }

  /// The task a sheet presents.
  @ViewBuilder
  static func sheet(_ sheet: Sheet) -> some View {
    switch sheet {
    case .book: BookRoute()
    case .intake(let id): IntakeRoute(patientId: id)
    case .addWait: AddWaitSheet()
    case .cancel(let id): CancelSheet(visitId: id)
    case .move(let id): MoveSheet(visitId: id)
    case .shift(let id, let day, let staffId, let clinicId):
      ShiftSheet(shiftId: id, day: day, staffId: staffId, clinicId: clinicId)
    case .service(let id): ServiceSheet(serviceId: id)
    case .pin: PinSheet()
    }
  }
}
