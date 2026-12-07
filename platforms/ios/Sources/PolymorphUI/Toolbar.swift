// Toolbar (`design/components/toolbar.md`): a labelled row of commands that
// act on one thing on the screen, as a toolbar's items draw on iOS. Each
// command is Button's ghost cell at the toolbar's size, `ghost/danger` for a
// command that destroys something; a command with an icon draws its icon
// alone and is named by its label, and a command with `pressed` latches, with
// the toggle trait and the selected trait while it is on, as Button's toggle
// does. A separator is a seat `space-2` wide on each side of a vertical
// hairline of `border.subtle`, the icon's height, between two groups.
//
// The row never wraps and never widens its container. It shows the commands
// that fit, in order, and the rest go into a Menu at its trailing end behind
// Button's icon-only `overflow`, named by `overflowLabel` ("More"), as a
// toolbar's overflow goes behind the ellipsis: a sheet of actions on iPhone
// and a pull-down on iPad, Menu's own forms. The fit is SwiftUI's
// (`ViewThatFits`): each cut, from every command down to none, is a row, and
// the first that fits the width offered is drawn, so nothing moves after it is
// drawn and a narrower window or larger text measures again. The cut never
// leaves a separator at the end of the row, and the menu starts with no
// separator. In the menu a command is an entry with its icon and its tone, a
// toggle a checkbox entry checked while it is pressed, and a separator Menu's
// separator; a press runs the command's `onSelect` in both places.
//
// The row is one container named by `label`, and each command its own
// element, as the commands of a toolbar are for VoiceOver and the keyboard;
// the web's one tab stop with arrow keys is the browser's toolbar pattern,
// which iOS has not. Each command offers the hit target, as Button does.

import PolymorphTokens
import SwiftUI

public struct PMToolbar: PMToolbarRendering {
  private let props: PMToolbarProps

  public init(props: PMToolbarProps) {
    self.props = props
  }

  public var body: some View {
    let size: PMControlSize = props.size == .sm ? .sm : .md
    let more = props.overflowLabel ?? PMStrings.toolbarMore

    ViewThatFits(in: .horizontal) {
      // Every cut, from every command in the row down to none.
      ForEach(Array(stride(from: props.items.count, through: 0, by: -1)), id: \.self) { kept in
        PMToolbarRow(
          label: props.label, items: props.items, kept: kept, size: size, overflowLabel: more)
      }
    }
  }
}

/// One cut of the row: the first `kept` items, less a separator that would
/// end it, then the more control holding the rest, when any are left.
private struct PMToolbarRow: View {
  @Environment(\.pmTheme) private var theme
  let label: String
  let items: [PMToolbarItem]
  let kept: Int
  let size: PMControlSize
  let overflowLabel: String

  var body: some View {
    let shown = Self.trimmed(Array(items.prefix(kept)))
    let rest = Array(items.dropFirst(kept))
    let entries = Self.entries(rest)

    HStack(spacing: theme.defaultDensity.space.s1) {
      ForEach(Array(shown.enumerated()), id: \.offset) { _, item in
        switch item {
        case .item(let command):
          PMButton(
            props: PMButtonProps(
              label: command.label,
              appearance: command.tone == .danger ? .ghostDanger : .ghostNeutral, size: size,
              icon: command.icon, iconOnly: command.icon != nil, disabled: command.disabled,
              onClick: command.onSelect, pressed: command.pressed)
          )
          .id(command.id)
        case .separator:
          PMRule(theme.colors.borderSubtle, axis: .vertical)
            .frame(height: theme.icon.size[size])
            .padding(.horizontal, theme.defaultDensity.space.s2)
        }
      }
      if !entries.isEmpty {
        PMMenu(
          props: PMMenuProps(
            trigger: PMContent(
              PMButton(
                props: PMButtonProps(
                  label: overflowLabel, appearance: .ghostNeutral, size: size, icon: .overflow,
                  iconOnly: true))),
            items: entries, align: .end))
      }
    }
    .fixedSize()
    .accessibilityElement(children: .contain)
    .accessibilityLabel(Text(label))
    .pmMember("Toolbar", attributes(overflowed: rest.contains(where: Self.isCommand)))
  }

  private func attributes(overflowed: Bool) -> [String: String] {
    var attributes = ["size": size.rawValue]
    if overflowed { attributes["more"] = "true" }
    return attributes
  }

  private static func isCommand(_ item: PMToolbarItem) -> Bool {
    if case .item = item { return true }
    return false
  }

  /// The row's items without a separator at its end.
  private static func trimmed(_ items: [PMToolbarItem]) -> [PMToolbarItem] {
    var items = items
    while let last = items.last, !isCommand(last) { items.removeLast() }
    return items
  }

  /// The items past the cut as Menu's entries, in order, without a separator
  /// first: a command with its icon and tone, a toggle as a checkbox entry.
  private static func entries(_ items: [PMToolbarItem]) -> [PMMenuEntry] {
    let entries: [PMMenuEntry] = items.map { item in
      switch item {
      case .separator:
        return .separator
      case .item(let command):
        if let pressed = command.pressed {
          return .checkbox(
            PMMenuCheckboxEntry(
              label: command.label, checked: pressed, onCheckedChange: { _ in command.onSelect() },
              disabled: command.disabled))
        }
        return .item(
          PMMenuItemEntry(
            label: command.label, icon: command.icon,
            tone: command.tone == .danger ? .danger : .neutral, disabled: command.disabled,
            onSelect: command.onSelect))
      }
    }
    return Array(entries.drop { if case .separator = $0 { true } else { false } })
  }
}

/// Toolbar's states, from the spec's States table. Each command reserves the
/// hit target, so the ten formatting commands are wider than the canvas: the
/// toggles and `sm` are drawn at a narrow iPad's width, where they fit, and the
/// overflowing entry is the same row at the canvas's width, a phone's.
public struct ToolbarStates: PMStates {
  public let member = "Toolbar"

  public init() {}

  private static let commands: [PMToolbarItem] = [
    .item(PMToolbarCommand(id: "reply", label: "Reply", onSelect: {})),
    .item(PMToolbarCommand(id: "assign", label: "Assign", onSelect: {})),
    .separator,
    .item(PMToolbarCommand(id: "archive", label: "Archive", icon: .archive, onSelect: {})),
    .item(PMToolbarCommand(id: "pin", label: "Pin", icon: .pinned, onSelect: {})),
    .item(
      PMToolbarCommand(id: "delete", label: "Delete", icon: .delete, tone: .danger, onSelect: {})),
  ]

  private static let toggles: [PMToolbarItem] = [
    .item(PMToolbarCommand(id: "bold", label: "Bold", icon: .bold, pressed: true, onSelect: {})),
    .item(
      PMToolbarCommand(id: "italic", label: "Italic", icon: .italic, pressed: false, onSelect: {})),
    .item(
      PMToolbarCommand(
        id: "strike", label: "Strikethrough", icon: .strikethrough, pressed: false, onSelect: {})),
    .separator,
    .item(
      PMToolbarCommand(
        id: "bullets", label: "Bulleted list", icon: .listBulleted, pressed: false, onSelect: {})),
    .item(
      PMToolbarCommand(
        id: "numbers", label: "Numbered list", icon: .listNumbered, pressed: false, onSelect: {})),
    .item(
      PMToolbarCommand(id: "quote", label: "Quote", icon: .quote, pressed: false, onSelect: {})),
    .separator,
    .item(PMToolbarCommand(id: "link", label: "Link", icon: .link, onSelect: {})),
    .item(PMToolbarCommand(id: "comment", label: "Comment", icon: .comment, onSelect: {})),
  ]

  private static let history: [PMToolbarItem] = [
    .item(PMToolbarCommand(id: "undo", label: "Undo", icon: .undo, disabled: true, onSelect: {})),
    .item(PMToolbarCommand(id: "redo", label: "Redo", icon: .redo, onSelect: {})),
    .separator,
    .item(PMToolbarCommand(id: "bold", label: "Bold", icon: .bold, pressed: false, onSelect: {})),
    .item(
      PMToolbarCommand(id: "italic", label: "Italic", icon: .italic, pressed: false, onSelect: {})),
  ]

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "commands — words and icons, a separator between two groups",
        expect: [
          "size": "md", "more": "", "label": "Message",
          "contains": "Button[variant=ghost tone=danger icon-only=true]",
        ]
      ) {
        PMToolbar(props: PMToolbarProps(label: "Message", items: Self.commands))
      },
      PMStateEntry(
        "toggles — pressed and not pressed",
        expect: [
          "label": "Formatting", "more": "", "contains": "Button[state=on],Button[state=off]",
        ]
      ) {
        PMToolbar(props: PMToolbarProps(label: "Formatting", items: Self.toggles))
          .pmFixtureWidth(PMFixtureWindow.narrowIPad)
      },
      PMStateEntry(
        "a disabled command — passed over",
        expect: ["contains": "Button[disabled=true]"]
      ) {
        PMToolbar(props: PMToolbarProps(label: "Formatting", items: Self.history))
      },
      PMStateEntry("sm", expect: ["size": "sm", "more": ""]) {
        PMToolbar(props: PMToolbarProps(label: "Formatting", items: Self.toggles, size: .sm))
          .pmFixtureWidth(PMFixtureWindow.narrowIPad)
      },
      PMStateEntry(
        "overflowing — the commands that do not fit are in the more menu",
        expect: ["more": "true", "contains": "Menu[state=closed align=end]"]
      ) {
        PMToolbar(props: PMToolbarProps(label: "Formatting", items: Self.toggles))
      },
    ]
  }
}
