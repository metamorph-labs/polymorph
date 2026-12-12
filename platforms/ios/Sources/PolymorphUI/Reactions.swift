// Reactions (`design/components/reactions.md`): the reactions under a message
// or a comment. A wrapping row of toggle buttons, one pill per emoji with how
// many reacted, the reader's own pressed, and at its end the add Button, which
// opens an EmojiPicker in a Popover: a sheet on iPhone, anchored on iPad. The
// app keeps the counts: a press on a pill calls `onToggle` with its emoji, and
// a choice in the picker closes it and calls `onToggle` unless the reader
// already reacted with that emoji, so the picker adds and never takes away.
// A reaction whose count is not above zero is not drawn, and only the first
// of two with one emoji is.
//
// A pill is the recipe's: the emoji at `text.md` and its count in `text.sm`
// with tabular figures, `space-2` apart, `space-3` across, the small control
// height tall, on `bg.subtle` in `text.secondary` at `radius.pill`. The
// reader's own takes `accent.subtle`, `accent.text` and an `accent.bg`
// hairline, so it differs by an edge as well as by colour. Under a system that
// fills a chip that is on solid (`theme.chipOn`), the reader's own is
// `accent.bg` with its count in `accent.contrast`, a hairline of
// `accent.contrast` inside its `accent.bg` edge, and the accent's own hover
// and press steps; a disabled one keeps the wash. Under an iPad's
// pointer a pill draws a `border.strong` hairline, or a reacted one deepens to
// `accent.subtle.hover`; a press is `accent.subtle.active`; each change takes
// the control duration. A disabled pill's count is `text.disabled` and its
// emoji grey at `PMRecipe.reactionsEmojiDisabledOpacity`, a reacted one
// keeping its edge. Each pill and the add Button take the hit target's height
// in the row, so the lines of a wrapped row are a hit target apart and the
// pills `space-2` apart along a line.
//
// The row is a group named by `label`. A pill is a toggle button named by
// `messages.reaction` ("3 people reacted with 👍, including you"), selected
// where the reader reacted; a press first commits the field being edited
// (`PMEditing`), as Button's does. Touch has no hover, so who reacted
// (`messages.names`, "Ana, Ben, and 3 others") is the one line of a context
// menu a long press on the pill opens, and the pill's hint for VoiceOver.
// Without `onToggle` the row is shown: each pill is an image named by its
// sentence, there is no add Button, and a row with nothing to show draws
// nothing. `disabled` disables every pill and the add Button.

import PolymorphTokens
import SwiftUI

public struct PMReactions: PMReactionsRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.locale) private var locale
  @State private var open = false
  private let props: PMReactionsProps

  public init(props: PMReactionsProps) {
    self.props = props
  }

  public var body: some View {
    let interactive = props.onToggle != nil
    let disabled = props.disabled ?? false
    let pills = self.pills
    if interactive || !pills.isEmpty {
      PMFlowLayout(spacing: theme.defaultDensity.space.s2, lineSpacing: 0) {
        ForEach(pills, id: \.emoji) { pill in
          if interactive {
            pressable(pill, disabled: disabled)
          } else {
            PMReactionPill(pill: pill, reacted: pill.reacted, disabled: false)
              .accessibilityElement(children: .ignore)
              .accessibilityLabel(Text(pill.name))
              .accessibilityAddTraits(.isImage)
              .pmHitTarget()
          }
        }
        if interactive {
          add(disabled: disabled)
        }
      }
      .accessibilityElement(children: .contain)
      .accessibilityLabel(Text(props.label))
      .pmMember("Reactions", attributes(pills, interactive: interactive, disabled: disabled))
    }
  }

  /// A pill that takes a press: a toggle button, with who reacted in its
  /// context menu.
  @ViewBuilder
  private func pressable(_ pill: PMReactionsPill, disabled: Bool) -> some View {
    let button = Button {
      PMEditing.commit()
      props.onToggle?(pill.emoji)
    } label: {
      EmptyView()
    }
    .buttonStyle(PMReactionPillStyle(pill: pill))
    .disabled(disabled)
    .accessibilityLabel(Text(pill.name))
    .accessibilityAddTraits(pill.reacted ? [.isToggle, .isSelected] : .isToggle)
    if let tip = pill.tip, !disabled {
      button
        .accessibilityHint(Text(tip))
        .contextMenu { Text(tip) }
    } else {
      button
    }
  }

  /// The add Button and the Popover it opens, holding the picker.
  private func add(disabled: Bool) -> some View {
    let words = props.messages
    let name = words?.add ?? PMStrings.reactionsAdd
    let picker = words.map { words in
      PMEmojiPickerMessages(
        categories: words.categories, smileys: words.smileys, people: words.people,
        animals: words.animals, food: words.food, travel: words.travel,
        activities: words.activities, objects: words.objects, symbols: words.symbols)
    }
    return PMPopover(
      props: PMPopoverProps(
        trigger: PMContent(
          PMButton(
            props: PMButtonProps(
              label: name, appearance: .ghostNeutral, size: .sm, icon: .add, iconOnly: true,
              disabled: disabled, expanded: open))),
        label: name, open: open, onOpenChange: { open = $0 },
        children: PMContent(
          PMEmojiPicker(
            props: PMEmojiPickerProps(
              label: name, onSelect: { emoji in choose(emoji) }, messages: picker)))))
  }

  /// A choice in the picker: the Popover closes, and the emoji is reported
  /// unless the reader already reacted with it.
  private func choose(_ emoji: String) {
    open = false
    let reacted = props.reactions.contains { $0.emoji == emoji && $0.reacted == true && $0.count > 0 }
    if !reacted { props.onToggle?(emoji) }
  }

  /// The pills drawn, in the app's order, with their names and tips.
  private var pills: [PMReactionsPill] {
    var seen = Set<String>()
    return props.reactions.compactMap { reaction in
      guard reaction.count > 0, seen.insert(reaction.emoji).inserted else { return nil }
      let reacted = reaction.reacted ?? false
      let names = reaction.names.flatMap { $0.isEmpty ? nil : $0 }
      return PMReactionsPill(
        emoji: reaction.emoji, count: reaction.count, reacted: reacted,
        name: sentence(reaction.emoji, reaction.count, reacted),
        tip: names.map { who($0, reaction.count) })
    }
  }

  /// A pill's name: the app's `messages.reaction`, or the spec's sentences.
  private func sentence(_ emoji: String, _ count: Double, _ reacted: Bool) -> String {
    if let messages = props.messages { return messages.reaction(emoji, count, reacted) }
    if reacted && count == 1 { return PMStrings.reactionsYou(emoji: emoji) }
    return reacted
      ? PMStrings.reactionsIncludingYou(count: count, emoji: emoji)
      : PMStrings.reactionsPeople(count: count, emoji: emoji)
  }

  /// Who reacted: the app's `messages.names`, or the names given and how many
  /// others, as a list in the reader's locale.
  private func who(_ names: [String], _ count: Double) -> String {
    if let messages = props.messages { return messages.names(names, count) }
    let others = count - Double(names.count)
    let all = others > 0 ? names + [PMStrings.reactionsOthers(count: others)] : names
    return all.formatted(.list(type: .and).locale(locale))
  }

  private func attributes(_ pills: [PMReactionsPill], interactive: Bool, disabled: Bool)
    -> [String: String]
  {
    var attributes = ["pills": String(pills.count)]
    if let reacted = pills.firstIndex(where: \.reacted) { attributes["reacted"] = pills[reacted].emoji }
    if !interactive { attributes["readonly"] = "true" }
    if disabled { attributes["disabled"] = "true" }
    return attributes
  }
}

/// A reaction as the row draws it.
struct PMReactionsPill {
  let emoji: String
  let count: Double
  let reacted: Bool
  /// The pill's name, one sentence.
  let name: String
  /// Who reacted, when the app gave names.
  let tip: String?
}

/// A pill that takes a press, drawn in its phase.
private struct PMReactionPillStyle: ButtonStyle {
  let pill: PMReactionsPill

  func makeBody(configuration: Configuration) -> some View {
    PMReactionPillChrome(pill: pill, pressed: configuration.isPressed)
  }
}

private struct PMReactionPillChrome: View {
  @Environment(\.isEnabled) private var enabled
  @State private var hovering = false
  let pill: PMReactionsPill
  let pressed: Bool

  var body: some View {
    PMReactionPill(
      pill: pill, reacted: pill.reacted, disabled: !enabled, hovering: hovering && enabled,
      pressed: pressed && enabled
    )
    .onHover { hovering = $0 }
    .pmHitTarget()
  }
}

/// A pill's drawing: the emoji and its count on the fill of its state.
private struct PMReactionPill: View {
  @Environment(\.pmTheme) private var theme
  let pill: PMReactionsPill
  let reacted: Bool
  let disabled: Bool
  var hovering = false
  var pressed = false

  var body: some View {
    let colors = theme.colors
    let space = theme.defaultDensity.space
    let motion = theme.defaultMotion
    let shape = Capsule()
    // The reader's own reaction under a system that fills a chip that is on
    // solid (`theme.chipOn`): the accent, its own hover and press steps, and
    // the count in the accent's contrast colour. A disabled one keeps the wash.
    let solid = reacted && !disabled && theme.chipOn == .solid
    let text =
      disabled
      ? colors.textDisabled
      : solid ? colors.accentContrast : reacted ? colors.accentText : colors.textSecondary
    let fill =
      solid
      ? (pressed ? colors.accentBgActive : hovering ? colors.accentBgHover : colors.accentBg)
      : pressed
        ? colors.accentSubtleActive
        : reacted ? (hovering ? colors.accentSubtleHover : colors.accentSubtle) : colors.bgSubtle
    let border: PMDynamicColor? = reacted ? colors.accentBg : hovering ? colors.borderStrong : nil
    HStack(spacing: space.s2) {
      Text(pill.emoji)
        .pmTextStyle(theme.text.md)
        .grayscale(disabled ? 1 : 0)
        .opacity(disabled ? PMRecipe.reactionsEmojiDisabledOpacity : 1)
      Text(PMReactions.figure(pill.count))
        .pmTextStyle(theme.text.sm)
        .pmTabularFigures(true)
    }
    .lineLimit(1)
    .fixedSize()
    .foregroundStyle(text.color)
    .padding(.horizontal, space.s3)
    .frame(minHeight: theme.defaultDensity.controlHeight.sm)
    .background { shape.fill(fill.color) }
    .overlay { shape.strokeBorder(border?.color ?? .clear, lineWidth: PMRule.thickness) }
    // On the solid fill the accent edge does not show, so a hairline of the
    // contrast colour inside it is the edge the other pills do not have.
    .overlay {
      shape.inset(by: PMRule.thickness)
        .strokeBorder(solid ? colors.accentContrast.color : .clear, lineWidth: PMRule.thickness)
    }
    .animation(
      motion.easing.standard.animation(duration: motion.duration.control),
      value: [hovering, pressed, reacted])
  }
}

extension PMReactions {
  /// A count as the web writes it: Western digits with no grouping, and no
  /// point when it is whole.
  static func figure(_ count: Double) -> String {
    count.rounded() == count && abs(count) < Double(Int.max) ? String(Int(count)) : String(count)
  }
}

/// Reactions' states, from the spec's States table. The root carries how many
/// pills it draws, the first the reader reacted with, and whether it is shown
/// only or disabled. The open picker is not an entry, because no prop opens it.
public struct ReactionsStates: PMStates {
  public let member = "Reactions"

  public init() {}

  /// Three reactions, the first the reader's own.
  private static let message = [
    PMReaction(emoji: "👍", count: 3, reacted: true),
    PMReaction(emoji: "🎉", count: 1),
    PMReaction(emoji: "👀", count: 2),
  ]

  /// The same, with who reacted.
  private static let named = [
    PMReaction(emoji: "👍", count: 3, reacted: true, names: ["You", "Ana Ruiz", "Ben Okafor"]),
    PMReaction(emoji: "🎉", count: 7, names: ["Ana Ruiz", "Chen Wei"]),
  ]

  /// Many reactions, with counts of one to four digits, which wrap at a phone's width.
  private static let many = [
    PMReaction(emoji: "👍", count: 1204, reacted: true),
    PMReaction(emoji: "❤️", count: 128),
    PMReaction(emoji: "😂", count: 42),
    PMReaction(emoji: "🎉", count: 12, reacted: true),
    PMReaction(emoji: "😮", count: 9),
    PMReaction(emoji: "😢", count: 3),
    PMReaction(emoji: "🙏", count: 2),
    PMReaction(emoji: "👀", count: 1),
    PMReaction(emoji: "🚀", count: 1),
    PMReaction(emoji: "💯", count: 1),
  ]

  /// German words, with the picker's.
  private static let german = PMReactionsMessages(
    categories: "Emoji-Kategorien", smileys: "Smileys und Emotionen",
    people: "Menschen und Körper", animals: "Tiere und Natur", food: "Essen und Trinken",
    travel: "Reisen und Orte", activities: "Aktivitäten", objects: "Objekte",
    symbols: "Symbole und Flaggen",
    reaction: { emoji, count, reacted in
      let people = count == 1 ? "Person hat" : "Personen haben"
      let whole = PMReactions.figure(count)
      return reacted
        ? "\(whole) \(people) mit \(emoji) reagiert, auch du" : "\(whole) \(people) mit \(emoji) reagiert"
    },
    names: { names, count in
      let others = count - Double(names.count)
      let listed = names.joined(separator: ", ")
      return others > 0 ? "\(listed) und \(PMReactions.figure(others)) weitere" : listed
    },
    add: "Reaktion hinzufügen")

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "a message's reactions — the first the reader's own",
        expect: ["label": "Reactions", "pills": "3", "reacted": "👍", "readonly": ""]
      ) {
        PMReactions(props: PMReactionsProps(label: "Reactions", reactions: Self.message, onToggle: { _ in }))
      },
      PMStateEntry("who reacted — names in a tip", expect: ["pills": "2"]) {
        PMReactions(props: PMReactionsProps(label: "Reactions", reactions: Self.named, onToggle: { _ in }))
      },
      PMStateEntry("many — the row wraps", expect: ["pills": "10"]) {
        PMReactions(props: PMReactionsProps(label: "Reactions", reactions: Self.many, onToggle: { _ in }))
      },
      // The closed Popover's trigger is not an accessibility element of its
      // own inside the row: its one child, the Button, carries the identity.
      PMStateEntry(
        "none yet — the add button alone", expect: ["pills": "0", "contains": "Button"]
      ) {
        PMReactions(props: PMReactionsProps(label: "Reactions", reactions: [], onToggle: { _ in }))
      },
      PMStateEntry(
        "read-only — shown, with no way to react", expect: ["readonly": "true", "pills": "3"]
      ) {
        PMReactions(props: PMReactionsProps(label: "Reactions", reactions: Self.message))
      },
      PMStateEntry("disabled", expect: ["disabled": "true"]) {
        PMReactions(
          props: PMReactionsProps(
            label: "Reactions", reactions: Self.message, onToggle: { _ in }, disabled: true))
      },
      PMStateEntry("under a comment", expect: ["pills": "3"]) {
        // The row as a comment's body holds it: the thread's own root would be
        // the entry's first member.
        PMReactions(props: PMReactionsProps(label: "Reactions", reactions: Self.message, onToggle: { _ in }))
      },
      PMStateEntry("messages — the words in German", expect: ["label": "Reaktionen", "pills": "3"]) {
        PMReactions(
          props: PMReactionsProps(
            label: "Reaktionen", reactions: Self.message, onToggle: { _ in }, messages: Self.german))
      },
      PMStateEntry(
        "nothing to show — read-only and empty", expect: ["hidden": "true", "renders": "nothing"]
      ) {
        PMReactions(props: PMReactionsProps(label: "Reactions", reactions: []))
      },
    ]
  }
}
