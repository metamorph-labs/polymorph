// ChoiceCard (`design/components/choice-card.md`): RadioGroup's or
// CheckboxGroup's choice drawn as cards with room for a description. `mode`
// says which: `.single` holds one value and cannot be cleared once chosen,
// `.multiple` holds any number, `[]` included, reported in the options' order.
// The value is a `PMChoiceValue`, `.single` or `.multiple` by the mode; a
// value of the other case is read as its nearest.
//
// Each option is a card, Card's surface without its shadow: `bg.surface` in a
// `border.subtle` hairline, `radius.lg`, `space-6` inside; its mark on top,
// `space-3` above the label in `text.sm`, and the description under it in
// `text.xs` `text.muted`, `space-1` apart. The mark is the option's icon (`md`,
// `text.secondary`), or its `brand`: the provider's mark ProviderButton draws,
// at the icon's size in the provider's colours, decorative, and desaturated and
// half transparent as a whole when the option is disabled. An option names one
// or the other; given both, the brand is drawn. `layout: .inline` puts the mark
// at the label's leading edge, `space-3` before it and centred on its first
// line, with the description under the label, not under the mark. Under the
// pointer an unchecked card takes `bg.subtle` and nothing else. Checked, it
// takes the accent wash and an `accent.bg` hairline of the same width, and the
// `confirm` glyph in `accent.text` at its top trailing corner, `space-4` in;
// the copy always keeps that lane clear, so nothing moves when the glyph
// appears. The glyph is the selection, never the colour alone. A disabled card
// is `bg.subtle` in `border.subtle` with `text.disabled` copy, and keeps its
// glyph, dimmed, when checked. The glyph pops in on the `snappy` spring and
// fades out, as Checkbox's indicator.
//
// The cards are laid out by Grid with a `space-4` gap: `columns` (1 by
// default) is a ceiling the width resolves, so a phone shows one column, and
// `minColumns` is Grid's floor, never above the ceiling, so a phone shows that
// many.
// Each card is one button, named by its label and described by its
// description, with the selected trait while checked; the group is named by
// `label`. `name`, `id` and the `aria-*by` ids have no SwiftUI counterpart.

import PolymorphTokens
import SwiftUI

public struct PMChoiceCard: PMChoiceCardRendering {
  @Environment(\.pmField) private var field
  @Environment(\.pmTheme) private var theme
  @State private var draft: [String]
  private let props: PMChoiceCardProps

  public init(props: PMChoiceCardProps) {
    self.props = props
    _draft = State(initialValue: Self.values(props.defaultValue))
  }

  public var body: some View {
    let disabled = props.disabled ?? false
    let invalid = (props.invalid ?? false) || (field?.invalid ?? false)
    let current = checked
    let columns = PMGridColumns(rawValue: (props.columns ?? .columns1).rawValue) ?? .columns1
    // The floor in use: `minColumns`, never above the ceiling, as Grid resolves it.
    let floor = min(props.minColumns?.rawValue ?? 1, columns.rawValue)
    let inline = props.layout == .inline

    PMGrid(
      props: PMGridProps(
        columns: columns,
        minColumns: PMGridMinColumns(rawValue: floor),
        gap: .s4,
        children: PMContent(
          ForEach(props.options, id: \.value) { option in
            let on = current.contains(option.value)
            Button {
              toggle(option.value)
            } label: {
              PMChoiceCardCopy(option: option, inline: inline)
            }
            .buttonStyle(PMChoiceCardStyle(checked: on, invalid: invalid))
            .disabled(disabled || option.disabled == true)
            .accessibilityLabel(Text(option.label))
            .pmAccessibilityHint(option.description)
            .accessibilityAddTraits(on ? .isSelected : [])
          })))
    .accessibilityElement(children: .contain)
    .accessibilityLabel(Text(props.label))
    .pmFieldHint(invalid: invalid, field?.hint)
    .pmMember(
      "ChoiceCard",
      attributes(current, disabled: disabled, invalid: invalid, columns: columns, floor: floor))
  }

  private var multiple: Bool { props.mode == .multiple }

  /// The checked values, in the options' order: the controlled `value` when
  /// given, otherwise the group's own. A single value is at most one.
  private var checked: [String] {
    let values = props.value.map(Self.values) ?? draft
    let ordered = props.options.map(\.value).filter(values.contains)
    return multiple ? ordered : Array(ordered.prefix(1))
  }

  private static func values(_ value: PMChoiceValue?) -> [String] {
    switch value {
    case .single(let one): one.isEmpty ? [] : [one]
    case .multiple(let many): many
    case nil: []
    }
  }

  private func toggle(_ value: String) {
    var next: [String]
    if multiple {
      var values = Set(checked)
      if values.contains(value) { values.remove(value) } else { values.insert(value) }
      next = props.options.map(\.value).filter(values.contains)
    } else {
      // A single choice cannot be cleared: choosing the chosen card does nothing.
      guard !checked.contains(value) else { return }
      next = [value]
    }
    draft = next
    props.onChange?(multiple ? .multiple(next) : .single(value))
  }

  private func attributes(
    _ current: [String], disabled: Bool, invalid: Bool, columns: PMGridColumns, floor: Int
  )
    -> [String: String]
  {
    var attributes = [
      "mode": props.mode.rawValue, "columns": String(columns.rawValue),
      "layout": (props.layout ?? .stacked).rawValue, "checked": String(current.count),
    ]
    if floor >= 2 { attributes["min-columns"] = String(floor) }
    if disabled { attributes["disabled"] = "true" }
    if invalid { attributes["invalid"] = "true" }
    return attributes
  }
}

/// A card's copy: the mark above the label, or at its leading edge when
/// `inline`, the label, and the description, with the glyph's lane kept clear at
/// the trailing edge.
private struct PMChoiceCardCopy: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.isEnabled) private var enabled
  /// How much Dynamic Type grows the label's text: 1 at the default size. The
  /// inline mark's line grows with it, as Checkbox's does.
  @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 1
  let option: PMChoiceCardOption
  let inline: Bool

  var body: some View {
    let space = theme.defaultDensity.space
    let marked = option.brand != nil || option.icon != nil
    Group {
      if inline {
        HStack(alignment: .top, spacing: space.s3) {
          if marked {
            // One line of the label tall, at the reader's text size, so the mark
            // stays beside the label's first line as the text grows.
            mark.frame(minHeight: theme.text.sm.lineBox * textScale)
          }
          words
        }
      } else {
        VStack(alignment: .leading, spacing: 0) {
          if marked {
            mark.padding(.bottom, space.s3)
          }
          words
        }
      }
    }
    .multilineTextAlignment(.leading)
    .fixedSize(horizontal: false, vertical: true)
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.trailing, theme.icon.size.md + space.s2)
  }

  /// The option's brand, the provider's own mark, or its icon. GitHub's
  /// one-colour mark takes the label's colour, as in ProviderButton.
  @ViewBuilder private var mark: some View {
    let colors = theme.colors
    if let brand = option.brand, let provider = PMProviderButtonProvider(rawValue: brand.rawValue) {
      PMBrandMark(provider: provider, size: .md, disabled: !enabled)
        .foregroundStyle((enabled ? colors.textPrimary : colors.textDisabled).color)
    } else if let icon = option.icon {
      PMIconView(icon, size: .md)
        .foregroundStyle((enabled ? colors.textSecondary : colors.textDisabled).color)
    }
  }

  /// The label, and the description under it.
  private var words: some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    return VStack(alignment: .leading, spacing: 0) {
      Text(option.label)
        .pmTextStyle(theme.text.sm)
        .foregroundStyle((enabled ? colors.textPrimary : colors.textDisabled).color)
      if let description = option.description {
        Text(description)
          .pmTextStyle(theme.text.xs)
          .foregroundStyle((enabled ? colors.textMuted : colors.textDisabled).color)
          .padding(.top, space.s1)
      }
    }
  }
}

private struct PMChoiceCardStyle: ButtonStyle {
  let checked: Bool
  let invalid: Bool

  func makeBody(configuration: Configuration) -> some View {
    PMChoiceCardSurface(checked: checked, invalid: invalid, pressed: configuration.isPressed) {
      configuration.label
    }
  }
}

/// The card: the surface by state and the glyph.
private struct PMChoiceCardSurface<Label: View>: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.isEnabled) private var enabled
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var hovering = false
  let checked: Bool
  let invalid: Bool
  let pressed: Bool
  @ViewBuilder let label: () -> Label

  var body: some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    let motion = theme.defaultMotion
    let shape = RoundedRectangle(cornerRadius: theme.radius.lg)
    let fill =
      !enabled
      ? colors.bgSubtle : checked ? colors.accentSubtle : hovering || pressed ? colors.bgSubtle : colors.bgSurface
    // An invalid group draws every card not chosen in the danger border, which
    // outranks the disabled one, as RadioGroup's ring does.
    let border =
      checked && enabled
      ? colors.accentBg : invalid && !checked ? colors.dangerBorder : colors.borderSubtle

    label()
      .padding(space.s6)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .background(fill.color, in: shape)
      .overlay { shape.strokeBorder(border.color, lineWidth: 1) }
      .overlay(alignment: .topTrailing) {
        if checked {
          PMIconView(.confirm, size: .md)
            .foregroundStyle((enabled ? colors.accentText : colors.textDisabled).color)
            .padding(space.s4)
            .transition(
              reduceMotion
                ? .opacity
                : .asymmetric(
                  insertion: .scale(scale: 0.5).combined(with: .opacity), removal: .opacity))
        }
      }
      .contentShape(shape)
      .animation(motion.spring.snappy.animation, value: checked)
      .animation(
        motion.easing.standard.animation(duration: motion.duration.control),
        value: hovering || pressed)
      .onHover { hovering = $0 }
  }
}

/// ChoiceCard's states, from the spec's States table.
public struct ChoiceCardStates: PMStates {
  public let member = "ChoiceCard"

  public init() {}

  private static let plans = [
    PMChoiceCardOption(
      value: "starter", label: "Starter", description: "For side projects and solo queues"),
    PMChoiceCardOption(
      value: "team", label: "Team", description: "Shared inboxes for up to 20 agents"),
    PMChoiceCardOption(
      value: "scale", label: "Scale", description: "SSO, audit log, unlimited agents"),
  ]

  private static let channels = [
    PMChoiceCardOption(
      value: "email", label: "Email", description: "Every public reply, in your inbox",
      icon: .inbox),
    PMChoiceCardOption(
      value: "inapp", label: "In-app", description: "Badges in the sidebar as it happens",
      icon: .notification),
    PMChoiceCardOption(
      value: "chat", label: "Chat", description: "Mirror threads to your chat tool",
      icon: .comment),
    PMChoiceCardOption(
      value: "webhook", label: "Webhook", description: "POST every event to your endpoint",
      icon: .link),
  ]

  private static let providers = [
    PMChoiceCardOption(value: "google", label: "Google", brand: .google),
    PMChoiceCardOption(value: "microsoft", label: "Microsoft", brand: .microsoft),
    PMChoiceCardOption(value: "github", label: "GitHub", disabled: true, brand: .github),
  ]

  private static let accounts = [
    PMChoiceCardOption(
      value: "google", label: "Google", description: "Your Google Workspace account",
      brand: .google),
    PMChoiceCardOption(
      value: "microsoft", label: "Microsoft", description: "Your Microsoft 365 account",
      brand: .microsoft),
  ]

  public var entries: [PMStateEntry] {
    let webhookOff = Self.channels.map { option in
      PMChoiceCardOption(
        value: option.value, label: option.label,
        description: option.value == "webhook" ? "Available on Scale" : option.description,
        icon: option.icon, disabled: option.value == "webhook")
    }
    return [
      PMStateEntry(
        "single 3-up", expect: ["mode": "single", "checked": "1", "label": "Plan"]
      ) {
        PMChoiceCard(
          props: PMChoiceCardProps(
            options: Self.plans, label: "Plan", defaultValue: "team",
            columns: .columns3))
      },
      PMStateEntry("multiple, two selected", expect: ["mode": "multiple", "checked": "2"]) {
        PMChoiceCard(
          props: PMChoiceCardProps(
            options: Self.channels, label: "Channels",
            defaultValue: ["email", "inapp"]))
      },
      PMStateEntry("descriptions and icons", expect: ["checked": "0"]) {
        PMChoiceCard(
          props: PMChoiceCardProps(options: Self.channels, label: "Channels", defaultValue: []))
      },
      PMStateEntry("invalid — no choice made", expect: ["invalid": "true", "checked": "0"]) {
        PMChoiceCard(
          props: PMChoiceCardProps(options: Self.plans, label: "Plan", invalid: true))
      },
      PMStateEntry("disabled option", expect: ["checked": "1"]) {
        PMChoiceCard(
          props: PMChoiceCardProps(
            options: webhookOff, label: "Channels",
            defaultValue: ["email"]))
      },
      PMStateEntry("2-column — the ceiling the width resolves", expect: ["columns": "2"]) {
        PMChoiceCard(
          props: PMChoiceCardProps(
            options: Self.channels, label: "Channels",
            defaultValue: ["chat"], columns: .columns2))
      },
      // The canvas is a phone's width, where the ladder alone draws one column.
      PMStateEntry(
        "a floor of two — two across however narrow",
        expect: ["columns": "3", "min-columns": "2"]
      ) {
        PMChoiceCard(
          props: PMChoiceCardProps(
            options: Self.plans, label: "Plan", defaultValue: "team",
            columns: .columns3, minColumns: .minColumns2))
      },
      PMStateEntry(
        "inline — the icon beside the label, the description under it",
        expect: ["layout": "inline", "checked": "1"]
      ) {
        PMChoiceCard(
          props: PMChoiceCardProps(
            options: Self.channels, label: "Channels",
            defaultValue: ["email"], layout: .inline))
      },
      PMStateEntry(
        "brand marks — a provider beside its name, inline",
        expect: ["layout": "inline", "columns": "3"]
      ) {
        PMChoiceCard(
          props: PMChoiceCardProps(
            options: Self.providers, label: "Sign-in provider", defaultValue: "google",
            columns: .columns3, layout: .inline))
      },
      PMStateEntry("brand marks — stacked, with descriptions", expect: ["layout": "stacked"]) {
        PMChoiceCard(
          props: PMChoiceCardProps(
            options: Self.accounts, label: "Account", columns: .columns2))
      },
    ]
  }
}
