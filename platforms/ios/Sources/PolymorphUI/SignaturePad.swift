// SignaturePad (`design/components/signature-pad.md`): a field a person signs
// with a finger or a pen. Its value is the strokes, never a picture: each
// stroke a list of points in units of the pad's height, so a signature drawn
// here draws the same on the web, and the reverse.
//
// The surface is Textarea's field box (`PMFieldBox`): the surface fill, the
// field border, the seat, the control radius and the focus ring, with the
// border's hover, invalid and disabled states. It keeps the shape `size`
// gives it at every width, and its width stops at the recipe's `space-10 × 6`.
// A line inset `space-5` from the sides and the foot carries the `edit` mark
// at its start and, while the pad is empty, the hint. Undo and Clear are ghost
// neutral Buttons under it, at its end, and are not drawn when `readOnly`.
//
// One finger or a pen draws, through a drag that starts where it lands
// (`DragGesture(minimumDistance: 0)`), so a scroll view around the pad does
// not scroll while a stroke is drawn; a touch beside the pad scrolls the page.
// A sample past the pad's edge is held to the edge. The stroke ends when the
// touch lifts or the system cancels it, and is kept either way. The ink
// follows the hand and is never animated.
//
// How a stroke is recorded and drawn is the engine's (`signature.ts`, ported
// as `SignatureGeometry`, its numbers `PMRecipe`'s): a sample nearer the last
// point than the least step is skipped, a slow hand draws heavier than a fast
// one, and each stroke is the outline of a line whose width follows its
// points' weights, each side a quadratic curve through the midpoints of its
// offsets and each end a half circle; a tap is a dot. SwiftUI's drag reports
// no pen force, so the weight is the hand's speed for a pen too. Each stroke
// is filled on its own, as the web draws one path a stroke. The ink is
// `text.primary`, `text.secondary` when read-only and `text.disabled` when
// disabled, and is never mirrored in a right-to-left layout.
//
// The surface is one accessibility element, an image named by `label` or its
// FormField's label, whose value is `messages.signed` or `messages.empty`, and
// whose hint says "Invalid" and the field's message. A change between the two
// is announced. It offers no way to draw, as on the web: a person who cannot
// draw clears the pad with Clear, and the product offers another way to sign.
// It takes keyboard focus unless disabled, and Undo or Clear that empties the
// pad moves keyboard focus to it. `name`, `id` and the `aria-*by` ids have no
// SwiftUI counterpart.

import PolymorphTokens
import SwiftUI

public struct PMSignaturePad: PMSignaturePadRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmField) private var field
  @State private var own: [PMSignatureStroke]
  @State private var draft: SignatureDraft?
  @GestureState private var touching = false
  @FocusState private var focused: Bool
  private let props: PMSignaturePadProps

  public init(props: PMSignaturePadProps) {
    self.props = props
    _own = State(initialValue: props.defaultValue ?? [])
  }

  /// The controlled `value` when given, otherwise the pad's own strokes.
  private var strokes: [PMSignatureStroke] {
    props.value ?? own
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let disabled = props.disabled ?? false
    let readOnly = props.readOnly ?? false
    let invalid = (props.invalid ?? false) || (field?.invalid ?? false)
    let say = props.messages ?? PMStrings.signaturePadMessages
    let signed = !strokes.isEmpty

    VStack(alignment: .trailing, spacing: space.s2) {
      surface(say, signed: signed, disabled: disabled, readOnly: readOnly, invalid: invalid)
      if !readOnly {
        HStack(spacing: space.s1) {
          tool(say.undo, disabled: disabled || !signed, action: undo)
          tool(say.clear, disabled: disabled || !signed, action: clear)
        }
      }
    }
    .frame(maxWidth: space.s10 * PMRecipe.signaturePadWidth)
    .onChange(of: touching) { _, now in
      if !now { commit() }
    }
    .pmLiveAnnouncement(signed ? say.signed : say.empty, assertive: false)
    .accessibilityElement(children: .contain)
    .pmMember(
      "SignaturePad",
      attributes(signed: signed, disabled: disabled, readOnly: readOnly, invalid: invalid)
    )
    .preference(key: PMFieldControlKey.self, value: PMFieldControl(disabled: disabled))
  }

  // MARK: The surface

  private func surface(
    _ say: PMSignaturePadMessages, signed: Bool, disabled: Bool, readOnly: Bool, invalid: Bool
  ) -> some View {
    let colors = theme.colors
    let aspect = SignatureGeometry.aspect(props.size ?? .md)
    let drawn = draft.map { strokes + [$0.stroke] } ?? strokes
    let view = SignatureGeometry.view(drawn, aspect: aspect)
    let ink = (disabled ? colors.textDisabled : readOnly ? colors.textSecondary : colors.textPrimary)
      .color
    let shape = RoundedRectangle(cornerRadius: theme.radius.control)

    return GeometryReader { proxy in
      ZStack(alignment: .bottom) {
        baseline(hint: signed || draft != nil ? nil : say.hint, disabled: disabled)
        Canvas { context, size in
          guard view.width > 0 else { return }
          let scale = size.width / view.width
          // One fill a stroke, as the web draws one path a stroke: a stroke
          // that crosses another never cancels its ink.
          for stroke in drawn {
            context.fill(SignatureGeometry.outline(stroke.points, scale: scale), with: .color(ink))
          }
        }
      }
      .frame(width: proxy.size.width, height: proxy.size.height)
      .contentShape(.rect)
      .gesture(
        draw(box: proxy.size, view: view), including: disabled || readOnly ? .none : .all)
    }
    .aspectRatio(aspect, contentMode: .fit)
    .frame(maxWidth: .infinity)
    .clipShape(shape)
    .modifier(
      PMFieldBox(invalid: invalid, disabled: disabled, readOnly: readOnly, focused: focused))
    .focusable(!disabled)
    .focused($focused)
    .focusEffectDisabled()
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(Text(field?.label ?? props.label))
    .accessibilityValue(Text(signed ? say.signed : say.empty))
    .accessibilityAddTraits(.isImage)
    .pmFieldHint(invalid: invalid, field?.hint)
    .pmFocusWhenNamed()
  }

  /// The line the signature goes on: the mark at its start and, while the pad
  /// is empty, the hint after it. Paint only: the surface says all of it.
  private func baseline(hint: String?, disabled: Bool) -> some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    return HStack(spacing: space.s2) {
      PMIconView(.edit, size: .sm)
      if let hint {
        Text(hint)
          .pmTextStyle(theme.text.sm)
          .lineLimit(1)
          .fixedSize()
      }
      Spacer(minLength: 0)
    }
    .foregroundStyle((disabled ? colors.textDisabled : colors.textMuted).color)
    .padding(.bottom, space.s1)
    .overlay(alignment: .bottom) {
      Rectangle()
        .fill((disabled ? colors.borderSubtle : colors.borderDefault).color)
        .frame(height: PMGeometry.hairline)
    }
    .padding(.horizontal, space.s5)
    .padding(.bottom, space.s5)
    .accessibilityHidden(true)
  }

  /// The drag that draws: the press starts a stroke, each move adds a sample
  /// in the value's units, held to the pad's edge, and the lift ends it.
  private func draw(box: CGSize, view: CGSize) -> some Gesture {
    DragGesture(minimumDistance: 0)
      .updating($touching) { _, touching, _ in touching = true }
      .onChanged { drag in
        let time = drag.time.timeIntervalSinceReferenceDate * 1000
        let started =
          draft
          ?? SignatureGeometry.extend(
            nil, SignatureGeometry.sample(drag.startLocation, time: time, box: box, view: view))
        draft = SignatureGeometry.extend(
          started, SignatureGeometry.sample(drag.location, time: time, box: box, view: view))
      }
      .onEnded { _ in commit() }
  }

  // MARK: Changes

  /// Ends the stroke being drawn and reports every stroke the pad then holds.
  /// The lift and a cancel both end it, so a cancelled stroke is kept.
  private func commit() {
    guard let ended = draft else { return }
    draft = nil
    change(strokes + [ended.stroke])
  }

  private func change(_ next: [PMSignatureStroke]) {
    own = next
    props.onChange?(next)
  }

  /// Removes the last stroke. Emptied, the pad takes focus from the Button,
  /// which has just become disabled.
  private func undo() {
    guard !strokes.isEmpty else { return }
    let next = Array(strokes.dropLast())
    change(next)
    if next.isEmpty { focused = true }
  }

  private func clear() {
    guard !strokes.isEmpty else { return }
    change([])
    focused = true
  }

  private func tool(_ label: String, disabled: Bool, action: @escaping () -> Void) -> some View {
    PMButton(
      props: PMButtonProps(
        label: label, appearance: .ghostNeutral, size: .sm, disabled: disabled, onClick: action))
  }

  private func attributes(signed: Bool, disabled: Bool, readOnly: Bool, invalid: Bool)
    -> [String: String]
  {
    var found = ["size": (props.size ?? .md).rawValue]
    if signed { found["signed"] = "true" }
    if disabled { found["disabled"] = "true" }
    if readOnly { found["readonly"] = "true" }
    if invalid { found["invalid"] = "true" }
    return found
  }
}

// MARK: - The engine's strokes

/// A stroke being drawn: the stroke so far, and the time of its last sample in
/// milliseconds.
struct SignatureDraft {
  let stroke: PMSignatureStroke
  let time: Double
}

/// One touch sample in the value's units. `pressure` is `nil` where no pen
/// reports one.
struct SignatureSample {
  let x: Double
  let y: Double
  let time: Double
  let pressure: Double?
}

/// The engine's signature conventions (`packages/engine/src/conventions/signature.ts`),
/// ported: the pad's shapes, the box the ink is drawn in, how a sample becomes
/// a point, and the outline a stroke is filled as.
enum SignatureGeometry {
  /// Width over height for each size.
  static func aspect(_ size: PMControlSize) -> Double {
    switch size {
    case .sm: Double(PMRecipe.signatureAspectSm)
    case .md: Double(PMRecipe.signatureAspectMd)
    case .lg: Double(PMRecipe.signatureAspectLg)
    }
  }

  /// The box the ink is drawn in, in units of the pad's height: the pad's own
  /// shape, widened only when the value holds ink past its right or bottom
  /// edge, so a value drawn on a wider pad is shown whole and smaller.
  static func view(_ strokes: [PMSignatureStroke], aspect: Double) -> CGSize {
    var right = 0.0
    var bottom = 0.0
    for stroke in strokes {
      for point in stroke.points {
        right = max(right, point.x)
        bottom = max(bottom, point.y)
      }
    }
    let spare = right > aspect || bottom > 1 ? Double(PMRecipe.signatureInk) : 0
    let width = max(aspect, right + spare, (bottom + spare) * aspect)
    return CGSize(width: width, height: width / aspect)
  }

  /// A touch at `location` in a pad laid out at `box`, in the units of `view`,
  /// held to its edges.
  static func sample(_ location: CGPoint, time: Double, box: CGSize, view: CGSize)
    -> SignatureSample
  {
    let x = box.width > 0 ? location.x / box.width * view.width : 0
    let y = box.height > 0 ? location.y / box.height * view.height : 0
    return SignatureSample(
      x: Double(min(view.width, max(0, x))), y: Double(min(view.height, max(0, y))), time: time,
      pressure: nil)
  }

  /// Adds one sample to a stroke, or starts one from it. A sample too near the
  /// last point is skipped, and the time is kept from the last point drawn, so
  /// the speed is measured over the distance drawn. Coordinates keep four
  /// decimal places and weights two.
  static func extend(_ draft: SignatureDraft?, _ sample: SignatureSample) -> SignatureDraft {
    let x = rounded(sample.x, places: 4)
    let y = rounded(sample.y, places: 4)
    guard let draft, let last = draft.stroke.points.last else {
      let weight = rounded(sample.pressure ?? Double(PMRecipe.signatureRestWeight), places: 2)
      return SignatureDraft(
        stroke: PMSignatureStroke(points: [PMSignaturePoint(x: x, y: y, weight: weight)]),
        time: sample.time)
    }
    let distance = hypot(x - last.x, y - last.y)
    if distance < Double(PMRecipe.signatureMinStep) { return draft }
    let speed = distance / max(1, sample.time - draft.time)
    let target = sample.pressure ?? min(1, max(0, 1 - speed / Double(PMRecipe.signatureFast)))
    let keep = Double(PMRecipe.signatureKeep)
    let weight = rounded(last.weight * keep + target * (1 - keep), places: 2)
    return SignatureDraft(
      stroke: PMSignatureStroke(
        points: draft.stroke.points + [PMSignaturePoint(x: x, y: y, weight: weight)]),
      time: sample.time)
  }

  /// Half the line's width at a point, in units of the pad's height.
  static func radius(_ point: PMSignaturePoint) -> Double {
    let weight = min(1, max(0, point.weight))
    return Double(PMRecipe.signatureInk) / 2
      * (Double(PMRecipe.signatureThin) + Double(PMRecipe.signatureSpread) * weight)
  }

  /// A stroke's ink, `scale` points to a unit: the outline of a line whose
  /// width follows each point's weight, each side a quadratic curve through
  /// the midpoints of its offsets and each end a half circle. One point is a
  /// dot.
  static func outline(_ points: [PMSignaturePoint], scale: CGFloat) -> Path {
    var path = Path()
    guard let first = points.first else { return path }
    let at = { (x: Double, y: Double) in CGPoint(x: CGFloat(x) * scale, y: CGFloat(y) * scale) }
    if points.count == 1 {
      let r = CGFloat(radius(first)) * scale
      let centre = at(first.x, first.y)
      path.addEllipse(in: CGRect(x: centre.x - r, y: centre.y - r, width: r * 2, height: r * 2))
      return path
    }

    var left: [CGPoint] = []
    var right: [CGPoint] = []
    var radii: [CGFloat] = []
    var angles: [Double] = []
    var tangent = (x: 1.0, y: 0.0)
    for index in points.indices {
      let point = points[index]
      let before = points[max(0, index - 1)]
      let after = points[min(points.count - 1, index + 1)]
      let dx = after.x - before.x
      let dy = after.y - before.y
      let length = hypot(dx, dy)
      // A point whose neighbours coincide keeps the direction the line had.
      if length > 0 { tangent = (dx / length, dy / length) }
      let r = radius(point)
      radii.append(CGFloat(r) * scale)
      left.append(at(point.x - tangent.y * r, point.y + tangent.x * r))
      right.append(at(point.x + tangent.y * r, point.y - tangent.x * r))
      angles.append(atan2(tangent.y, tangent.x))
    }

    let last = points[points.count - 1]
    path.move(to: left[0])
    side(&path, left)
    // Each cap is a half circle around the end it closes, from one side's
    // offset to the other's, turning away from the line.
    path.addRelativeArc(
      center: at(last.x, last.y), radius: radii.last ?? 0,
      startAngle: .radians(angles[angles.count - 1] + .pi / 2), delta: .radians(-.pi))
    side(&path, Array(right.reversed()))
    path.addRelativeArc(
      center: at(first.x, first.y), radius: radii[0],
      startAngle: .radians(angles[0] - .pi / 2), delta: .radians(-.pi))
    path.closeSubpath()
    return path
  }

  /// One side of a line, from the point after the current one to its end.
  private static func side(_ path: inout Path, _ offsets: [CGPoint]) {
    for index in 1..<(offsets.count - 1) {
      let control = offsets[index]
      let next = offsets[index + 1]
      path.addQuadCurve(
        to: CGPoint(x: (control.x + next.x) / 2, y: (control.y + next.y) / 2), control: control)
    }
    path.addLine(to: offsets[offsets.count - 1])
  }

  private static func rounded(_ value: Double, places: Int) -> Double {
    let factor = pow(10, Double(places))
    return (value * factor).rounded() / factor
  }
}

// MARK: - States

/// SignaturePad's states, from the spec's States table. The focused state is
/// the surface's keyboard focus, which no prop reaches.
public struct SignaturePadStates: PMStates {
  public let member = "SignaturePad"

  public init() {}

  /// A signature as the pad records it, the web fixture's: a running line of
  /// loops, a stroke under it and a dot.
  private static let signature: [PMSignatureStroke] = [
    stroke([
      (0.28, 0.32, 0.5), (0.259, 0.366, 0.35), (0.249, 0.458, 0.24), (0.259, 0.574, 0.17),
      (0.292, 0.689, 0.12), (0.35, 0.783, 0.14), (0.426, 0.839, 0.23), (0.512, 0.85, 0.33),
      (0.597, 0.816, 0.41), (0.668, 0.747, 0.47), (0.72, 0.659, 0.52), (0.746, 0.57, 0.57),
      (0.75, 0.497, 0.63), (0.736, 0.455, 0.7), (0.713, 0.451, 0.77), (0.694, 0.484, 0.81),
      (0.689, 0.548, 0.82), (0.706, 0.629, 0.81), (0.746, 0.711, 0.8), (0.81, 0.777, 0.8),
      (0.89, 0.815, 0.8), (0.977, 0.818, 0.8), (1.059, 0.785, 0.8), (1.125, 0.725, 0.8),
      (1.17, 0.65, 0.8), (1.189, 0.576, 0.81), (1.187, 0.517, 0.83), (1.169, 0.487, 0.86),
      (1.147, 0.492, 0.89), (1.131, 0.529, 0.9), (1.131, 0.593, 0.89), (1.154, 0.67, 0.87),
      (1.202, 0.744, 0.85), (1.272, 0.8, 0.83), (1.355, 0.828, 0.81), (1.441, 0.822, 0.8),
      (1.519, 0.783, 0.78), (1.58, 0.72, 0.76), (1.618, 0.646, 0.75), (1.631, 0.577, 0.75),
      (1.623, 0.526, 0.76), (1.603, 0.506, 0.79), (1.581, 0.519, 0.81), (1.569, 0.565, 0.78),
      (1.575, 0.632, 0.7), (1.605, 0.709, 0.56), (1.66, 0.778, 0.39), (1.734, 0.827, 0.27),
      (1.819, 0.845, 0.19),
    ]),
    stroke([
      (0.2, 0.86, 0.5), (0.39, 0.835, 0.35), (0.58, 0.811, 0.28), (0.77, 0.789, 0.33),
      (0.96, 0.772, 0.4), (1.15, 0.76, 0.46), (1.34, 0.752, 0.5), (1.53, 0.75, 0.52),
      (1.72, 0.751, 0.49), (1.91, 0.754, 0.38), (2.1, 0.76, 0.27),
    ]),
    stroke([(1.93, 0.36, 0.5)]),
  ]

  private static func stroke(_ points: [(Double, Double, Double)]) -> PMSignatureStroke {
    PMSignatureStroke(points: points.map { PMSignaturePoint(x: $0.0, y: $0.1, weight: $0.2) })
  }

  private static let german = PMSignaturePadMessages(
    clear: "Löschen", undo: "Rückgängig", hint: "Hier unterschreiben",
    empty: "Nicht unterschrieben", signed: "Unterschrieben")

  public var entries: [PMStateEntry] {
    let pad = { (props: PMSignaturePadProps) in PMSignaturePad(props: props) }
    return [
      PMStateEntry(
        "empty — ready to sign", expect: ["size": "md", "signed": "", "contains": "Button"]
      ) {
        pad(PMSignaturePadProps(label: "Signature"))
      },
      PMStateEntry("signed — a signature drawn", expect: ["signed": "true"]) {
        pad(PMSignaturePadProps(label: "Signature", defaultValue: Self.signature))
      },
      PMStateEntry("small — the shape a dense form takes", expect: ["size": "sm"]) {
        pad(PMSignaturePadProps(label: "Signature", size: .sm))
      },
      PMStateEntry(
        "large — a pad handed to the person who signs", expect: ["size": "lg", "signed": "true"]
      ) {
        pad(PMSignaturePadProps(label: "Signature", defaultValue: Self.signature, size: .lg))
      },
      PMStateEntry("disabled", expect: ["disabled": "true", "signed": "true"]) {
        pad(PMSignaturePadProps(label: "Signature", defaultValue: Self.signature, disabled: true))
      },
      PMStateEntry(
        "read-only — a signature already given", expect: ["readonly": "true", "signed": "true"]
      ) {
        pad(PMSignaturePadProps(label: "Signature", defaultValue: Self.signature, readOnly: true))
      },
      PMStateEntry("invalid — still to sign", expect: ["invalid": "true", "signed": ""]) {
        pad(PMSignaturePadProps(label: "Signature", invalid: true))
      },
      PMStateEntry("localized — the words in German", expect: ["signed": ""]) {
        pad(PMSignaturePadProps(label: "Unterschrift", messages: Self.german))
      },
      PMStateEntry("in a FormField, in error", expect: ["invalid": "true"]) {
        // The context a FormField hands its control, so the entry's root is the pad.
        pad(PMSignaturePadProps(label: "Signature"))
          .environment(
            \.pmField,
            PMFieldContext(
              label: "Signature", hint: "Sign to accept the delivery.", required: false,
              invalid: true))
      },
    ]
  }
}
