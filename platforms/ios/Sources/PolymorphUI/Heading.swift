// Heading (`design/components/heading.md`): a section heading at level 2, 3 or
// 4. Never level 1: PageHeader owns the page's title, so the type cannot ask for
// another. Level 2 is `text.xl`, level 3 `text.lg`; level 4 is `text.md` at the
// `text.xl` weight, because below `text.lg` the sizes are body sizes and weight
// marks the level, and in `text.xl`'s face, so every level is in the heading
// slot's face. No margins: the Stack around it owns the rhythm. `size` draws the
// step of the level it names, whatever the level: the level is the heading's
// place in the outline, and the size is what fits where it is drawn.
//
// On iOS a heading is a header trait with its level, so VoiceOver's headings
// rotor lists it at the level the web's `<h2>`–`<h4>` give.

import PolymorphTokens
import SwiftUI

public struct PMHeading: PMHeadingRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMHeadingProps

  public init(props: PMHeadingProps) {
    self.props = props
  }

  public var body: some View {
    let level = props.level ?? .level2
    var attributes = ["level": String(level.rawValue)]
    if let size = props.size { attributes["size"] = size.rawValue }

    return Text(props.children)
      .pmTextStyle(Self.style(props.size.map(Self.level) ?? level, in: theme))
      .foregroundStyle(theme.colors.textPrimary.color)
      .multilineTextAlignment(.leading)
      .fixedSize(horizontal: false, vertical: true)
      .accessibilityAddTraits(.isHeader)
      .accessibilityHeading(Self.heading(level))
      .pmMember("Heading", attributes)
  }

  /// The level whose step a size names: `xl` is level 2's, `lg` level 3's, `md` level 4's.
  static func level(_ size: PMHeadingSize) -> PMHeadingLevel {
    switch size {
    case .xl: .level2
    case .lg: .level3
    case .md: .level4
    }
  }

  /// A level's type step. RichTextContent reads it for a heading it draws
  /// itself, one whose words carry a highlight, which a string cannot.
  static func style(_ level: PMHeadingLevel, in theme: PMTheme) -> PMTextStyle {
    switch level {
    case .level2: theme.text.xl
    case .level3: theme.text.lg
    case .level4: theme.text.md.heading(like: theme.text.xl)
    }
  }

  /// A level as VoiceOver's headings rotor lists it.
  static func heading(_ level: PMHeadingLevel) -> AccessibilityHeadingLevel {
    switch level {
    case .level2: .h2
    case .level3: .h3
    case .level4: .h4
    }
  }
}

extension PMTextStyle {
  /// This step with another step's weight: the type scale owns both values, so
  /// a weight that marks a level is still one the scale decided.
  func weighted(like other: PMTextStyle) -> PMTextStyle {
    PMTextStyle(
      size: size, lineHeight: lineHeight, wght: other.wght, tracking: tracking, family: family,
      fallback: fallback, italic: italic, opsz: opsz)
  }

  /// This step drawn as a heading: another step's weight and its face. A
  /// heading at a body size (level 4) borrows both from `text.xl`, so every
  /// heading is in the heading slot's face.
  func heading(like other: PMTextStyle) -> PMTextStyle {
    PMTextStyle(
      size: size, lineHeight: lineHeight, wght: other.wght, tracking: tracking,
      family: other.family, fallback: other.fallback, italic: italic, opsz: opsz)
  }
}

/// Heading's states, from the spec's States table: one entry per level.
public struct HeadingStates: PMStates {
  public let member = "Heading"

  public init() {}

  private static let section = "Members"
  private static let subsection = "Invited"
  private static let subSubsection = "By email"

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("section heading", expect: ["level": "2", "label": Self.section]) {
        PMHeading(props: PMHeadingProps(children: Self.section))
      },
      PMStateEntry("subsection", expect: ["level": "3", "label": Self.subsection]) {
        PMHeading(props: PMHeadingProps(level: .level3, children: Self.subsection))
      },
      PMStateEntry("sub-subsection", expect: ["level": "4", "label": Self.subSubsection]) {
        PMHeading(props: PMHeadingProps(level: .level4, children: Self.subSubsection))
      },
      PMStateEntry(
        "a size apart from the level", expect: ["level": "2", "size": "md", "label": Self.section]
      ) {
        PMHeading(props: PMHeadingProps(size: .md, children: Self.section))
      },
    ]
  }
}
