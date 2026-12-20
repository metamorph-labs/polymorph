// The studio's sound, made on the phone. A recording is a run of samples
// between -1 and 1 at one rate. `render` writes one from a seed with the web
// app's generator and recipe (`apps/fernlight/src/logic/sound.ts`), so a seeded
// episode sounds the same on the web and here and is never downloaded. `wav`
// and `decode` turn samples into a mono 16-bit WAV file and back.

import Foundation

enum Synth {
  /// Samples a second. Low, because the files are made and kept on the phone.
  static let rate = 16_000

  /// The web's generator: the same seed gives the same numbers, from 0 to 1.
  struct Generator {
    private var state: UInt32

    init(seed: UInt32) { state = seed }

    mutating func next() -> Double {
      state = state &+ 0x6d2b_79f5
      var t = state
      t = (t ^ (t >> 15)) &* (t | 1)
      t ^= t &+ ((t ^ (t >> 7)) &* (t | 61))
      return Double(t ^ (t >> 14)) / 4_294_967_296
    }
  }

  /// The steps of a major pentatonic scale, in semitones.
  private static let scale: [Double] = [0, 2, 4, 7, 9, 12, 14, 16]

  /// A recording made from a seed: slow surf with a line of soft chimes over it.
  static func render(seed: UInt32, seconds: Double, rate: Int = rate) -> [Float] {
    let count = max(0, Int((seconds * Double(rate)).rounded()))
    var samples = [Float](repeating: 0, count: count)
    var random = Generator(seed: seed)
    let rateD = Double(rate)

    // The surf: white noise through a low-pass, swelling every few seconds.
    let swell = 5 + random.next() * 4
    var held = 0.0
    for i in 0..<count {
      held += 0.06 * (random.next() * 2 - 1 - held)
      let wave = sin(Double.pi * Double(i) / (swell * rateD))
      samples[i] = Float(held * (0.25 + 0.75 * wave * wave) * 0.9)
    }

    // The chimes: a note every half second or so, each a sine that dies away.
    let root = 196 * pow(2, (random.next() * 7).rounded(.down) / 12)
    var at = 0.4
    while at < seconds - 0.3 {
      let step = scale[min(scale.count - 1, Int(random.next() * Double(scale.count)))]
      let pitch = root * pow(2, step / 12)
      let loud = 0.12 + random.next() * 0.1
      let start = Int((at * rateD).rounded())
      let length = min(count - start, Int((1.6 * rateD).rounded()))
      if length > 0 {
        for i in 0..<length {
          let t = Double(i) / rateD
          let fade = exp(-3.2 * t) * min(1, t * 200)
          let tone = sin(2 * Double.pi * pitch * t) + 0.3 * sin(4 * Double.pi * pitch * t)
          samples[start + i] += Float(tone * fade * loud)
        }
      }
      at += 0.35 + random.next() * 0.6
    }

    // Half a second in and out, so no recording starts or ends on a click.
    let edge = min(rate / 2, count / 2)
    for i in 0..<edge {
      let gain = Float(i) / Float(edge)
      samples[i] *= gain
      samples[count - 1 - i] *= gain
    }
    return samples
  }

  /// The part of a recording between two times, in seconds, held inside it.
  static func slice(_ samples: [Float], rate: Int = rate, start: Double, end: Double) -> [Float] {
    let from = min(samples.count, max(0, Int((start * Double(rate)).rounded())))
    let to = min(samples.count, max(from, Int((end * Double(rate)).rounded())))
    return Array(samples[from..<to])
  }

  /// A recording as the bytes of a mono, 16-bit WAV file.
  static func wav(_ samples: [Float], rate: Int = rate) -> Data {
    var data = Data(capacity: 44 + samples.count * 2)
    func text(_ value: String) { data.append(contentsOf: Array(value.utf8)) }
    func u32(_ value: UInt32) {
      withUnsafeBytes(of: value.littleEndian) { data.append(contentsOf: $0) }
    }
    func u16(_ value: UInt16) {
      withUnsafeBytes(of: value.littleEndian) { data.append(contentsOf: $0) }
    }
    text("RIFF")
    u32(UInt32(36 + samples.count * 2))
    text("WAVE")
    text("fmt ")
    u32(16)
    u16(1)
    u16(1)
    u32(UInt32(rate))
    u32(UInt32(rate * 2))
    u16(2)
    u16(16)
    text("data")
    u32(UInt32(samples.count * 2))
    for sample in samples {
      let value = Int16((max(-1, min(1, sample)) * 32767).rounded())
      withUnsafeBytes(of: value.littleEndian) { data.append(contentsOf: $0) }
    }
    return data
  }

  /// The samples and rate of a mono, 16-bit WAV file, or nil for any other
  /// file. The chunks are walked, so a file a recorder wrote with chunks of
  /// its own before the samples reads as well as one `wav` wrote.
  static func decode(_ data: Data) -> (samples: [Float], rate: Int)? {
    let bytes = [UInt8](data)
    guard bytes.count >= 12 else { return nil }
    func tag(_ at: Int) -> String { String(decoding: bytes[at..<at + 4], as: UTF8.self) }
    func u16(_ at: Int) -> Int { Int(bytes[at]) | Int(bytes[at + 1]) << 8 }
    func u32(_ at: Int) -> Int { u16(at) | u16(at + 2) << 16 }
    guard tag(0) == "RIFF", tag(8) == "WAVE" else { return nil }
    var at = 12
    var rate: Int?
    while at + 8 <= bytes.count {
      let size = u32(at + 4)
      let body = at + 8
      if tag(at) == "fmt ", body + 16 <= bytes.count {
        guard u16(body) == 1, u16(body + 2) == 1, u16(body + 14) == 16 else { return nil }
        rate = u32(body + 4)
      } else if tag(at) == "data", let rate {
        let count = min(size, bytes.count - body) / 2
        var samples = [Float](repeating: 0, count: count)
        for i in 0..<count {
          samples[i] = Float(Int16(bitPattern: UInt16(u16(body + i * 2)))) / 32767
        }
        return (samples, rate)
      }
      at = body + size + (size & 1)
    }
    return nil
  }

  /// The loudest sample of a recording, from 0 to 1.
  static func peak(_ samples: [Float]) -> Double {
    Double(min(1, samples.reduce(0) { max($0, abs($1)) }))
  }
}
