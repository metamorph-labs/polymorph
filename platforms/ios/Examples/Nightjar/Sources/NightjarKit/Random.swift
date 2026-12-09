// The numbers the simulation draws, as the web app draws them
// (`apps/ops/src/logic/random.ts`). Each is a function of a text key, so the
// same service at the same moment reads the same on every screen and after a
// relaunch, and nothing has to be stored.

import Foundation

enum Random {
  /// A 32-bit hash of a text (FNV-1a over its UTF-16 units), with a final mix that spreads keys
  /// differing only in their last characters.
  static func hash(_ text: String) -> UInt32 {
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

  /// A number from 0 up to 1 for a key.
  static func unit(_ key: String) -> Double {
    Double(hash(key)) / 4_294_967_296
  }

  /// A whole number from `min` to `max`, both included, for a key.
  static func between(_ key: String, _ min: Int, _ max: Int) -> Int {
    min + Int((unit(key) * Double(max - min + 1)).rounded(.down))
  }

  /// One of `items` for a key.
  static func pick<Item>(_ key: String, _ items: [Item]) -> Item {
    items[min(items.count - 1, Int((unit(key) * Double(items.count)).rounded(.down)))]
  }

  /// A stream of numbers from 0 up to 1 that a seed fixes (mulberry32).
  static func stream(_ seed: String) -> () -> Double {
    var state = hash(seed)
    return {
      state = state &+ 0x6d2b_79f5
      var value = (state ^ (state >> 15)) &* (1 | state)
      value = (value &+ ((value ^ (value >> 7)) &* (61 | value))) ^ value
      return Double(value ^ (value >> 14)) / 4_294_967_296
    }
  }

  /// Noise that moves smoothly, from -1 to 1: the value at `t` lies between the values the two
  /// nearest periods drew, so a line through it has no steps.
  static func drift(_ key: String, _ t: Double, _ periodMs: Double) -> Double {
    let at = t / periodMs
    let whole = at.rounded(.down)
    let part = at - whole
    let eased = part * part * (3 - 2 * part)
    let from = unit("\(key):\(Int64(whole))") * 2 - 1
    let to = unit("\(key):\(Int64(whole) + 1)") * 2 - 1
    return from + (to - from) * eased
  }

  private static let alphabet = Array("abcdefghijkmnpqrstuvwxyz23456789")

  /// A token of `length` characters for a key, in an alphabet with no look-alikes.
  static func token(_ key: String, _ length: Int) -> String {
    let next = stream(key)
    return String(
      (0..<length).map { _ in alphabet[Int((next() * Double(alphabet.count)).rounded(.down))] })
  }
}

/// A moment as the web writes it in a key: whole milliseconds.
func key(_ moment: Double) -> String { String(Int64(moment)) }
