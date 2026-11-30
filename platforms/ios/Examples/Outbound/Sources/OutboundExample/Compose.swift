// Short forms for the members the hand-written screens compose most. A member
// takes its props as one value and its children as an `AnyView`, which reads
// well in an emitted file and is long by hand; these write the same calls.

import PolymorphUI
import SwiftUI

@MainActor
enum UI {
  /// A paragraph of text.
  static func text(
    _ words: String, tone: PMTextTone? = nil, size: PMTextSize? = nil, lines: Double? = nil
  ) -> PMText {
    PMText(
      props: .init(size: size, tone: tone, lines: lines, children: AnyView(Text(verbatim: words))))
  }

  /// Text that holds a member which is a word, such as a RelativeTime.
  static func text(
    tone: PMTextTone? = nil, size: PMTextSize? = nil, @ViewBuilder _ content: () -> some View
  ) -> PMText {
    PMText(props: .init(size: size, tone: tone, children: AnyView(content())))
  }

  static func heading(_ words: String, level: PMHeadingLevel = .level2) -> PMHeading {
    PMHeading(props: .init(level: level, children: words))
  }

  /// A column of members.
  static func stack(
    gap: PMSpaceStep = .s4, align: PMStackAlign? = nil, @ViewBuilder _ content: () -> some View
  ) -> PMStack {
    PMStack(props: .init(gap: gap, align: align, children: AnyView(content())))
  }

  /// A row of members.
  static func inline(
    gap: PMSpaceStep = .s3, align: PMInlineAlign? = .center, justify: PMInlineJustify? = nil,
    wrap: Bool? = true, @ViewBuilder _ content: () -> some View
  ) -> PMInline {
    PMInline(
      props: .init(
        gap: gap, align: align, justify: justify, wrap: wrap, children: AnyView(content())))
  }

  static func card(title: String? = nil, @ViewBuilder _ content: () -> some View) -> PMCard {
    PMCard(props: .init(title: title, children: AnyView(content())))
  }

  static func field(
    _ label: String, id: String? = nil, @ViewBuilder _ control: () -> some View
  ) -> PMFormField {
    PMFormField(props: .init(label: label, id: id, children: AnyView(control())))
  }
}

extension PMStack {
  /// The page's insets, for a screen composed from the layout members and
  /// not from a page archetype.
  @MainActor
  func padded() -> some View {
    PMStack(props: .init(px: .s6, py: .s5, children: AnyView(self)))
  }
}
