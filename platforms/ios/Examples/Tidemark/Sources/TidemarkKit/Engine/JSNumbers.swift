// The number conversions the web engine leans on, as JavaScript defines them: reading a text with
// `Number`, `Math.round`, `toFixed` and writing a number with `String`. A rule's value, a table's
// file text, a wait in words and a histogram's range are written with these
// (`apps/analytics/src/logic/query.ts`, `logic/reports.ts`, `words.ts`), so the phone writes the
// same characters as the web.

import Foundation

/// A text as JavaScript's `Number` reads it: blank is 0, and anything that is not a number is NaN.
func jsNumber(_ text: String) -> Double {
  let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
  if trimmed.isEmpty { return 0 }
  switch trimmed {
  case "Infinity", "+Infinity": return .infinity
  case "-Infinity": return -.infinity
  default: break
  }
  let lower = trimmed.lowercased()
  for (prefix, radix) in [("0x", 16), ("0o", 8), ("0b", 2)] where lower.hasPrefix(prefix) {
    let digits = lower.dropFirst(2)
    guard !digits.isEmpty, let value = UInt64(digits, radix: radix) else { return .nan }
    return Double(value)
  }
  // A decimal: a sign, digits with at most one point, and an exponent.
  var sawDigit = false
  var sawPoint = false
  var sawExponent = false
  var previous: Character = " "
  for (at, character) in trimmed.enumerated() {
    switch character {
    case "0"..."9":
      sawDigit = true
    case "+", "-":
      if !(at == 0 || previous == "e" || previous == "E") { return .nan }
    case ".":
      if sawPoint || sawExponent { return .nan }
      sawPoint = true
    case "e", "E":
      if sawExponent || !sawDigit { return .nan }
      sawExponent = true
    default:
      return .nan
    }
    previous = character
  }
  if !sawDigit || "eE+-".contains(previous) { return .nan }
  return Double(trimmed) ?? .nan
}

/// `Math.round`: the nearest whole number, a half rounding up.
func jsRound(_ value: Double) -> Double {
  if !value.isFinite { return value }
  let down = value.rounded(.down)
  return value - down >= 0.5 ? down + 1 : down
}

/// `toFixed` for up to three digits: the exact value of the double rounded to `digits` places,
/// a half rounding away from zero.
func jsFixed(_ value: Double, _ digits: Int) -> String {
  precondition((0...3).contains(digits), "toFixed is written for up to three digits")
  if value.isNaN { return "NaN" }
  if !value.isFinite || abs(value) >= 1e21 { return jsString(value) }
  let negative = value < 0
  let x = abs(value)
  let scale = [1, 10, 100, 1000][digits]
  var whole: String
  var fraction: Int
  if x >= 9_007_199_254_740_992 {
    // Every double this large is a whole number, which printf writes exactly.
    whole = String(format: "%.0f", x)
    fraction = 0
  } else {
    // x is a whole number `m` times 2 to the -k: scaled, the bits below the point decide the
    // rounding exactly.
    let m: UInt64
    let k: Int
    if x == 0 {
      m = 0
      k = 0
    } else if x.isNormal {
      m = x.significandBitPattern | (1 << 52)
      k = 52 - Int(x.exponent)
    } else {
      m = x.significandBitPattern
      k = 1074
    }
    let product = m * UInt64(scale)
    var n: UInt64
    if k <= 0 {
      n = product << UInt64(-k)
    } else if k >= 64 {
      n = 0
    } else {
      n = product >> UInt64(k)
      let rest = product & ((1 << UInt64(k)) - 1)
      if rest >= (1 << UInt64(k - 1)) { n += 1 }
    }
    whole = String(n / UInt64(scale))
    fraction = Int(n % UInt64(scale))
  }
  var text = whole
  if digits > 0 {
    let tail = String(fraction)
    text += "." + String(repeating: "0", count: digits - tail.count) + tail
  }
  return negative ? "-" + text : text
}

/// A number as JavaScript's `String` writes it: the fewest digits that read back as the same
/// number, in plain notation from 1e-6 up to 1e21.
func jsString(_ value: Double) -> String {
  if value.isNaN { return "NaN" }
  if value.isInfinite { return value < 0 ? "-Infinity" : "Infinity" }
  if value == 0 { return "0" }
  // Swift's description holds the same shortest digits; only the notation around them differs.
  let described = abs(value).description
  let parts = described.split(separator: "e", maxSplits: 1)
  let mantissa = String(parts[0])
  let power = parts.count > 1 ? Int(parts[1]) ?? 0 : 0
  let pieces = mantissa.split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false)
  let integer = String(pieces[0])
  let decimals = pieces.count > 1 ? String(pieces[1]) : ""
  var digits = integer + decimals
  // `n` places the point: the value is 0.digits times 10 to the n.
  var n = integer.count + power
  while digits.hasPrefix("0") && digits.count > 1 {
    digits.removeFirst()
    n -= 1
  }
  while digits.hasSuffix("0") && digits.count > 1 { digits.removeLast() }
  let k = digits.count
  var text: String
  if k <= n && n <= 21 {
    text = digits + String(repeating: "0", count: n - k)
  } else if 0 < n && n <= 21 {
    let at = digits.index(digits.startIndex, offsetBy: n)
    text = digits[..<at] + "." + digits[at...]
  } else if -6 < n && n <= 0 {
    text = "0." + String(repeating: "0", count: -n) + digits
  } else {
    let exponent = n - 1
    let first = digits.prefix(1)
    let rest = digits.dropFirst()
    text = first + (rest.isEmpty ? "" : "." + rest) + "e" + (exponent >= 0 ? "+" : "-") + String(abs(exponent))
  }
  return value < 0 ? "-" + text : text
}
