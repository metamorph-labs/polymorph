// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in as an account, on a named screen, under a
// pairing and a mode, with every data screen held in a load state.
// `xcrun simctl launch <device> dev.polymorph.examples.tidemark
// -tidemark.screen report -tidemark.record r-funnel -tidemark.pairing
// harbor_ember` reads them as defaults. A launch with none of them is the app
// as a person opens it.

import Foundation
import PolymorphUI

struct LaunchOptions: Equatable, Sendable {
  /// `overview`, `reports`, `accounts`, `segments`, `annotations`, `report`, `new`, `account`,
  /// `drill`, `segment`, `annotation`, `details`, `settings` or `search`.
  var screen: String?
  /// `noor`, `tobias` or `amara`. A named screen signs in as Noor unless another is named.
  var account: String?
  /// A catalogue pairing as `system_palette`, such as `harbor_ember`.
  var pairing: String?
  var mode: ModeChoice?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  var state: Hold?
  /// Starts from the seed, with nothing kept from an earlier launch.
  var fresh = false
  /// The id of the report, account, segment or annotation a record screen opens; the kind of a
  /// new report. An id nothing has opens the screen a missing record draws.
  var record: String?

  init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "tidemark.screen")
    account = defaults.string(forKey: "tidemark.account")
    pairing = defaults.string(forKey: "tidemark.pairing")
    mode = defaults.string(forKey: "tidemark.mode").flatMap(ModeChoice.init(rawValue:))
    state = defaults.string(forKey: "tidemark.state").flatMap(Hold.init(rawValue:))
    fresh = defaults.bool(forKey: "tidemark.fresh")
    record = defaults.string(forKey: "tidemark.record")
  }

  init(screen: String? = nil, account: String? = nil, record: String? = nil) {
    self.screen = screen
    self.account = account
    self.record = record
  }

  /// The person a launch signs in as: the one named, or Noor when a screen is named.
  var accountId: String? {
    guard let name = account ?? (screen != nil ? "noor" : nil) else { return nil }
    return Catalog.people.first { $0.id == name || $0.name.lowercased().hasPrefix(name.lowercased()) }?.id
  }

  /// What the engine applies as it builds the workspace.
  var start: Start {
    Start(
      reset: fresh, accountId: accountId,
      pairing: pairing.map { $0.replacingOccurrences(of: "_", with: "/") }, mode: mode)
  }

  /// Puts the router where the options say, once the workspace is built.
  @MainActor
  func apply(to app: Tidemark) {
    app.hold = state
    guard let screen, let state = app.state else { return }
    let router = app.router
    let reportId = record ?? state.pins.first?.reportId ?? state.reports.first?.id ?? ""
    switch screen {
    case "reports": router.show(.reports)
    case "accounts": router.show(.accounts)
    case "segments": router.show(.segments)
    case "annotations": router.show(.annotations)
    case "report": router.show(.reports, [.report(reportId)])
    case "new":
      router.show(.reports, [.newReport(record.flatMap(ReportKind.init(rawValue:)) ?? .trend)])
    case "account":
      let id = record ?? app.session?.data.accounts.first?.id ?? ""
      router.show(.accounts, [.account(id)])
    case "drill":
      let accounts = Array((app.session?.data.accounts ?? []).prefix(24).map(\.index))
      router.show(.overview, [.accounts(Drill(label: Words.Shell.workspace, accounts: accounts))])
    case "segment":
      router.show(.segments)
      router.present(.segment(record ?? state.segments.first?.id))
    case "newsegment":
      router.show(.segments)
      router.present(.segment(nil))
    case "annotation":
      router.show(.annotations)
      router.present(.annotation(id: record ?? state.annotations.first?.id, day: nil))
    case "details":
      router.show(.reports)
      router.present(.details(reportId))
    case "newreport":
      router.show(.reports)
      router.present(.newReport)
    case "settings": router.show(.overview, [.settings])
    case "search": router.show(.overview, [.search])
    default: router.show(.overview)
    }
  }
}
