// EmojiPicker (`design/components/emoji-picker.md`): a grid of emoji in
// categories, for answering with one. iOS has no emoji picker control, and the
// emoji keyboard opens on its emoji plane only where the person has added it,
// so the picker is a LazyVGrid of the table under a row of category buttons,
// in the sheet or the Popover its caller presents. It holds no value: a press
// on an emoji calls `onSelect` with the character, and closes nothing.
//
// Without `categories` it offers the engine's built-in table, generated into
// `Emoji.swift`, in eight categories named by `messages` (`PMStrings` by
// default); with them, the caller's, each named by its `label`, its tab
// showing its first emoji, an emoji listed twice drawn once. A category with
// no emoji is left out; with one left there is no row of tabs, and with none
// the picker draws nothing.
//
// A tab and an emoji are drawn as the recipe's `control-height-sm` square, the
// glyph at `text.md` on a tab and `text.lg` in the grid, at `radius.sm`: the
// shown tab on `selection.bg` inside a `selection.border` hairline, an emoji
// on `accent.subtle` under an iPad's pointer and `accent.subtle.active` while
// pressed, each change over the control duration. Each takes the hit target
// square around its drawn square, so the cells are a hit target apart. The
// grid is `PMRecipe.emojiPickerColumns` cells wide where its width holds that
// many hit targets, and as many as it holds where it does not, because eight
// 44-point cells are wider than a phone's sheet less its padding; the row of
// tabs scrolls sideways where it does not fit. The grid shows
// `PMRecipe.emojiPickerRows` rows and scrolls past them, the cut row saying
// it scrolls; a category change shows the next grid at once, from its top.
//
// The root is a group named by `label`. The row of tabs is a tab bar named by
// `messages.categories`, each tab a button named by its category, with the
// selected trait on the one shown. The shown category's name is the grid's
// heading. Each emoji is a button named by its character, which VoiceOver
// reads by the emoji's name in the reader's language. The glyphs keep their
// size under Dynamic Type, as the icons of a tab bar do, and the Large
// Content Viewer shows each; the heading grows with the reader's text size.
// The web's roving keys have no counterpart: a hardware keyboard moves
// between the buttons as the system's keyboard navigation does.

import PolymorphTokens
import SwiftUI

public struct PMEmojiPicker: PMEmojiPickerRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  @State private var shown: String?
  private let props: PMEmojiPickerProps

  public init(props: PMEmojiPickerProps) {
    self.props = props
  }

  public var body: some View {
    let words = props.messages ?? PMStrings.emojiPickerMessages
    let categories = Self.categories(props.categories, words: words)
    if let current = categories.first(where: { $0.id == shown }) ?? categories.first {
      let space = theme.defaultDensity.space
      VStack(alignment: .leading, spacing: space.s2) {
        if categories.count > 1 {
          tabs(categories, current: current, name: words.categories)
        }
        VStack(alignment: .leading, spacing: space.s1) {
          Text(current.label)
            .pmTextStyle(theme.text.xs)
            .foregroundStyle(theme.colors.textMuted.color)
            .padding(.horizontal, space.s2)
            .accessibilityAddTraits(.isHeader)
          grid(current)
        }
      }
      .accessibilityElement(children: .contain)
      .accessibilityLabel(Text(props.label))
      .pmMember(
        "EmojiPicker", ["category": current.id, "categories": String(categories.count)])
    }
  }

  /// The row of tabs over its rule, scrolling sideways where it does not fit.
  private func tabs(_ categories: [PMEmojiPickerCategory], current: PMEmojiPickerCategory, name: String)
    -> some View
  {
    let row = HStack(spacing: 0) {
      ForEach(categories, id: \.id) { category in
        let selected = category.id == current.id
        Button {
          shown = category.id
        } label: {
          Text(category.glyph).font(theme.text.md.font)
        }
        .buttonStyle(PMEmojiCellStyle(kind: .tab(selected: selected)))
        .accessibilityLabel(Text(category.label))
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityShowsLargeContentViewer()
      }
    }
    return ViewThatFits(in: .horizontal) {
      row
      if scrolls {
        ScrollView(.horizontal) { row }.scrollIndicators(.hidden)
      } else {
        PMScrollAtRest { row }.clipped()
      }
    }
    // The rule spans the picker, however few tabs there are.
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.bottom, theme.defaultDensity.space.s2)
    .background(alignment: .bottom) { PMRule(theme.colors.borderSubtle) }
    .accessibilityElement(children: .contain)
    .accessibilityAddTraits(.isTabBar)
    .accessibilityLabel(Text(name))
  }

  /// The shown category's emoji, in rows its window holds, scrolling past
  /// `PMRecipe.emojiPickerRows` of them.
  private func grid(_ category: PMEmojiPickerCategory) -> some View {
    let pitch = max(theme.defaultDensity.controlHeight.sm, theme.defaultDensity.hitTarget)
    let cells = LazyVGrid(
      columns: [GridItem(.adaptive(minimum: pitch, maximum: pitch), spacing: 0)], spacing: 0
    ) {
      ForEach(category.emojis, id: \.self) { emoji in
        Button {
          props.onSelect?(emoji)
        } label: {
          Text(emoji).font(theme.text.lg.font)
        }
        .buttonStyle(PMEmojiCellStyle(kind: .emoji))
        .accessibilityShowsLargeContentViewer()
      }
    }
    return PMEmojiWindow(
      count: category.emojis.count, pitch: pitch, columns: PMRecipe.emojiPickerColumns,
      rows: PMRecipe.emojiPickerRows
    ) {
      if scrolls {
        ScrollView(.vertical) { cells }
          .scrollBounceBehavior(.basedOnSize)
          // A category change opens its grid at the top.
          .id(category.id)
      } else {
        cells
      }
    }
    .clipped()
    .accessibilityElement(children: .contain)
  }

  /// The categories shown: the caller's, or the built-in table named by
  /// `words`; an emoji listed twice in one category is drawn once, and a
  /// category with no emoji is left out.
  static func categories(_ given: [PMEmojiCategory]?, words: PMEmojiPickerMessages)
    -> [PMEmojiPickerCategory]
  {
    guard let given else {
      let names = [
        "smileys": words.smileys, "people": words.people, "animals": words.animals,
        "food": words.food, "travel": words.travel, "activities": words.activities,
        "objects": words.objects, "symbols": words.symbols,
      ]
      return PMEmojiTable.categories.map { entry in
        PMEmojiPickerCategory(
          id: entry.id, label: names[entry.id] ?? entry.id, glyph: entry.glyph,
          emojis: entry.emojis)
      }
    }
    return given.compactMap { category in
      var seen = Set<String>()
      let emojis = category.emojis.filter { seen.insert($0).inserted }
      guard let glyph = emojis.first else { return nil }
      return PMEmojiPickerCategory(
        id: category.id, label: category.label, glyph: glyph, emojis: emojis)
    }
  }
}

/// A category as the picker draws it: its tab shows `glyph`.
struct PMEmojiPickerCategory {
  let id: String
  let label: String
  let glyph: String
  let emojis: [String]
}

/// The grid's window: as many cells to a row as its width holds, at most
/// `columns`, each `pitch` square, and as tall as its rows up to `rows` of
/// them. Its one child, the grid or the scroll view around it, is placed in
/// that size.
private struct PMEmojiWindow: Layout {
  let count: Int
  let pitch: CGFloat
  let columns: Int
  let rows: CGFloat

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let width = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let fits = width.map { Int(($0 / pitch).rounded(.down)) } ?? columns
    let across = min(columns, max(1, fits))
    let lines = (count + across - 1) / across
    return CGSize(width: CGFloat(across) * pitch, height: min(CGFloat(lines), rows) * pitch)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    subviews.first?.place(
      at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(bounds.size))
  }
}

/// A tab or an emoji: the recipe's square, in the hit target square.
private struct PMEmojiCellStyle: ButtonStyle {
  enum Kind: Equatable {
    case tab(selected: Bool)
    case emoji
  }

  let kind: Kind

  func makeBody(configuration: Configuration) -> some View {
    PMEmojiCell(kind: kind, pressed: configuration.isPressed) { configuration.label }
  }
}

private struct PMEmojiCell<Label: View>: View {
  @Environment(\.pmTheme) private var theme
  @State private var hovering = false
  let kind: PMEmojiCellStyle.Kind
  let pressed: Bool
  @ViewBuilder let label: () -> Label

  var body: some View {
    let colors = theme.colors
    let side = theme.defaultDensity.controlHeight.sm
    let shape = RoundedRectangle(cornerRadius: theme.radius.sm)
    let motion = theme.defaultMotion
    let selected = kind == .tab(selected: true)
    label()
      // The glyph keeps the token's size; the Large Content Viewer shows it larger.
      .dynamicTypeSize(...DynamicTypeSize.large)
      .frame(width: side, height: side)
      .background { shape.fill(fill?.color ?? .clear) }
      .overlay {
        shape.strokeBorder(selected ? colors.selectionBorder.color : .clear, lineWidth: PMRule.thickness)
      }
      .animation(
        motion.easing.standard.animation(duration: motion.duration.control),
        value: [hovering, pressed])
      .onHover { hovering = $0 }
      .pmHitTarget()
  }

  /// The fill: pressed on an emoji, the selection on the shown tab, the
  /// accent wash under the pointer, else none.
  private var fill: PMDynamicColor? {
    let colors = theme.colors
    switch kind {
    case .emoji:
      if pressed { return colors.accentSubtleActive }
      return hovering ? colors.accentSubtle : nil
    case .tab(let selected):
      if selected { return hovering ? colors.selectionBgHover : colors.selectionBg }
      return hovering ? colors.accentSubtle : nil
    }
  }
}

/// EmojiPicker's states, from the spec's States table. The root carries the
/// category shown and how many there are.
public struct EmojiPickerStates: PMStates {
  public let member = "EmojiPicker"

  public init() {}

  /// A product's short list: one group, so no row of categories.
  private static let quick = [
    PMEmojiCategory(
      id: "quick", label: "Quick reactions",
      emojis: ["👍", "❤️", "😂", "🎉", "😮", "😢", "🙏", "👀"])
  ]

  /// A product's own groups.
  private static let groups = [
    PMEmojiCategory(id: "status", label: "Status", emojis: ["✅", "🚧", "⏳", "❌", "🔥", "🚀"]),
    PMEmojiCategory(
      id: "feelings", label: "Feelings",
      emojis: ["👍", "👎", "❤️", "😂", "😮", "😢", "🙏", "👀", "💯"]),
  ]

  /// German words.
  private static let german = PMEmojiPickerMessages(
    categories: "Emoji-Kategorien", smileys: "Smileys und Emotionen",
    people: "Menschen und Körper", animals: "Tiere und Natur", food: "Essen und Trinken",
    travel: "Reisen und Orte", activities: "Aktivitäten", objects: "Objekte",
    symbols: "Symbole und Flaggen")

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "every emoji — the built-in table in eight categories",
        expect: ["label": "Choose an emoji", "categories": "8", "category": "smileys"]
      ) {
        PMEmojiPicker(props: PMEmojiPickerProps(label: "Choose an emoji", onSelect: { _ in }))
      },
      PMStateEntry(
        "a product's short list — one group, no categories",
        expect: ["categories": "1", "category": "quick"]
      ) {
        PMEmojiPicker(
          props: PMEmojiPickerProps(
            label: "Choose a reaction", onSelect: { _ in }, categories: Self.quick))
      },
      PMStateEntry("a product's own groups", expect: ["categories": "2", "category": "status"]) {
        PMEmojiPicker(
          props: PMEmojiPickerProps(
            label: "Choose a status", onSelect: { _ in }, categories: Self.groups))
      },
      PMStateEntry(
        "messages — the words in German",
        expect: ["label": "Emoji auswählen", "categories": "8"]
      ) {
        PMEmojiPicker(
          props: PMEmojiPickerProps(
            label: "Emoji auswählen", onSelect: { _ in }, messages: Self.german))
      },
      PMStateEntry("empty — no emoji to offer", expect: ["hidden": "true", "renders": "nothing"]) {
        PMEmojiPicker(
          props: PMEmojiPickerProps(label: "Choose an emoji", onSelect: { _ in }, categories: []))
      },
    ]
  }
}
