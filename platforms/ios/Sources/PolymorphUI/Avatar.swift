// Avatar (`design/components/avatar.md`): a round mark for a person or a
// workspace: the image, else the initials, else the `user` glyph. Round at every
// geometry, as Switch's thumb is: both depict round things, and the geometry
// axis governs surfaces. The app's loader in the environment (`pmImageLoader`)
// is asked first, as Image asks it, for a picture the app holds itself, which
// is drawn at once. A `src` it does not hold is a URL, which `AsyncImage`
// loads: the image fades in over the initials already drawn, so a slow image
// never leaves a gap, and a URL that fails leaves the initials.
//
// The initials take one of five status families, picked by a hash of the name,
// so two people get two colours, the same on every screen and the same as on
// the web, without a hue outside the role table the contrast law checks. The
// glyph means there is no name (unassigned), a different fact from a missing
// picture. The circle keeps its size at every text size, so the initials grow
// with Dynamic Type only as far as the circle holds them, and then stay whole
// at the size that fits, never an ellipsis.
//
// A `status` draws the person's presence as a mark in the bottom corner of the
// avatar's box at the trailing edge, on the circle's edge: a third of the
// diameter, ringed in `bg.surface` so it keeps its contrast on any picture.
// The four states differ by shape as well as colour: online a filled disc in
// `success.solid`, away a disc in `warning.solid` whose leading half is filled
// and trailing half open inside its ring, busy a `danger.solid` disc crossed by
// a bar of the surface, a no-entry sign, and offline an open ring in
// `text.muted`. The mark sits over the circle unclipped; the picture and the
// fallback keep their round edge.
//
// Beside a visible name the avatar is hidden from assistive technology, which
// would hear the name twice; standing alone it is an image named by `label`.
// Initials are never read: they are a picture of a name, not the name. The
// status mark is a picture too, and its words (`messages`) carry it: standing
// alone they follow the name after a space ("Ada Lovelace Away"), and beside
// a visible name the avatar is no longer hidden but read as the words alone,
// because the status is something the name does not say.
//
// The web's `Avatar.Group` has no contract on iOS (the registry publishes no
// part for it), so it is not drawn here.

import PolymorphTokens
import SwiftUI

public struct PMAvatar: PMAvatarRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmImageLoader) private var loader
  private let props: PMAvatarProps

  public init(props: PMAvatarProps) {
    self.props = props
  }

  public var body: some View {
    let size = props.size ?? .md
    let space = theme.defaultDensity.space
    let diameter: CGFloat =
      switch size {
      case .sm: space.s6
      case .md: space.s7
      case .lg: space.s8
      }
    let step: PMTextStyle =
      switch size {
      case .sm: theme.text.xs
      case .md: theme.text.sm
      // Initials keep the body face at every size: `text.lg` is a heading step.
      case .lg: theme.text.lg.set(in: theme.fonts.body)
      }
    let initials = Self.initials(of: props.name)
    let tone = initials.isEmpty ? nil : Self.tone(of: props.name)
    let recipe = AvatarRecipe(tone: tone, colors: theme.colors)
    let motion = theme.defaultMotion
    let fade = motion.easing.enter.animation(duration: motion.duration.control)
    let attributes = [
      "size": size.rawValue, "fallback": initials.isEmpty ? "icon" : "initials",
      "tone": tone?.rawValue ?? "none",
    ].merging(props.status.map { ["status": $0.rawValue] } ?? [:]) { $1 }
    let words = props.status.map { Self.words($0, props.messages ?? PMStrings.avatarMessages) }

    let mark = ZStack {
      Circle().fill(recipe.fill.color)
      if initials.isEmpty {
        PMIconView(.user, size: size)
      } else {
        Text(initials)
          .pmTextStyle(step)
          .lineLimit(1)
          // Smaller rather than cut, inside the circle (above).
          .minimumScaleFactor(0.01)
      }
      if let src = props.src, !src.isEmpty, let held = loader?.image(src) {
        // The app holds the picture: it is there at once, so nothing fades in.
        held
          .resizable()
          .scaledToFill()
          .overlay { Circle().strokeBorder(theme.colors.borderSubtle.color, lineWidth: 1) }
      } else if let src = props.src, let url = URL(string: src) {
        AsyncImage(url: url, transaction: Transaction(animation: fade)) { phase in
          if let image = phase.image {
            image
              .resizable()
              .scaledToFill()
              .transition(.opacity)
              .overlay { Circle().strokeBorder(theme.colors.borderSubtle.color, lineWidth: 1) }
          }
        }
      }
    }
    .foregroundStyle(recipe.text.color)
    .frame(width: diameter, height: diameter)
    .clipShape(.circle)
    // Outside the clip, so the mark's ring reaches past the circle.
    .overlay(alignment: .bottomTrailing) {
      if let status = props.status {
        PMAvatarStatusMark(status: status, diameter: diameter)
      }
    }

    if let label = props.label {
      mark
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(words.map { "\(label) \($0)" } ?? label))
        .accessibilityAddTraits(.isImage)
        .pmMember("Avatar", attributes)
    } else if let words {
      // Beside a visible name: the status's words, which the name does not carry.
      mark
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(words))
        .pmMember("Avatar", attributes)
    } else {
      mark
        .accessibilityHidden(true)
        .pmMember("Avatar", attributes)
    }
  }

  /// The status's words, from `messages` or the English defaults.
  static func words(_ status: PMAvatarStatus, _ messages: PMAvatarMessages) -> String {
    switch status {
    case .online: messages.online
    case .away: messages.away
    case .busy: messages.busy
    case .offline: messages.offline
    }
  }

  /// Two letters, upper-cased: the first and last words' initials, or a single
  /// word's first two. A middle name is not a third initial.
  static func initials(of name: String) -> String {
    let words = name.split(whereSeparator: \.isWhitespace)
    guard let first = words.first, let last = words.last else { return "" }
    if words.count == 1 { return String(first.prefix(2)).uppercased() }
    return "\(first.prefix(1))\(last.prefix(1))".uppercased()
  }

  /// The five families a name can map to, in the web's order.
  enum Tone: String, CaseIterable {
    case accent, info, success, warning, danger
  }

  /// FNV-1a over the name's UTF-16 code units, as the web's `avatarTone`
  /// computes it, so a name has the same family on every platform.
  static func tone(of name: String) -> Tone {
    var hash: UInt32 = 2_166_136_261
    for unit in name.utf16 {
      hash ^= UInt32(unit)
      hash = hash &* 16_777_619
    }
    return Tone.allCases[Int(hash % UInt32(Tone.allCases.count))]
  }
}

/// The status mark: a third of the avatar's diameter, ringed in the surface
/// past its edge, drawn in the shape and the colour of its state. A picture of
/// the status, so it is never read itself.
private struct PMAvatarStatusMark: View {
  @Environment(\.pmTheme) private var theme
  let status: PMAvatarStatus
  let diameter: CGFloat

  var body: some View {
    let colors = theme.colors
    let side = diameter / PMRecipe.avatarStatusPart
    let ring = diameter / PMRecipe.avatarStatusRingPart
    let surface = colors.bgSurface.color

    ZStack {
      switch status {
      case .online:
        Circle().fill(colors.successSolid.color)
      case .away:
        // The leading half filled and the trailing half open, inside the ring.
        HStack(spacing: 0) {
          Rectangle().fill(colors.warningSolid.color)
          Rectangle().fill(surface)
        }
        .clipShape(.circle)
        .overlay { Circle().strokeBorder(colors.warningSolid.color, lineWidth: ring) }
      case .busy:
        Circle().fill(colors.dangerSolid.color)
        Rectangle()
          .fill(surface)
          .frame(
            width: side / PMRecipe.avatarBusyBarWidthPart,
            height: side / PMRecipe.avatarBusyBarHeightPart)
      case .offline:
        Circle().fill(surface)
          .overlay { Circle().strokeBorder(colors.textMuted.color, lineWidth: ring) }
      }
    }
    .frame(width: side, height: side)
    .background {
      Circle().fill(surface).padding(-PMRecipe.avatarStatusGap)
    }
    .accessibilityHidden(true)
  }
}

/// The fill and the text colour: a family's `subtle` and `text`, or the glyph
/// fallback's neutral wash and muted glyph.
private struct AvatarRecipe {
  let fill: PMDynamicColor
  let text: PMDynamicColor

  init(tone: PMAvatar.Tone?, colors c: PMColors) {
    switch tone {
    case nil: (fill, text) = (c.neutralSubtle, c.textMuted)
    case .accent: (fill, text) = (c.accentSubtle, c.accentText)
    case .info: (fill, text) = (c.infoSubtle, c.infoText)
    case .success: (fill, text) = (c.successSubtle, c.successText)
    case .warning: (fill, text) = (c.warningSubtle, c.warningText)
    case .danger: (fill, text) = (c.dangerSubtle, c.dangerText)
    }
  }
}

/// Avatar's states, from the spec: initials, a single word, the glyph, the
/// three sizes, an image (its initials show while it loads, or when it cannot),
/// the standalone mark with `label`, the four statuses standing alone, a status
/// at each size over a picture, and a status beside a visible name. The
/// avatars beside a name without a status are hidden from accessibility, which
/// `hidden` tells the harness; one with a status is read as its words. The
/// web's Avatar.Group, and its group of statuses, has no contract here.
public struct AvatarStates: PMStates {
  public let member = "Avatar"

  public init() {}

  private static let ada = "Ada Lovelace"
  private static let single = "Grace"
  private static let photo = "https://example.com/avatars/ada.png"
  private static let standalone = "Ada Lovelace, assignee"

  public var entries: [PMStateEntry] {
    let sizes = PMControlSize.allCases.map { size in
      PMStateEntry("size \(size.rawValue)", expect: ["hidden": "true"]) {
        PMAvatar(props: PMAvatarProps(name: Self.ada, size: size))
      }
    }
    return [
      PMStateEntry("initials", expect: ["hidden": "true"]) {
        PMAvatar(props: PMAvatarProps(name: Self.ada))
      },
      PMStateEntry("single word", expect: ["hidden": "true"]) {
        PMAvatar(props: PMAvatarProps(name: Self.single))
      },
      PMStateEntry("icon", expect: ["hidden": "true"]) {
        PMAvatar(props: PMAvatarProps(name: ""))
      },
      PMStateEntry("image", expect: ["hidden": "true"]) {
        PMAvatar(props: PMAvatarProps(name: Self.ada, src: Self.photo))
      },
    ] + sizes + [
      PMStateEntry(
        "standalone", expect: ["fallback": "initials", "size": "lg", "label": Self.standalone]
      ) {
        PMAvatar(props: PMAvatarProps(name: Self.ada, size: .lg, label: Self.standalone))
      }
    ] + statuses + pictures + [
      PMStateEntry(
        "a status beside a visible name — its words read, the mark not",
        expect: ["status": "away", "label": "Away"]
      ) {
        PMAvatarBesideName(name: Self.ada, status: .away)
      }
    ]
  }

  /// The four statuses, standing alone at `md`: the words follow the name.
  private var statuses: [PMStateEntry] {
    PMAvatarStatus.allCases.map { status in
      PMStateEntry(
        "status \(status.rawValue)",
        expect: [
          "status": status.rawValue, "size": "md",
          "label": "\(Self.ada) \(PMAvatar.words(status, PMStrings.avatarMessages))",
        ]
      ) {
        PMAvatar(props: PMAvatarProps(name: Self.ada, label: Self.ada, status: status))
      }
    }
  }

  /// A status at each size over a picture, beside a name: its words alone.
  private var pictures: [PMStateEntry] {
    zip(PMControlSize.allCases, [PMAvatarStatus.online, .busy, .offline]).map { size, status in
      PMStateEntry(
        "status \(status.rawValue) at \(size.rawValue), over a picture",
        expect: [
          "status": status.rawValue, "size": size.rawValue,
          "label": PMAvatar.words(status, PMStrings.avatarMessages),
        ]
      ) {
        PMAvatar(props: PMAvatarProps(name: Self.ada, src: Self.photo, size: size, status: status))
      }
    }
  }
}

/// An avatar with a status beside the visible name it belongs to, as an
/// assignee cell draws it.
private struct PMAvatarBesideName: View {
  @Environment(\.pmTheme) private var theme
  let name: String
  let status: PMAvatarStatus

  var body: some View {
    HStack(spacing: theme.defaultDensity.space.s3) {
      PMAvatar(props: PMAvatarProps(name: name, status: status))
      Text(name).pmTextStyle(theme.text.sm)
    }
  }
}
