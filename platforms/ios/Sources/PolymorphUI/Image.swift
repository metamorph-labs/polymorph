// Image (`design/components/image.md`): a read-only picture, such as a
// photograph, a brand mark, artwork or a preview. It is not Avatar, a round
// identity mark, not ImageEditor, which crops, and not Icon, which draws a role.
//
// The app's loader in the environment (`pmImageLoader`) is asked first, for a
// picture the app holds itself, such as one in its asset catalog; a `src` it
// does not hold is a URL, which SwiftUI's `AsyncImage` loads, as Avatar's
// does. `width` and
// `height` are the picture's size in points and `aspectRatio` a frame's ratio.
// With either, the member holds the box before the picture arrives: the given
// width at most and never wider than the room offered, at the ratio. With
// neither, it reserves nothing and then draws the picture at its own size, or
// at the width offered when that is less. `fit` shows all of the picture in
// the box or fills the box and crops; the picture is never stretched.
//
// While the picture loads the box is the `bg.subtle` fill, still, as the
// platform's own image views draw a still placeholder. When it cannot load,
// or `src` is empty or no URL, the box is the same fill with the `error` glyph
// in `text.muted`; with no box given, that fallback is `space.8` square.
//
// A picture with an `alt` is one image named by it, in every state, so the
// name is the same before and after a failure. An empty `alt` declares the
// picture decorative and hides it from assistive technology.
//
// With `onClick`, or as a Lightbox's or a Dialog's trigger (`pmTriggerAction`,
// which Button reads too), the picture is a button: one element named by
// `alt` with the button trait, at least the density's `hitTarget`, that runs
// `onClick` and then the overlay's opening action, as Button runs them. It
// draws no pressed fill, because the picture's own colours are the content.
//
// Not honoured, because the platform has no counterpart: `loading` (a view
// loads its picture when it appears, which a lazy stack already delays),
// `crossOrigin` (a request from an app has no origin to cross) and
// `referrerPolicy` (the request carries no referrer).

import PolymorphTokens
import SwiftUI

public struct PMImage: PMImageRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmImageFitsHeight) private var fitsHeight
  @Environment(\.pmImageLoader) private var loader
  @Environment(\.pmTriggerAction) private var triggerAction
  private let props: PMImageProps

  public init(props: PMImageProps) {
    self.props = props
  }

  public var body: some View {
    if !props.src.isEmpty, let picture = loader?.image(props.src) {
      // The app holds the picture: it is there at once.
      framed(.loaded, picture)
    } else if let url = props.src.isEmpty ? nil : URL(string: props.src) {
      AsyncImage(url: url) { phase in
        switch phase {
        case .success(let picture): framed(.loaded, picture)
        case .failure: framed(.failed, nil)
        default: framed(.loading, nil)
        }
      }
    } else {
      // Nothing to request, so nothing is tried: the fallback from the start.
      framed(.failed, nil)
    }
  }

  /// Where the request stands. A loaded picture is the rest state and names
  /// no state on the root, as on the web.
  private enum Outcome: String {
    case loading, loaded, failed
  }

  /// `width` and `height`, when both are given and above zero. One alone gives
  /// no ratio and is ignored.
  private var natural: CGSize? {
    guard let width = props.width, let height = props.height, width > 0, height > 0 else {
      return nil
    }
    return CGSize(width: width, height: height)
  }

  /// The box's ratio: `aspectRatio`, else that of `width` and `height`, else none.
  private var ratio: CGFloat? {
    if let ratio = props.aspectRatio, ratio > 0 { return ratio }
    return natural.map { $0.width / $0.height }
  }

  /// What a press runs: `onClick`, then an overlay's opening action. None
  /// without either, and the picture takes no press.
  private var press: (@MainActor () -> Void)? {
    let onClick = props.onClick
    let trigger = triggerAction
    guard onClick != nil || trigger != nil else { return nil }
    return {
      onClick?()
      trigger?()
    }
  }

  private func attributes(_ outcome: Outcome) -> [String: String] {
    var attributes = ["fit": (props.fit ?? .contain).rawValue]
    if press != nil { attributes["pressable"] = "true" }
    if outcome != .loaded { attributes["state"] = outcome.rawValue }
    if ratio != nil { attributes["sized"] = "true" }
    return attributes
  }

  /// The member in one state, named or hidden by its `alt`.
  @ViewBuilder
  private func framed(_ outcome: Outcome, _ picture: Image?) -> some View {
    let box = Group {
      if let ratio {
        // The clear box holds the size; what the state draws fills it, and a
        // picture that covers is cut at its edges. The box is also the shape
        // accessibility frames: without it, the frame is the uncut picture's,
        // which reaches past the box and can reach past the screen.
        PMImageBox(ratio: ratio, width: natural?.width) { Color.clear }
          .overlay { filling(outcome, picture) }
          .clipped()
          .contentShape(.accessibility, Rectangle())
      } else {
        unsized(outcome, picture)
      }
    }
    if let press {
      Button(action: press) { box }
        .buttonStyle(PMImagePress())
        .pmHitTarget()
        .accessibilityLabel(Text(props.alt))
        .accessibilityAddTraits(.isImage)
        .pmMember("Image", attributes(outcome))
    } else if props.alt.isEmpty {
      box
        .accessibilityHidden(true)
        .pmMember("Image", attributes(outcome))
    } else {
      box
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(props.alt))
        .accessibilityAddTraits(.isImage)
        .pmMember("Image", attributes(outcome))
    }
  }

  /// What fills a held box: the placeholder, the picture or the fallback.
  @ViewBuilder
  private func filling(_ outcome: Outcome, _ picture: Image?) -> some View {
    if let picture {
      picture
        .resizable()
        .aspectRatio(contentMode: props.fit == .cover ? .fill : .fit)
    } else if outcome == .failed {
      fallback
    } else {
      theme.colors.bgSubtle.color
    }
  }

  /// With no box given: nothing while the picture loads, the picture at its
  /// own size once it has, and a fallback with a size of its own.
  @ViewBuilder
  private func unsized(_ outcome: Outcome, _ picture: Image?) -> some View {
    let space = theme.defaultDensity.space
    if let picture {
      PMImageNaturalSize(fitsHeight: fitsHeight) {
        picture.resizable().aspectRatio(contentMode: .fit)
      }
    } else if outcome == .failed {
      fallback.frame(width: space.s8, height: space.s8)
    } else {
      Color.clear.frame(width: 0, height: 0)
    }
  }

  private var fallback: some View {
    ZStack {
      theme.colors.bgSubtle.color
      PMIconView(.error)
    }
    .foregroundStyle(theme.colors.textMuted.color)
  }
}

/// A held box at `ratio`: `width` wide, or the width offered when that is
/// less, and with no width given the width offered; no taller than the height
/// offered either, its width shrinking with it. Where nothing is offered, as
/// under `fixedSize`, the box is `width` wide, so a picture with a size keeps
/// it as a List item's leading mark. `Color.clear` with `frame(maxWidth:)`
/// gives no ideal width, and would be drawn at its own placeholder size.
private struct PMImageBox: Layout {
  let ratio: CGFloat
  let width: CGFloat?

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    var across: CGFloat
    switch (proposal.width, width) {
    case (let offered?, let own?): across = min(offered, own)
    case (nil, let own?): across = own
    case (let offered?, nil): across = offered
    case (nil, nil):
      // Neither a size nor a width: as wide as the height offered allows, or
      // the placeholder size SwiftUI gives a view with none of its own.
      across = proposal.height.map { $0 * ratio } ?? 10
    }
    if let height = proposal.height, across / ratio > height { across = height * ratio }
    return CGSize(width: across, height: across / ratio)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    for subview in subviews {
      subview.place(at: bounds.origin, proposal: ProposedViewSize(bounds.size))
    }
  }
}

/// Its content at its ideal width, or the width offered when that is less, at
/// the height its ratio gives: the web's `max-inline-size: 100%` with
/// `block-size: auto`. With `fitsHeight` it is no taller than the height
/// offered either, its width shrinking with it: Lightbox's bound on both axes.
private struct PMImageNaturalSize: Layout {
  var fitsHeight = false

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    guard let content = subviews.first else { return .zero }
    let ideal = content.sizeThatFits(.unspecified)
    guard ideal.width > 0, ideal.height > 0 else { return .zero }
    var width = proposal.width.map { min($0, ideal.width) } ?? ideal.width
    if fitsHeight, let height = proposal.height, ideal.height * width / ideal.width > height {
      width = height * ideal.width / ideal.height
    }
    return CGSize(width: width, height: ideal.height * width / ideal.width)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    subviews.first?.place(
      at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(bounds.size))
  }
}

/// A picture's press draws nothing of its own: the picture's colours are the
/// content.
private struct PMImagePress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
  }
}

private struct PMImageFitsHeightKey: EnvironmentKey {
  static let defaultValue = false
}

extension EnvironmentValues {
  /// Whether a picture with no size given is fitted inside the height offered
  /// as well as the width, as Lightbox fits each picture inside the window
  /// (the web's `max-block-size` on Lightbox's picture). Off, it is as tall as
  /// its width gives.
  var pmImageFitsHeight: Bool {
    get { self[PMImageFitsHeightKey.self] }
    set { self[PMImageFitsHeightKey.self] = newValue }
  }
}

/// Image's states, from the spec's States table. A picture's state when the
/// harness reads it depends on how far its request has come, so only the
/// entries with an empty `src`, which are failed from the start, promise one.
/// The spec's entry with no size given is not here: it draws nothing until its
/// picture arrives, and the harness renders an entry once. The decorative
/// entries are hidden from accessibility, which `hidden` tells the harness.
public struct ImageStates: PMStates {
  public let member = "Image"

  public init() {}

  private static let alt = "A harbour at dusk"

  /// A 160 by 100 picture as a data URL, so no entry waits on the network.
  private static let picture =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAABkCAIAAACO1KzYAAAAsklEQVR42u3RQQ0AAAjEsHOE"
    + "D6zg/48NQppMwZrq0eNiAWABFmABFmABFmDAAizAAizAAizAgAVYgAVYgAVYgAUYsAALsAALsAALMGABFmABFmABFmDA"
    + "AizAAizAAizAAgxYgAVYgAVYgAUYsAALsAALsAALMGAXAAuwAAuwAAuwAAMWYAEWYAEWYAEGLMACLMACLMACLMCABViA"
    + "BViABViAAQuwAAuwAAuwAAMWYAHWvRZDr606XF3XhAAAAABJRU5ErkJggg=="

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "a picture at its own size", expect: ["fit": "contain", "sized": "true", "label": Self.alt]
      ) {
        PMImage(props: PMImageProps(src: Self.picture, alt: Self.alt, width: 160, height: 100))
      },
      PMStateEntry(
        "a picture that takes a press",
        expect: ["pressable": "true", "sized": "true", "label": Self.alt]
      ) {
        PMImage(
          props: PMImageProps(
            src: Self.picture, alt: Self.alt, aspectRatio: 1.6, fit: .cover, onClick: {}))
      },
      PMStateEntry("decorative", expect: ["hidden": "true"]) {
        PMImage(props: PMImageProps(src: Self.picture, alt: "", width: 160, height: 100))
      },
      PMStateEntry("contained", expect: ["fit": "contain", "sized": "true"]) {
        PMImage(
          props: PMImageProps(
            src: Self.picture, alt: Self.alt, width: 160, height: 100, aspectRatio: 1))
      },
      PMStateEntry("cover", expect: ["fit": "cover", "sized": "true"]) {
        PMImage(
          props: PMImageProps(
            src: Self.picture, alt: Self.alt, width: 160, height: 100, aspectRatio: 1,
            fit: .cover))
      },
      PMStateEntry("a frame that takes its container", expect: ["sized": "true"]) {
        PMImage(props: PMImageProps(src: Self.picture, alt: Self.alt, aspectRatio: 2))
      },
      PMStateEntry(
        "failed — a meaningful image",
        expect: ["state": "failed", "sized": "true", "label": Self.alt]
      ) {
        PMImage(props: PMImageProps(src: "", alt: Self.alt, width: 160, height: 100))
      },
      PMStateEntry("failed — a decorative image", expect: ["hidden": "true"]) {
        PMImage(props: PMImageProps(src: "", alt: "", width: 160, height: 100))
      },
      PMStateEntry(
        "failed with no size given", expect: ["state": "failed", "sized": "", "label": Self.alt]
      ) {
        PMImage(props: PMImageProps(src: "", alt: Self.alt))
      },
    ]
  }
}
