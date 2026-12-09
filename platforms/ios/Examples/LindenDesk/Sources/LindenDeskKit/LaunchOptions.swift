// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in as an account, on a named screen, under a
// pairing and a mode, with every data screen held in a load state.
// `xcrun simctl launch <device> dev.polymorph.examples.lindendesk
// -lindendesk.screen rota -lindendesk.account helen -lindendesk.pairing
// terminal_petrol` reads them as defaults. A launch with none of them is the
// app as a person opens it.

import Foundation
import PolymorphUI

struct LaunchOptions: Equatable, Sendable {
  /// `today`, `calendar`, `patients`, `patient`, `intake`, `book`, `waitlist`,
  /// `entry`, `visit`, `more`, `rota`, `clinics`, `insights`, `settings`,
  /// `lock` or `notyours`.
  var screen: String?
  /// `priya`, `tomas` or `helen`. A named screen signs in as Priya unless another is named.
  var account: String?
  var pairing: String?
  var mode: Mode?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  var state: String?
  /// Starts from the seed, with nothing kept from an earlier launch.
  var fresh = false
  /// Whether the first visit's tour is shown. A named screen skips it unless this is set.
  var tour = false
  /// `en-GB` or `en-US`.
  var region: String?
  /// The id of the visit, patient or waiting-list entry a record screen opens,
  /// in place of the one chosen for it. An id nothing has opens the screen a
  /// missing record draws.
  var record: String?

  init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "lindendesk.screen")
    account = defaults.string(forKey: "lindendesk.account")
    pairing = defaults.string(forKey: "lindendesk.pairing")
    mode = defaults.string(forKey: "lindendesk.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "lindendesk.state")
    fresh = defaults.bool(forKey: "lindendesk.fresh")
    tour = defaults.bool(forKey: "lindendesk.tour")
    region = defaults.string(forKey: "lindendesk.region")
    record = defaults.string(forKey: "lindendesk.record")
  }

  init(screen: String? = nil, account: String? = nil, state: String? = nil) {
    self.screen = screen
    self.account = account
    self.state = state
  }

  /// Puts the app where the options say. A record a screen needs is the
  /// first one of its kind that suits it: today's next booked visit, the
  /// patient with the most visits, the first waiting-list entry.
  @MainActor
  func apply(to desk: Desk) {
    if let pairing { desk.pairing = pairing }
    if let mode { desk.mode = mode }
    if let region = region.flatMap(Region.init(rawValue:)) { desk.setPrefs { $0.region = region } }
    switch state {
    case "loading": desk.forced = .loading
    case "empty": desk.forced = .empty
    case "failed": desk.forced = .failed(message: Words.common.failed)
    default: break
    }
    guard screen != nil || account != nil else { return }
    desk.signIn(account ?? "priya")
    if !tour { desk.toured(true) }
    let router = desk.router
    let visit = desk.appointments.filter { $0.day == desk.today && $0.status == .booked }
      .sorted { $0.start < $1.start }.first { $0.start >= desk.now.minute }
      ?? desk.appointments.first { $0.day >= desk.today && $0.status == .booked }
    let patient = desk.patients.first { $0.flaky != true && !$0.notes.isEmpty } ?? desk.patients.first
    switch screen {
    case "calendar": router.show(.calendar)
    case "patients": router.show(.patients)
    case "patient":
      if let id = record ?? patient?.id { router.show(.patients, [.patient(id)]) }
    case "intake":
      router.show(.patients)
      router.present(.intake(nil))
    case "book":
      router.present(.book)
    case "waitlist": router.show(.waitlist)
    case "entry":
      if let id = record ?? desk.waitlist.first?.id { router.show(.waitlist, [.entry(id)]) }
    case "visit": if let id = record ?? visit?.id { router.show(.today, [.visit(id)]) }
    case "more": router.show(.more)
    case "rota": router.show(.more, [.rota])
    case "clinics": router.show(.more, [.clinics])
    case "insights": router.show(.more, [.insights])
    case "settings": router.show(.more, [.settings])
    case "notyours": router.show(.more, [.notYours(Words.nav.insights)])
    case "lock": desk.lock()
    default: router.show(.today)
    }
  }
}
