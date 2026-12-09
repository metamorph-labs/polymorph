// The account and the app: the More tab, Settings, the PIN sheet, the lock and
// the page a role does not have. Each is an emitted screen (`Screens/more.json`,
// `settings.json`, `pin.json`, `lock.json`, `not-yours.json`), and this file is
// its model and actions, read from and written to the desk.

import PolymorphTokens
import PolymorphUI
import SwiftUI

// MARK: More

/// The More tab's words.
struct MoreWords {
  var title = Words.more.title
  var list = Words.more.list
  var emptyTitle = Words.more.emptyTitle
}

/// The tab of the places past the tab bar. It loads nothing, so it is always ready.
struct MoreRoute: View {
  @Environment(Desk.self) private var desk

  var body: some View {
    let me = desk.me
    MoreView(
      model: MoreModel(
        loadStatus: .ready, words: MoreWords(), name: me?.name ?? "",
        avatarName: me.map { Format.untitled($0.name) } ?? "",
        detail: me.map(desk.accountLine) ?? "",
        items: desk.moreItems),
      actions: MoreActions(onOpen: { desk.openMore($0) }))
  }
}

// MARK: Settings

/// Settings' words.
struct SettingsWords {
  private typealias W = Words.settings
  var title = W.title
  var description = W.description
  var appearance = W.appearance
  var theme = W.theme
  var themeHelp = W.themeHelp
  var mode = W.mode
  var density = W.density
  var densityHelp = W.densityHelp
  var densityTheme = W.densityTheme
  var time = W.time
  var region = W.region
  var regionHelp = W.regionHelp
  var clock = W.clock
  var clockHelp = W.clockHelp
  var weekStart = W.weekStart
  var weekStartHelp = W.weekStartHelp
  var desk = W.desk
  var defaultClinic = W.defaultClinic
  var defaultClinicHelp = W.defaultClinicHelp
  var ownClinic = W.ownClinic
  var tour = W.tour
  var tourHelp = W.tourHelp
  var tourAction = W.tourAction
  var security = W.security
  var pin = W.pin
  var pinHelp = W.pinHelp
  var pinAction = W.pinAction
  var lock = W.lock
  var lockHelp = W.lockHelp
  var lockAction = W.lockAction
  var data = W.data
  var reset = W.reset
  var resetHelp = W.resetHelp
  var resetAction = W.resetAction
  var resetTitle = W.resetTitle
  var resetBody = W.resetBody
  var resetConfirm = W.resetConfirm
  var resetCancel = W.resetCancel
  var account = W.account
  var signOut = W.signOut
  var signOutTitle = Words.shell.signOutTitle
  var signOutBody = Words.shell.signOutBody
  var signOutConfirm = Words.shell.signOutConfirm
  var signOutCancel = Words.shell.signOutCancel
}

/// The choices Settings offers, each as its control lists it.
@MainActor
enum SettingsOptions {
  /// A pairing's name for a person: "Dew, verdigris".
  static func label(_ theme: PMTheme) -> String {
    "\(theme.system.prefix(1).uppercased())\(theme.system.dropFirst()), \(theme.palette)"
  }

  static var pairings: [PMSelectOptionEntry] {
    PMTheme.catalogue.map { .option(PMSelectOption(value: Desk.key($0), label: label($0))) }
  }

  static var modes: [PMSegmentedControlOption] {
    Mode.allCases.map {
      PMSegmentedControlOption(value: $0.rawValue, label: Words.settings.modeName($0))
    }
  }

  static var densities: [PMSelectOptionEntry] {
    Density.allCases.map {
      .option(PMSelectOption(value: $0.rawValue, label: Words.settings.densityName($0)))
    }
  }

  static var regions: [PMSelectOptionEntry] {
    Region.allCases.map {
      .option(PMSelectOption(value: $0.rawValue, label: Words.settings.regionName($0)))
    }
  }

  static var clocks: [PMSegmentedControlOption] {
    ClockChoice.allCases.map {
      PMSegmentedControlOption(value: $0.rawValue, label: Words.settings.clockName($0))
    }
  }

  static var weekStarts: [PMSelectOptionEntry] {
    WeekStartChoice.allCases.map {
      .option(PMSelectOption(value: $0.rawValue, label: Words.settings.weekStartName($0)))
    }
  }
}

/// Settings, pushed from the More tab. Every change applies at once and is kept.
struct SettingsRoute: View {
  @Environment(Desk.self) private var desk

  var body: some View {
    SettingsView(model: model, actions: actions)
  }

  private var model: SettingsModel {
    let me = desk.me
    let format = desk.format
    let prefs = desk.prefs
    return SettingsModel(
      loadStatus: desk.shown(.ready), words: SettingsWords(), name: me?.name ?? "",
      avatarName: me.map { Format.untitled($0.name) } ?? "", detail: me.map(desk.accountLine) ?? "",
      pairing: desk.pairing, pairingOptions: SettingsOptions.pairings,
      mode: desk.mode.rawValue, modeOptions: SettingsOptions.modes,
      density: prefs.density?.rawValue, densityOptions: SettingsOptions.densities,
      region: prefs.region.rawValue, regionOptions: SettingsOptions.regions,
      clock: prefs.clock.rawValue, clockOptions: SettingsOptions.clocks,
      weekStart: prefs.weekStart.rawValue, weekStartOptions: SettingsOptions.weekStarts,
      sample: Words.settings.sample(
        format.longDay(desk.today), format.time(desk.now.minute),
        format.weekday(format.firstDay, long: true)),
      choosesClinic: me?.role != .practitioner,
      clinicShown: prefs.clinicId,
      clinicOptions: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
      signOutHelp: Words.settings.signOutHelp(me?.name ?? ""))
  }

  private var actions: SettingsActions {
    SettingsActions(
      onPairingChange: { if let key = $0 { desk.wear(key) } },
      onModeChange: { desk.choose(Mode(rawValue: $0) ?? .system) },
      onDensityChange: { value in desk.setPrefs { $0.density = value.flatMap(Density.init) } },
      onRegionChange: { value in
        guard let region = value.flatMap(Region.init) else { return }
        desk.setPrefs { $0.region = region }
      },
      onClockChange: { value in
        guard let clock = ClockChoice(rawValue: value) else { return }
        desk.setPrefs { $0.clock = clock }
      },
      onWeekStartChange: { value in
        guard let start = value.flatMap(WeekStartChoice.init) else { return }
        desk.setPrefs { $0.weekStart = start }
      },
      onClinicShownChange: { value in desk.setPrefs { $0.clinicId = value } },
      onTour: { desk.takeTourAgain() },
      onChangePin: { desk.router.present(.pin) },
      onLock: { desk.lock() },
      onReset: { desk.resetDemo() },
      onSignOut: { desk.signOut() },
      onRetry: { desk.retry() })
  }
}

// MARK: The PIN

/// The PIN sheet's words.
struct PinWords {
  private typealias W = Words.settings.pinDialog
  var title = W.title
  var current = W.current
  var next = W.next
  var again = W.again
  var show = W.show
  var save = W.save
  var cancel = Words.common.cancel
}

/// Changing the desk PIN, a sheet over Settings. A field shows what it refuses
/// once the person has tried to save.
struct PinSheet: View {
  @Environment(Desk.self) private var desk
  @State private var form = PinChange()
  @State private var tried = false

  var body: some View {
    let refusals = form.refusals(held: desk.heldPin)
    PinView(
      model: PinModel(
        loadStatus: .ready, words: PinWords(),
        hint: desk.holdsSeededPin ? Words.settings.pinDialog.description(Desk.seededPin) : nil,
        current: form.current, currentError: tried ? refusals.current : nil,
        next: form.next, nextError: tried ? refusals.next : nil,
        again: form.again, againError: tried ? refusals.again : nil),
      actions: PinActions(
        onCurrentChange: { form.current = $0 },
        onNextChange: { form.next = $0 },
        onAgainChange: { form.again = $0 },
        onCancel: { desk.router.dismiss() },
        onSubmit: {
          if desk.changePin(form) {
            desk.router.dismiss()
          } else {
            tried = true
          }
        }))
  }
}

// MARK: The lock

/// The lock's words.
struct LockWords {
  var product = Words.product.name
  var description = Words.lock.description
  var pin = Words.lock.pin
  var show = Words.lock.show
  var submit = Words.lock.submit
  var signOut = Words.lock.signOut
}

/// The locked desk. The field shows what it refuses after an unlock that
/// failed, until the PIN is typed again.
struct LockScreen: View {
  @Environment(Desk.self) private var desk
  @State private var pin = ""
  @State private var tried = false

  var body: some View {
    LockView(
      model: LockModel(
        loadStatus: .ready, words: LockWords(),
        title: Words.lock.title(Format.firstName(desk.me?.name ?? "")),
        hint: desk.holdsSeededPin ? Words.lock.hint(Desk.seededPin) : nil,
        pin: pin, pinError: tried ? PinCheck.unlock(pin, held: desk.heldPin) : nil),
      actions: LockActions(
        onPinChange: {
          pin = $0
          tried = false
        },
        onSubmit: {
          if !desk.tryUnlock(pin) { tried = true }
        },
        onSignOut: { desk.signOut() }))
  }
}

// MARK: Not yours

/// The words of a page the role does not have.
struct NotYoursWords {
  var title = Words.shell.notYoursTitle
  var action = Words.shell.notYoursAction
}

/// Who a page is kept for, by the page's name: Insights for the manager, every
/// other page a role can lack for the desk's work.
enum NotYours {
  static func body(_ page: String) -> String {
    Words.shell.notYoursBody(
      page == Words.nav.insights ? Words.shell.notYoursManage : Words.shell.notYoursDesk)
  }
}

/// What a page the role does not have shows in its place, pushed on the tab.
struct NotYoursScreen: View {
  @Environment(Desk.self) private var desk
  let page: String

  var body: some View {
    NotYoursView(
      model: NotYoursModel(
        loadStatus: .ready, words: NotYoursWords(), page: page, body: NotYours.body(page)),
      actions: NotYoursActions(onToday: {
        desk.router.back()
        desk.router.show(.today)
      }))
  }
}
