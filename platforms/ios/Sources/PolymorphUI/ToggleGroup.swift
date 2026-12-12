// ToggleGroup (`design/components/toggle-group.md`): a row of chips, any
// number of which may be on at once, applied at once: filter chips over a
// list, the days a schedule repeats on. Each chip is a button that latches, as
// a toggle button is on iOS: the toggle trait, with the selected trait while it
// is on, named by its label. The chips wrap onto further lines, `space-3`
// apart both ways (Inline's wrapping layout); a chip is never wider than the
// row, and a label longer than that ends in an ellipsis.
//
// A chip is the control height of `sm` or `md`, at the control radius, with a
// hairline of `border.field` on no fill and its label in `text.primary` at the
// size's type step and the system's label weight (`theme.labelWeight`). The
// pointer over a chip that is off washes it in
// `bg.subtle` behind `border.strong`; a chip that is on is `accent.subtle`
// behind `accent.bg`, with the `confirm` check in `accent.text` in its glyph
// lane, in place of the option's icon, so on is never colour alone. Under a
// system that fills a chip that is on solid (`theme.chipOn`), it is
// `accent.bg` behind `accent.bg`, its label and check in `accent.contrast`, as
// a solid Button is drawn; the check stays. A chip
// with no glyph pads half the lane on each side, so it is the same width on and
// off and the row never reflows when a chip is pressed. A disabled chip is
// `text.disabled` inside `border.subtle`; one that is on keeps its check in
// `text.disabled` on `bg.subtle`. The check fades in over the control
// duration each time it is drawn and goes at once; under Reduce Motion it
// appears at once. A press takes the system's press feedback.
//
// `value` with `onChange` is the controlled pair; without it the group keeps
// its own, from `defaultValue`. `onChange` reports the values that are on in
// the options' order, and none is an answer. Each chip is its own stop for
// VoiceOver and the keyboard, as the spec's tab stops are; the group is named
// by `label`. Each chip offers the hit target: the layout keeps room for it
// around the drawn chip, as Button's does. `name` has no SwiftUI counterpart.

import PolymorphTokens
import SwiftUI

public struct PMToggleGroup: PMToggleGroupRendering {
  @Environment(\.pmTheme) private var theme
  @State private var draft: [String]
  private let props: PMToggleGroupProps

  public init(props: PMToggleGroupProps) {
    self.props = props
    _draft = State(initialValue: props.defaultValue ?? [])
  }

  public var body: some View {
    let size: PMControlSize = props.size == .sm ? .sm : .md
    let disabled = props.disabled ?? false
    let current = on

    PMInlineLayout(
      gap: theme.defaultDensity.space.s3, align: .center, justify: .start, wrap: true
    ) {
      ForEach(props.options, id: \.value) { option in
        let pressed = current.contains(option.value)
        let off = disabled || option.disabled == true
        Button {
          toggle(option.value)
        } label: {
          PMToggleChipLabel(label: option.label, icon: option.icon, on: pressed, controlSize: size)
        }
        .buttonStyle(PMToggleChipStyle(on: pressed, controlSize: size))
        .disabled(off)
        .accessibilityLabel(Text(option.label))
        .accessibilityAddTraits(pressed ? [.isToggle, .isSelected] : .isToggle)
        .pmMember("ToggleGroup", Self.chip(pressed: pressed, disabled: off))
      }
    }
    .accessibilityElement(children: .contain)
    .accessibilityLabel(Text(props.label))
    .pmMember("ToggleGroup", attributes(current, size: size, disabled: disabled))
  }

  /// The values that are on, in the options' order: the controlled `value`
  /// when given, otherwise the group's own.
  private var on: [String] {
    let values = props.value ?? draft
    return props.options.map(\.value).filter(values.contains)
  }

  private func toggle(_ value: String) {
    let values = Set(on)
    let next = props.options.map(\.value).filter {
      $0 == value ? !values.contains($0) : values.contains($0)
    }
    draft = next
    props.onChange?(next)
  }

  private func attributes(_ current: [String], size: PMControlSize, disabled: Bool)
    -> [String: String]
  {
    var attributes = ["size": size.rawValue, "on": current.joined(separator: ",")]
    if disabled { attributes["disabled"] = "true" }
    return attributes
  }

  /// A chip's identity, the web's `data-state` and `data-disabled`.
  static func chip(pressed: Bool, disabled: Bool) -> [String: String] {
    var attributes = ["part": "toggle", "state": pressed ? "on" : "off"]
    if disabled { attributes["disabled"] = "true" }
    return attributes
  }
}

/// A chip's content: the glyph lane (the check while on, else the option's
/// icon, else nothing), then the label on one line. A chip without a glyph
/// pads half the lane on each side, so its width is the same on and off.
private struct PMToggleChipLabel: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.isEnabled) private var enabled
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  let label: String
  let icon: PMIconRole?
  let on: Bool
  let controlSize: PMControlSize

  var body: some View {
    let metrics = PMControlMetrics(controlSize, theme)
    let colors = theme.colors
    let motion = theme.defaultMotion
    let glyph: PMIconRole? = on ? .confirm : icon
    // Half the glyph lane, on each side of a chip that draws no glyph.
    let halfLane = (theme.icon.size[controlSize] + metrics.gap) / 2

    // The check: the accent's text colour, or its contrast colour on a solid chip.
    let check = !enabled ? colors.textDisabled : solid ? colors.accentContrast : colors.accentText

    HStack(spacing: metrics.gap) {
      if let glyph {
        PMIconView(glyph, size: controlSize)
          .foregroundStyle((on ? check : textColor).color)
          .id(glyph)
          // The check fades in each time it is drawn; it goes at once.
          .transition(.asymmetric(insertion: .opacity, removal: .identity))
      }
      Text(label)
        .lineLimit(1)
        .truncationMode(.tail)
        .foregroundStyle(textColor.color)
    }
    .padding(.horizontal, glyph == nil ? halfLane : 0)
    .animation(
      reduceMotion ? nil : motion.easing.enter.animation(duration: motion.duration.control),
      value: on
    )
  }

  /// Whether the chip is filled with the accent: on, enabled, under a system
  /// that fills a chip that is on solid (`theme.chipOn`).
  private var solid: Bool {
    on && enabled && theme.chipOn == .solid
  }

  private var textColor: PMDynamicColor {
    if !enabled { return theme.colors.textDisabled }
    return solid ? theme.colors.accentContrast : theme.colors.textPrimary
  }
}

/// A chip's box: the control height at the control radius, its fill and its
/// border by state, the pointer's wash on a chip that is off, and the press
/// feedback.
private struct PMToggleChipStyle: ButtonStyle {
  let on: Bool
  let controlSize: PMControlSize

  func makeBody(configuration: Configuration) -> some View {
    PMToggleChip(on: on, controlSize: controlSize, pressed: configuration.isPressed) {
      configuration.label
    }
  }
}

private struct PMToggleChip<Label: View>: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.isEnabled) private var enabled
  @State private var hovering = false
  let on: Bool
  let controlSize: PMControlSize
  let pressed: Bool
  @ViewBuilder let label: () -> Label

  var body: some View {
    let metrics = PMControlMetrics(controlSize, theme)
    let motion = theme.defaultMotion
    let shape = RoundedRectangle(cornerRadius: theme.radius.control)

    label()
      .pmTextStyle(metrics.label)
      .padding(.horizontal, metrics.padding)
      .frame(minHeight: metrics.height)
      .background(shape.fill((fill?.color) ?? .clear))
      .overlay { shape.strokeBorder(border.color, lineWidth: PMGeometry.hairline) }
      .pmPressFeedback(pressed && enabled)
      .animation(
        motion.easing.standard.animation(duration: motion.duration.control), value: hovering
      )
      .onHover { hovering = $0 }
      .pmHitTarget()
  }

  private var fill: PMDynamicColor? {
    let colors = theme.colors
    if !enabled { return on ? colors.bgSubtle : nil }
    if on { return theme.chipOn == .solid ? colors.accentBg : colors.accentSubtle }
    return hovering || pressed ? colors.bgSubtle : nil
  }

  private var border: PMDynamicColor {
    let colors = theme.colors
    if !enabled { return colors.borderSubtle }
    if on { return colors.accentBg }
    return hovering || pressed ? colors.borderStrong : colors.borderField
  }
}

/// ToggleGroup's states, from the spec's States table.
public struct ToggleGroupStates: PMStates {
  public let member = "ToggleGroup"

  public init() {}

  private static let filter = "Filter tickets"

  private static let tickets = [
    PMToggleGroupOption(value: "open", label: "Open"),
    PMToggleGroupOption(value: "mine", label: "Mine"),
    PMToggleGroupOption(value: "overdue", label: "Overdue"),
  ]

  private static let channels = [
    PMToggleGroupOption(value: "email", label: "Email", icon: .mail),
    PMToggleGroupOption(value: "comments", label: "Comments", icon: .comment),
    PMToggleGroupOption(value: "push", label: "Push", icon: .notification),
  ]

  private static let days = [
    PMToggleGroupOption(value: "mon", label: "Mon"),
    PMToggleGroupOption(value: "tue", label: "Tue"),
    PMToggleGroupOption(value: "wed", label: "Wed"),
    PMToggleGroupOption(value: "thu", label: "Thu"),
    PMToggleGroupOption(value: "fri", label: "Fri"),
    PMToggleGroupOption(value: "sat", label: "Sat"),
    PMToggleGroupOption(value: "sun", label: "Sun"),
  ]

  private static let long = [
    PMToggleGroupOption(
      value: "awaiting",
      label: "Awaiting a reply from the customer for longer than the agreed response time"),
    PMToggleGroupOption(value: "open", label: "Open"),
  ]

  public var entries: [PMStateEntry] {
    let overdueOff = [
      Self.tickets[0], Self.tickets[1],
      PMToggleGroupOption(value: "overdue", label: "Overdue", disabled: true),
    ]
    return [
      PMStateEntry(
        "none pressed — no filter is an answer",
        expect: [
          "size": "md", "on": "", "label": Self.filter,
          "contains": "ToggleGroup[part=toggle state=off]",
        ]
      ) {
        PMToggleGroup(props: PMToggleGroupProps(options: Self.tickets, label: Self.filter))
      },
      PMStateEntry(
        "two pressed",
        expect: ["on": "open,overdue", "contains": "ToggleGroup[part=toggle state=on]"]
      ) {
        PMToggleGroup(
          props: PMToggleGroupProps(
            options: Self.tickets, label: Self.filter, defaultValue: ["overdue", "open"]))
      },
      PMStateEntry("with icons — the check takes the icon’s place", expect: ["on": "comments"]) {
        PMToggleGroup(
          props: PMToggleGroupProps(
            options: Self.channels, label: "Notify by", defaultValue: ["comments"]))
      },
      PMStateEntry(
        "days of the week — the chips wrap", expect: ["on": "mon,tue,wed,thu,fri"]
      ) {
        PMToggleGroup(
          props: PMToggleGroupProps(
            options: Self.days, label: "Repeat on",
            defaultValue: ["mon", "tue", "wed", "thu", "fri"]))
      },
      PMStateEntry("a long label ends in an ellipsis", expect: ["on": ""]) {
        PMToggleGroup(props: PMToggleGroupProps(options: Self.long, label: Self.filter))
      },
      PMStateEntry(
        "one option disabled",
        expect: ["contains": "ToggleGroup[part=toggle state=off disabled=true]"]
      ) {
        PMToggleGroup(props: PMToggleGroupProps(options: overdueOff, label: Self.filter))
      },
      PMStateEntry(
        "disabled",
        expect: [
          "disabled": "true", "on": "open",
          "contains": "ToggleGroup[part=toggle state=on disabled=true]",
        ]
      ) {
        PMToggleGroup(
          props: PMToggleGroupProps(
            options: Self.tickets, label: Self.filter, defaultValue: ["open"], disabled: true))
      },
      PMStateEntry("sm", expect: ["size": "sm"]) {
        PMToggleGroup(
          props: PMToggleGroupProps(
            options: Self.tickets, label: Self.filter, defaultValue: ["mine"], size: .sm))
      },
      PMStateEntry("controlled — the pressed chips follow the prop", expect: ["on": "mine"]) {
        PMToggleGroup(
          props: PMToggleGroupProps(
            options: Self.tickets, label: Self.filter, value: ["mine"], onChange: { _ in }))
      },
    ]
  }
}
