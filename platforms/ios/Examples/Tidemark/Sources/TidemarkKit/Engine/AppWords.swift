// The words a phone needs that the web's words do not have, and the web's sentences that name a
// browser, said for a phone. The web has no such file: everything else a person reads is in `Words`
// (`apps/analytics/src/words.ts`).

import Foundation

enum AppWords {
  static let signInDescription = "Pick who you are today. Nothing leaves this phone, and nothing here is a real account."
  static let settingsDescription = "Every change applies at once and is kept on this phone."
  static let signOutHelp = "Your reports stay on this phone."
  static let signOutTitle = "Sign out of Tidemark?"
  static let signOutBody = "Your reports, segments and settings stay on this phone for the next person who signs in."
  static let loading = "Getting Ferrule's events ready"
  static let search = "Search"
  static let searchTitle = "Search"
  static let searchDescription = "Find a report, a segment, an account or a page."
  static let searchNone = "Nothing found"
  static let accountMenu = "Account and settings"
  static let back = "Back"

  /// A page's way back, named apart from the tab of the same name, which a screen reader would read alike.
  static func backTo(_ place: String) -> String { "Back to \(place.lowercased())" }
  static let loadFailed = "This page could not load. Nothing you saved is lost."
  static let shareCsv = "Share as CSV"
  static let shareTitle = "Share the table"
  static let tableCopied = "Table copied. Paste it into a spreadsheet."
  static let definitionCopied = "Definition copied."
  static let copyDefinition = "Copy the definition"
  static let copyTable = "Copy the table"
  static let pinOrder = "Pinned reports"
  static let newReportTitle = "What do you want to know?"
  static let newReportDescription = "Pick the kind of report. You can change everything about it before you save."
  static let close = "Close"
  static let pairing = "Theme"
  static let pairingHelp = "A design system and the palette it wears."
}
