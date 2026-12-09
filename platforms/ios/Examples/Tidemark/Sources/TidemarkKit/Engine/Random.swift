// The numbers the seeded data draws (`apps/analytics/src/logic/random.ts`). A seed fixes the whole
// stream, so the same seed day gives the same accounts and events on every load. The arithmetic is
// the web's, in 32-bit integers, so the stream is the web's draw for draw.

import Foundation

/// A 32-bit hash of a text (FNV-1a, with a final mix), over its UTF-16 code units as JavaScript
/// reads them.
func fnvHash(_ text: String) -> UInt32 {
  var value: UInt32 = 0x811c_9dc5
  for unit in text.utf16 {
    value ^= UInt32(unit)
    value = value &* 0x0100_0193
  }
  value ^= value >> 16
  value = value &* 0x85eb_ca6b
  value ^= value >> 13
  return value
}

/// A stream of numbers that a seed fixes (mulberry32).
struct SeededRandom {
  private var state: UInt32

  init(seed: String) {
    state = fnvHash(seed)
  }

  /// A number from 0 up to 1.
  mutating func next() -> Double {
    state = state &+ 0x6d2b_79f5
    var value = (state ^ (state >> 15)) &* (1 | state)
    value = (value &+ (value ^ (value >> 7)) &* (61 | value)) ^ value
    return Double(value ^ (value >> 14)) / 4_294_967_296.0
  }

  /// A whole number from `min` to `max`, both included.
  mutating func between(_ min: Int, _ max: Int) -> Int {
    min + Int((next() * Double(max - min + 1)).rounded(.down))
  }

  /// True with the given probability.
  mutating func chance(_ probability: Double) -> Bool {
    next() < probability
  }

  /// The index of one weight, drawn in proportion to the weights.
  mutating func weighted(_ weights: [Double]) -> Int {
    var total = 0.0
    for weight in weights { total += weight }
    var at = next() * total
    for index in 0..<weights.count {
      at -= weights[index]
      if at < 0 { return index }
    }
    return weights.count - 1
  }

  /// A whole number near `mean`, never below zero.
  mutating func around(_ mean: Double) -> Int {
    // The whole part of the mean, and one more with the chance its fraction gives, spread by a
    // second draw so that two days with the same mean differ.
    let spread = mean * (0.7 + next() * 0.6)
    let whole = spread.rounded(.down)
    return Int(whole) + (next() < spread - whole ? 1 : 0)
  }
}
