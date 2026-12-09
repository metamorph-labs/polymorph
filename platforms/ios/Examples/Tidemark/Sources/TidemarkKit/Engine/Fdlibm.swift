// The exponential the seeded data draws with (`apps/analytics/src/logic/events.ts`), as V8
// computes `Math.exp`: fdlibm's `e_exp.c`, line for line, in IEEE doubles with no fused
// multiply-add. The platform's `exp` differs from it in the last bit for about one argument in ten,
// and a draw compared with a value one bit off can change the stream. V8's `**` calls the
// platform's `pow`, so the generator calls Foundation's `pow` for a power.

import Foundation

enum Fdlibm {
  /// The high 32 bits of a double, as a signed integer.
  private static func high(_ x: Double) -> Int32 {
    Int32(truncatingIfNeeded: x.bitPattern >> 32)
  }

  /// The low 32 bits of a double.
  private static func low(_ x: Double) -> UInt32 {
    UInt32(truncatingIfNeeded: x.bitPattern)
  }

  /// A double with its high 32 bits replaced.
  private static func withHigh(_ x: Double, _ high: Int32) -> Double {
    let bits = (UInt64(UInt32(bitPattern: high)) << 32) | (x.bitPattern & 0xffff_ffff)
    return Double(bitPattern: bits)
  }

  private static let p1 = 1.66666666666666019037e-01
  private static let p2 = -2.77777777770155933842e-03
  private static let p3 = 6.61375632143793436117e-05
  private static let p4 = -1.65339022054652515390e-06
  private static let p5 = 4.13813679705723846039e-08
  private static let expHuge = 1.0e+300
  private static let twom1000 = 9.33263618503218878990e-302
  private static let oThreshold = 7.09782712893383973096e+02
  private static let uThreshold = -7.45133219101941108420e+02
  private static let ln2HI = [6.93147180369123816490e-01, -6.93147180369123816490e-01]
  private static let ln2LO = [1.90821492927058770002e-10, -1.90821492927058770002e-10]
  private static let halF = [0.5, -0.5]
  private static let invln2 = 1.44269504088896338700e+00

  /// e to the power `x`.
  static func exp(_ value: Double) -> Double {
    var x = value
    var hi = 0.0
    var lo = 0.0
    var k: Int32 = 0
    var hx = UInt32(bitPattern: high(x))
    let xsb = Int((hx >> 31) & 1)
    hx &= 0x7fff_ffff

    // Arguments that are not finite, or that overflow or underflow.
    if hx >= 0x4086_2E42 {
      if hx >= 0x7ff0_0000 {
        if ((hx & 0xfffff) | low(x)) != 0 { return x + x }
        return xsb == 0 ? x : 0.0
      }
      if x > oThreshold { return expHuge * expHuge }
      if x < uThreshold { return twom1000 * twom1000 }
    }

    // The argument's reduction.
    if hx > 0x3fd6_2e42 {
      if hx < 0x3FF0_A2B2 {
        hi = x - ln2HI[xsb]
        lo = ln2LO[xsb]
        k = Int32(1 - xsb - xsb)
      } else {
        k = Int32(invln2 * x + halF[xsb])
        let t = Double(k)
        hi = x - t * ln2HI[0]
        lo = t * ln2LO[0]
      }
      x = hi - lo
    } else if hx < 0x3e30_0000 {
      if expHuge + x > 1.0 { return 1.0 + x }
    } else {
      k = 0
    }

    // `x` is now in the primary range.
    let t = x * x
    let c = x - t * (p1 + t * (p2 + t * (p3 + t * (p4 + t * p5))))
    if k == 0 { return 1.0 - ((x * c) / (c - 2.0) - x) }
    let y = 1.0 - ((lo - (x * c) / (2.0 - c)) - hi)
    if k >= -1021 {
      return withHigh(y, high(y) &+ (k << 20))
    }
    return withHigh(y, high(y) &+ ((k + 1000) << 20)) * twom1000
  }
}
