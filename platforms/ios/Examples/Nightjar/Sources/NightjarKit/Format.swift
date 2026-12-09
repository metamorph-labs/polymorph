// How Nightjar writes numbers, times and lengths of time, as the web app
// does (`apps/ops/src/format.ts`): one locale, and the clock's zone the
// person chose.

import Foundation

public struct Format: Sendable {
  public var zone: ClockZone

  public init(zone: ClockZone) { self.zone = zone }

  static let locale = Locale(identifier: "en_GB")

  private func formatter(_ pattern: String) -> DateFormatter {
    let formatter = DateFormatter()
    formatter.locale = Self.locale
    formatter.timeZone = zone == .utc ? TimeZone(identifier: "UTC") : .current
    formatter.dateFormat = pattern
    return formatter
  }

  static func date(_ at: Double) -> Date { Date(timeIntervalSince1970: at / 1000) }

  /// A clock time to the minute: 14:05.
  public func time(_ at: Double) -> String { formatter("HH:mm").string(from: Self.date(at)) }

  /// A clock time to the second: 14:05:09.
  public func seconds(_ at: Double) -> String {
    formatter("HH:mm:ss").string(from: Self.date(at))
  }

  /// A clock time with milliseconds, as a log line carries it: 14:05:09.120.
  public func log(_ at: Double) -> String {
    formatter("HH:mm:ss.SSS").string(from: Self.date(at))
  }

  /// A day and a time: 3 Dec, 14:05.
  public func day(_ at: Double) -> String {
    "\(formatter("d MMM").string(from: Self.date(at))), \(time(at))"
  }

  /// A chart's label for a moment in a window. A window with steps under a minute needs the
  /// seconds, because each label names one band of the axis and two bands may not share a name.
  public func axis(_ at: Double, stepMs: Double) -> String {
    stepMs < 60_000 ? seconds(at) : time(at)
  }

  /// The zone's short name beside a time, so a reader knows which clock it is.
  public var zoneName: String { zone == .utc ? "UTC" : "local time" }

  /// A length of time in its two largest units: 4m 12s, 3h 10m, 2d 4h.
  public static func span(_ ms: Double) -> String {
    let seconds = max(0, Int((ms / 1000).rounded()))
    if seconds < 60 { return "\(seconds)s" }
    let minutes = seconds / 60
    if minutes < 60 { return seconds % 60 == 0 ? "\(minutes)m" : "\(minutes)m \(seconds % 60)s" }
    let hours = minutes / 60
    if hours < 24 { return minutes % 60 == 0 ? "\(hours)h" : "\(hours)h \(minutes % 60)m" }
    let days = hours / 24
    return hours % 24 == 0 ? "\(days)d" : "\(days)d \(hours % 24)h"
  }

  /// How long ago a moment was, in one unit: 32s ago, 4m ago, 3h ago, 12d ago.
  public static func ago(_ at: Double, _ now: Double) -> String {
    let seconds = max(0, Int(((now - at) / 1000).rounded()))
    if seconds < 5 { return "just now" }
    if seconds < 60 { return "\(seconds)s ago" }
    if seconds < 3600 { return "\(seconds / 60)m ago" }
    if seconds < 86_400 { return "\(seconds / 3600)h ago" }
    return "\(seconds / 86_400)d ago"
  }

  /// An offset from a deploy's start: +012s.
  public static func offset(_ ms: Double) -> String {
    let seconds = Int((ms / 1000).rounded(.down))
    return "+" + String(format: "%03d", seconds) + "s"
  }

  static func whole(_ value: Double) -> String {
    let formatter = NumberFormatter()
    formatter.locale = locale
    formatter.numberStyle = .decimal
    formatter.maximumFractionDigits = 0
    return formatter.string(from: NSNumber(value: value)) ?? String(Int(value))
  }

  /// Requests a second: 1.8k/s, 54/s, 0.8/s.
  public static func rate(_ rps: Double) -> String {
    if rps < 10 { return String(format: "%.1f/s", rps) }
    if rps < 1000 { return "\(whole(rps))/s" }
    let thousands = (rps / 100).rounded() / 10
    return
      "\(thousands == thousands.rounded() ? String(Int(thousands)) : String(thousands))k/s"
  }

  /// A share from 0 to 1 as a percentage with two decimals below ten: 0.26%, 4.70%, 12.4%.
  public static func percent(_ share: Double) -> String {
    let value = share * 100
    return value >= 10 ? String(format: "%.1f%%", value) : String(format: "%.2f%%", value)
  }

  /// Milliseconds: 88 ms, 1.42 s.
  public static func millis(_ ms: Double) -> String {
    ms >= 1000 ? String(format: "%.2f s", ms / 1000) : "\(whole(ms)) ms"
  }

  public static func count(_ value: Double) -> String { whole(value) }
}
