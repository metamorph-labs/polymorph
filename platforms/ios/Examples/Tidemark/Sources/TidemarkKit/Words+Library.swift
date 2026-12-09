// The words the library, the accounts and Search need on a phone that `Words` does not have. The
// library's rows are a list with no column headers, so its order is a Select and its pin a word; a
// phone's keyboard says Return where the web says Enter; the accounts list needs words for having
// none; the account's Sparkline is named by its trend; and Search is a page with states of its own
// where the web's palette is a list, and shows a report's folder beside its kind.

import Foundation

extension AppWords {
  /// The library's order, a Select in its filters, since a phone's list has no column headers.
  static let librarySort = "Sort by"
  static let librarySortChanged = "Latest change first"
  /// A pinned report's mark in its row.
  static let libraryPinned = "Pinned"
  /// A report with nothing written about what it answers: its kind and its folder.
  static func libraryKindIn(_ kind: String, _ folder: String) -> String { "\(kind) · \(folder)" }

  /// TagInput takes a tag at Return or at a comma.
  static let libraryTagsHelp = "Press Return or type a comma after each one."

  /// Accounts with no filter, when there are none to list.
  static let accountsNoneTitle = "No accounts yet"
  static let accountsNoneBody = "Accounts show up here as people sign up for Ferrule."

  /// A drill whose mark no account adds to.
  static let drillNoneTitle = "Nobody is behind this number"
  static let drillNoneBody = "No account adds to this mark. Go back to the chart and pick another."

  /// A Sparkline's name says which way the line goes, because a screen reader hears nothing else.
  static func usesTrend(_ trend: UsesTrend) -> String {
    let line = Words.Accounts.Detail.usesSpark
    switch trend {
    case .rising: return "\(line), rising over the last eight weeks"
    case .falling: return "\(line), falling over the last eight weeks"
    case .steady: return "\(line), steady over the last eight weeks"
    case .idle: return "\(line), nothing used in sixteen weeks"
    }
  }

  /// A query Search finds nothing for.
  static let searchNoneTitle = "Nothing by that name"
  static let searchNoneBody = "Try part of a report’s name, a tag, or an account’s name or id."
  static let searchClear = "Start again"
  /// Search before a query, when the workspace holds nothing.
  static let searchNothingTitle = "Nothing to search yet"
  static let searchNothingBody = "Reports, segments and accounts show up here once Ferrule has some."

  /// A report found by Search: its kind and its folder.
  static func searchReportDetail(_ kind: String, _ folder: String) -> String { "\(kind) · \(folder)" }
}
