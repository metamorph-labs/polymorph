// The words Segments, the segment sheet, Annotations, the annotation sheet and Settings need on a
// phone that `Words` and `AppWords` do not have. The web has no such words: it opens a segment on a
// page of its own, and an annotation that is gone never reaches its dialog there.

import Foundation

extension AppWords {
  /// The label over a rule's value: the control itself is named by `Words.Segment.value(n)`.
  static let ruleValue = "Value"

  /// What an annotation sheet shows for an annotation that no longer exists.
  enum AnnotationMissing {
    static let title = "This date is no longer annotated"
    static let body = "It may have been deleted. Trends no longer mark it."
    static let action = "Back to annotations"
  }

  /// A pairing as a person reads it: `flint/cobalt` is "Flint, cobalt".
  static func pairingName(system: String, palette: String) -> String {
    "\(system.prefix(1).uppercased())\(system.dropFirst()), \(palette)"
  }

  /// A currency as Settings lists it: "USD · US dollar".
  static func currencyName(_ code: String, _ name: String) -> String { "\(code) · \(name)" }
}
