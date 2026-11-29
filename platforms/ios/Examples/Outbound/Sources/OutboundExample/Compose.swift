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
      props: .init(children: AnyView(Text(verbatim: words)), lines: lines, size: size, tone: tone))
  }

  /// Text that holds a member which is a word, such as a RelativeTime.
  static func text(
    tone: PMTextTone? = nil, size: PMTextSize? = nil, @ViewBuilder _ content: () -> some View
  ) -> PMText {
    PMText(props: .init(children: AnyView(content()), size: size, tone: tone))
  }

  static func heading(_ words: String, level: PMHeadingLevel = .level2) -> PMHeading {
    PMHeading(props: .init(children: words, level: level))
  }

  /// A column of members.
  static func stack(
    gap: PMSpaceStep = .s4, align: PMStackAlign? = nil, @ViewBuilder _ content: () -> some View
  ) -> PMStack {
    PMStack(props: .init(align: align, children: AnyView(content()), gap: gap))
  }

  /// A row of members.
  static func inline(
    gap: PMSpaceStep = .s3, align: PMInlineAlign? = .center, justify: PMInlineJustify? = nil,
    wrap: Bool? = true, @ViewBuilder _ content: () -> some View
  ) -> PMInline {
    PMInline(
      props: .init(
        align: align, children: AnyView(content()), gap: gap, justify: justify, wrap: wrap))
  }

  static func card(title: String? = nil, @ViewBuilder _ content: () -> some View) -> PMCard {
    PMCard(props: .init(children: AnyView(content()), title: title))
  }

  static func field(
    _ label: String, id: String? = nil, @ViewBuilder _ control: () -> some View
  ) -> PMFormField {
    PMFormField(props: .init(children: AnyView(control()), id: id, label: label))
  }
}

extension PMStack {
  /// The page's insets, for a screen composed from the layout members and
  /// not from a page archetype.
  @MainActor
  func padded() -> some View {
    PMStack(props: .init(children: AnyView(self), px: .s6, py: .s5))
  }
}
