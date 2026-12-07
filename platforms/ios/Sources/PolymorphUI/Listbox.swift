// Listbox (`design/components/listbox.md`): a list of options that stays open
// on the page, from which a person chooses one or, with `multiple`, several.
// It is the platform's own open list of choices, as in Settings: a SwiftUI
// `List` of rows, each a button with the `confirm` checkmark at its end while
// its option is chosen. The web's field box, its keys and its roving stop do
// not apply on a phone (the platform map's reason).
//
// The list sits in the field family's container (`PMFieldBox`): `bg.surface`
// in a `border.field` hairline at `radius.control`, `danger.border` while
// invalid, and `bg.subtle` in `border.subtle` while disabled. A row is the
// option's label in the size's type step (`text.xs`, `text.sm`, `text.md`)
// in `text.primary`, its description under it in `text.xs` `text.secondary`,
// both wrapping, so a long word never widens the list; then the check column,
// the `sm` glyph's width, kept while empty so a label never moves. The row is
// the field's padding across and `space.2` above and below, and at least the
// small control height (the medium one at `lg`) and the hit target tall. Rows
// are separated by `border.subtle` hairlines. A press washes the row in
// `bg.subtle`. The choice is the checkmark in `accent.text`, never a fill, as
// the platform's own list of choices shows it. A disabled option, and every
// option of a disabled list, is drawn in `text.disabled` and takes no press.
// A group is a heading row (Menu's label entry: `text.xs` `text.muted`, upper
// case) over its options.
//
// The list is as tall as its rows, up to eight rows of the least height
// (`PMRecipe.listboxRows`); past that it scrolls inside its box, and it starts
// scrolled to the first chosen option. A SwiftUI `List` does not size to its
// rows, so each row reports its height and the list takes their sum. The
// rendering harness draws no scroll view's content, so with scrolling off
// (`pmPageScrolls`) the rows are a stack in the same box, showing the first
// eight rows, or the last ones when the first chosen option is past them.
//
// In a list of one choice a press chooses the option, and choosing the chosen
// option again reports nothing: a person cannot let go of the choice. In a
// list of several, a press toggles the option and the others keep their
// state. `onChange` reports the chosen values in the options' order, never the
// order they were pressed. `value` makes the choice the app's; without it the
// list holds its own, from `defaultValue`.
//
// The list is one container named by `ariaLabel` or its FormField's label,
// with "Invalid" and the field's message as its hint. Each option is a button
// named by its label, with its description as its hint and the selected trait
// while chosen; a group's heading has the header trait. An empty list is one
// element, so named, whose value is `messages.empty`. `name`, `id`,
// `ariaRequired` and the `aria-*by` ids have no SwiftUI counterpart.

import PolymorphTokens
import SwiftUI

public struct PMListbox: PMListboxRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmField) private var field
  @Environment(\.pmPageScrolls) private var scrolls
  @State private var own: PMChoiceValue?
  /// Each row's height as the list lays it out, by the row's id.
  @State private var heights: [String: CGFloat] = [:]
  private let props: PMListboxProps

  public init(props: PMListboxProps) {
    self.props = props
    _own = State(initialValue: props.defaultValue)
  }

  public var body: some View {
    let size = props.size ?? .md
    let disabled = props.disabled ?? false
    let invalid = (props.invalid ?? false) || (field?.invalid ?? false)
    let required = (props.ariaRequired ?? false) || (field?.required ?? false)
    let rows = Self.rows(props.options)
    let chosen = values
    let empty = !rows.contains { $0.option != nil }
    let words = props.messages?.empty ?? PMStrings.listboxMessages.empty ?? ""

    Group {
      if empty {
        Text(words)
          .pmTextStyle(PMControlMetrics(size, theme).text)
          .foregroundStyle((disabled ? theme.colors.textDisabled : theme.colors.textMuted).color)
          .multilineTextAlignment(.center)
          .padding(.horizontal, theme.defaultDensity.space.s3)
          .frame(maxWidth: .infinity, minHeight: least(size))
      } else if scrolls {
        list(rows, chosen: chosen, size: size, disabled: disabled)
      } else {
        atRest(rows, chosen: chosen, size: size, disabled: disabled)
      }
    }
    .clipShape(RoundedRectangle(cornerRadius: theme.radius.control))
    .modifier(PMFieldBox(invalid: invalid, disabled: disabled, readOnly: false, focused: false))
    // An empty list is one element of its words, which macOS reads as text with a value.
    .accessibilityElement(children: empty ? .combine : .contain)
    .modifier(PMOptionalLabel(label: props.ariaLabel ?? field?.label))
    .accessibilityValue(Text(empty ? words : ""))
    .pmFieldHint(invalid: invalid, field?.hint)
    .pmFocusWhenNamed()
    .pmMember(
      "Listbox",
      attributes(size, chosen: chosen, empty: empty, disabled: disabled, invalid: invalid, required: required))
    .preference(key: PMFieldControlKey.self, value: PMFieldControl(disabled: disabled))
  }

  /// The rows in the platform's list, as tall as they are up to eight rows,
  /// scrolling past that, and starting at the first chosen option.
  private func list(_ rows: [Row], chosen: [String], size: PMControlSize, disabled: Bool) -> some View {
    let most = least(size) * CGFloat(PMRecipe.listboxRows)
    let total = rows.reduce(0) { $0 + (heights[$1.id] ?? ($1.option == nil ? 0 : least(size))) }
    return ScrollViewReader { proxy in
      List {
        ForEach(Array(rows.enumerated()), id: \.element.id) { index, row in
          self.row(row, after: index == 0 ? nil : rows[index - 1], chosen: chosen, size: size, disabled: disabled)
            .listRowInsets(EdgeInsets())
            .listRowBackground(Color.clear)
            .listRowSeparator(.hidden)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { heights[row.id] = $0 }
        }
      }
      .listStyle(.plain)
      .scrollContentBackground(.hidden)
      .environment(\.defaultMinListRowHeight, 0)
      .contentMargins(.vertical, 0, for: .scrollContent)
      .scrollDisabled(total <= most)
      .frame(height: min(total, most))
      .onAppear {
        if let first = chosen.first { proxy.scrollTo(Row.key(first)) }
      }
    }
  }

  /// The rows as a stack, where scrolling is off: the first eight rows' worth,
  /// or the last when the first chosen option is past them.
  private func atRest(_ rows: [Row], chosen: [String], size: PMControlSize, disabled: Bool) -> some View {
    let most = least(size) * CGFloat(PMRecipe.listboxRows)
    let place = chosen.first.flatMap { value in rows.firstIndex { $0.option?.value == value } } ?? 0
    let column = VStack(spacing: 0) {
      ForEach(Array(rows.enumerated()), id: \.element.id) { index, row in
        self.row(row, after: index == 0 ? nil : rows[index - 1], chosen: chosen, size: size, disabled: disabled)
      }
    }
    return ViewThatFits(in: .vertical) {
      column
      column
        .fixedSize(horizontal: false, vertical: true)
        .frame(
          minWidth: 0, maxWidth: .infinity, minHeight: 0, maxHeight: .infinity,
          alignment: place < PMRecipe.listboxRows ? .top : .bottom
        )
        .clipped()
    }
    .frame(maxHeight: most)
  }

  @ViewBuilder
  private func row(_ row: Row, after previous: Row?, chosen: [String], size: PMControlSize, disabled: Bool)
    -> some View
  {
    if let option = row.option {
      PMListboxOptionRow(
        option: option, chosen: chosen.contains(option.value), size: size, least: least(size),
        disabled: disabled || option.disabled == true,
        // A rule between two options; a heading's words stand between groups.
        ruled: previous?.option != nil
      ) { choose(option.value) }
      .id(row.id)
    } else if let heading = row.heading {
      PMListboxHeading(label: heading, ruled: previous != nil, size: size)
        .id(row.id)
    }
  }

  /// A row's least height: the small control height (the medium one at
  /// `lg`, as the recipe's option grows), and at least the hit target.
  private func least(_ size: PMControlSize) -> CGFloat {
    let density = theme.defaultDensity
    return max(size == .lg ? density.controlHeight.md : density.controlHeight.sm, density.hitTarget)
  }

  /// Every option's value, the grouped ones in their groups' places.
  private var order: [String] {
    Self.rows(props.options).compactMap { $0.option?.value }
  }

  /// The chosen values, in the options' order: the app's when it holds the
  /// value, otherwise the list's own.
  private var values: [String] {
    let held: [String]
    switch props.value.or(own) {
    case .single(let value): held = [value]
    case .multiple(let values): held = values
    case nil: held = []
    }
    let chosen = order.filter(held.contains)
    return (props.multiple ?? false) ? chosen : Array(chosen.prefix(1))
  }

  private func choose(_ value: String) {
    let current = values
    let next: PMChoiceValue
    if props.multiple ?? false {
      let toggled = current.contains(value) ? current.filter { $0 != value } : current + [value]
      next = .multiple(order.filter(toggled.contains))
    } else {
      guard current.first != value else { return }
      next = .single(value)
    }
    own = next
    props.onChange?(next)
  }

  private func attributes(
    _ size: PMControlSize, chosen: [String], empty: Bool, disabled: Bool, invalid: Bool, required: Bool
  ) -> [String: String] {
    var attributes = ["size": size.rawValue]
    if props.multiple ?? false { attributes["multiple"] = "true" }
    if !chosen.isEmpty { attributes["selected"] = chosen.joined(separator: ",") }
    if empty { attributes["empty"] = "true" }
    if invalid { attributes["invalid"] = "true" }
    if disabled { attributes["disabled"] = "true" }
    if required { attributes["required"] = "true" }
    return attributes
  }

  /// One row of the list: a group's heading or an option.
  struct Row {
    let id: String
    var heading: String? = nil
    var option: PMListboxOption? = nil

    static func key(_ value: String) -> String { "option:\(value)" }
  }

  /// The options as rows, a group as its heading followed by its options.
  static func rows(_ entries: [PMListboxOptionEntry]) -> [Row] {
    entries.enumerated().flatMap { index, entry -> [Row] in
      switch entry {
      case .option(let option):
        return [Row(id: Row.key(option.value), option: option)]
      case .group(let group):
        return [Row(id: "group:\(index)", heading: group.label)]
          + group.options.map { Row(id: Row.key($0.value), option: $0) }
      }
    }
  }
}

/// An option's row: the label and the description, then the check column.
private struct PMListboxOptionRow: View {
  @Environment(\.pmTheme) private var theme
  let option: PMListboxOption
  let chosen: Bool
  let size: PMControlSize
  /// The row's least height, which the list's height is estimated from.
  let least: CGFloat
  let disabled: Bool
  let ruled: Bool
  let choose: @MainActor () -> Void

  var body: some View {
    let density = theme.defaultDensity
    let colors = theme.colors
    let metrics = PMControlMetrics(size, theme)

    Button(action: choose) {
      HStack(spacing: density.space.s3) {
        VStack(alignment: .leading, spacing: density.space.s1) {
          Text(option.label)
            .pmTextStyle(metrics.text)
            .foregroundStyle((disabled ? colors.textDisabled : colors.textPrimary).color)
          if let description = option.description {
            Text(description)
              .pmTextStyle(theme.text.xs)
              .foregroundStyle((disabled ? colors.textDisabled : colors.textSecondary).color)
          }
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        PMIconView(.confirm, size: .sm)
          .foregroundStyle((disabled ? colors.textDisabled : colors.accentText).color)
          .opacity(chosen ? 1 : 0)
      }
      .padding(.horizontal, metrics.padding)
      .padding(.vertical, density.space.s2)
      .frame(maxWidth: .infinity, minHeight: least, alignment: .leading)
      .contentShape(.rect)
    }
    .buttonStyle(PMListboxRowStyle())
    .disabled(disabled)
    .overlay(alignment: .top) {
      if ruled { PMRule(colors.borderSubtle) }
    }
    .accessibilityLabel(Text(option.label))
    .pmAccessibilityHint(option.description)
    .accessibilityAddTraits(chosen ? .isSelected : [])
    .pmMember("Listbox", attributes)
  }

  private var attributes: [String: String] {
    var found = ["part": "option", "value": option.value]
    if chosen { found["selected"] = "true" }
    if disabled { found["disabled"] = "true" }
    return found
  }
}

/// A row's press: the `bg.subtle` wash while pressed or under the pointer,
/// over the control duration.
private struct PMListboxRowStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    PMListboxRowPress(pressed: configuration.isPressed) { configuration.label }
  }
}

private struct PMListboxRowPress<Label: View>: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.isEnabled) private var enabled
  @State private var hovering = false
  let pressed: Bool
  @ViewBuilder let label: () -> Label

  var body: some View {
    let motion = theme.defaultMotion
    let active = enabled && (pressed || hovering)
    label()
      .background(active ? theme.colors.bgSubtle.color : .clear)
      .animation(motion.easing.standard.animation(duration: motion.duration.control), value: active)
      .onHover { hovering = $0 }
  }
}

/// A group's heading: Menu's label entry, `text.xs` in `text.muted`, upper
/// case, the field's padding across and `space.2` above and below.
private struct PMListboxHeading: View {
  @Environment(\.pmTheme) private var theme
  let label: String
  let ruled: Bool
  let size: PMControlSize

  var body: some View {
    Text(label)
      .textCase(.uppercase)
      .pmTextStyle(theme.text.xs)
      .foregroundStyle(theme.colors.textMuted.color)
      .padding(.horizontal, PMControlMetrics(size, theme).padding)
      .padding(.top, ruled ? theme.defaultDensity.space.s4 : theme.defaultDensity.space.s2)
      .padding(.bottom, theme.defaultDensity.space.s2)
      .frame(maxWidth: .infinity, alignment: .leading)
      .overlay(alignment: .top) {
        if ruled { PMRule(theme.colors.borderSubtle) }
      }
      .accessibilityAddTraits(.isHeader)
  }
}

/// Listbox's states, from the spec's States table.
public struct ListboxStates: PMStates {
  public let member = "Listbox"

  public init() {}

  private static let view = "Saved view"
  private static let columnsLabel = "Columns to export"

  private static let views: [PMListboxOptionEntry] = [
    .option(PMListboxOption(value: "open", label: "Open tickets")),
    .option(PMListboxOption(value: "mine", label: "Assigned to me")),
    .option(PMListboxOption(value: "waiting", label: "Waiting on customer")),
    .option(PMListboxOption(value: "solved", label: "Solved this week")),
  ]

  private static let columns: [PMListboxOptionEntry] = [
    .option(PMListboxOption(value: "id", label: "Ticket number")),
    .option(PMListboxOption(value: "subject", label: "Subject")),
    .option(PMListboxOption(value: "requester", label: "Requester")),
    .option(PMListboxOption(value: "assignee", label: "Assignee")),
    .option(PMListboxOption(value: "status", label: "Status")),
    .option(PMListboxOption(value: "updated", label: "Last updated")),
  ]

  private static let grouped: [PMListboxOptionEntry] = [
    .group(
      PMListboxOptionGroup(
        label: "Ticket",
        options: [
          PMListboxOption(value: "id", label: "Ticket number"),
          PMListboxOption(value: "subject", label: "Subject"),
          PMListboxOption(value: "status", label: "Status"),
        ])),
    .group(
      PMListboxOptionGroup(
        label: "People",
        options: [
          PMListboxOption(value: "requester", label: "Requester"),
          PMListboxOption(value: "assignee", label: "Assignee"),
        ])),
  ]

  private static let described: [PMListboxOptionEntry] = [
    .option(
      PMListboxOption(value: "csv", label: "CSV", description: "One row per ticket, for a spreadsheet.")),
    .option(PMListboxOption(value: "json", label: "JSON", description: "Every field, for another program.")),
    .option(PMListboxOption(value: "pdf", label: "PDF", description: "A printed report.", disabled: true)),
  ]

  private static let regions: [PMListboxOptionEntry] = [
    "Amsterdam", "Bangalore", "Cape Town", "Dublin", "Frankfurt", "Hong Kong", "Jakarta", "London",
    "Madrid", "Montreal", "Mumbai", "Oregon", "Paris", "São Paulo", "Seoul", "Singapore",
    "Stockholm", "Sydney", "Tokyo", "Zurich",
  ].map { .option(PMListboxOption(value: $0.lowercased(), label: $0)) }

  private static let long: [PMListboxOptionEntry] = [
    .option(
      PMListboxOption(
        value: "programme", label: "Customer support operations for Europe, the Middle East and Africa")),
    .option(
      PMListboxOption(
        value: "archive", label: "ticket-export-eu-west-1-production-customer-support-archive",
        description: "Holds the exports of the last twelve months, one unit for each region")),
  ]

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("one choice — nothing chosen", expect: ["label": Self.view, "size": "md", "selected": ""]) {
        PMListbox(props: PMListboxProps(options: Self.views, ariaLabel: Self.view))
      },
      PMStateEntry("one choice — an option chosen", expect: ["selected": "waiting"]) {
        PMListbox(
          props: PMListboxProps(options: Self.views, defaultValue: .single("waiting"), ariaLabel: Self.view))
      },
      PMStateEntry("several choices — nothing chosen", expect: ["multiple": "true", "selected": ""]) {
        PMListbox(props: PMListboxProps(options: Self.columns, multiple: true, ariaLabel: Self.columnsLabel))
      },
      PMStateEntry("several choices — three chosen", expect: ["selected": "id,subject,status"]) {
        PMListbox(
          props: PMListboxProps(
            options: Self.columns, multiple: true, defaultValue: .multiple(["status", "id", "subject"]),
            ariaLabel: Self.columnsLabel))
      },
      PMStateEntry("groups", expect: ["multiple": "true", "selected": "subject"]) {
        PMListbox(
          props: PMListboxProps(
            options: Self.grouped, multiple: true, defaultValue: .multiple(["subject"]),
            ariaLabel: Self.columnsLabel))
      },
      PMStateEntry("descriptions and a disabled option", expect: ["label": "Format"]) {
        PMListbox(props: PMListboxProps(options: Self.described, ariaLabel: "Format"))
      },
      PMStateEntry("a long list — the chosen option in view", expect: ["selected": "sydney"]) {
        PMListbox(props: PMListboxProps(options: Self.regions, defaultValue: .single("sydney"), ariaLabel: "Region"))
      },
      PMStateEntry("empty", expect: ["empty": "true", "label": Self.columnsLabel, "value": "No columns to add"]) {
        PMListbox(
          props: PMListboxProps(
            options: [], multiple: true, messages: PMListboxMessages(empty: "No columns to add"),
            ariaLabel: Self.columnsLabel))
      },
      PMStateEntry("small", expect: ["size": "sm", "selected": "mine"]) {
        PMListbox(
          props: PMListboxProps(options: Self.views, defaultValue: .single("mine"), size: .sm, ariaLabel: Self.view))
      },
      PMStateEntry("large", expect: ["size": "lg", "selected": "mine"]) {
        PMListbox(
          props: PMListboxProps(options: Self.views, defaultValue: .single("mine"), size: .lg, ariaLabel: Self.view))
      },
      PMStateEntry("invalid", expect: ["invalid": "true"]) {
        PMListbox(
          props: PMListboxProps(options: Self.columns, multiple: true, invalid: true, ariaLabel: Self.columnsLabel))
      },
      PMStateEntry("disabled", expect: ["disabled": "true", "selected": "subject"]) {
        PMListbox(
          props: PMListboxProps(
            options: Self.columns, multiple: true, defaultValue: .multiple(["subject"]), disabled: true,
            ariaLabel: Self.columnsLabel))
      },
      PMStateEntry(
        "via FormField — the field label names the list",
        expect: ["label": Self.columnsLabel, "required": "true", "selected": "id"]
      ) {
        PMListbox(
          props: PMListboxProps(
            options: Self.columns, multiple: true, defaultValue: .multiple(["id"]))
        )
        .environment(
          \.pmField,
          PMFieldContext(
            label: Self.columnsLabel, hint: "The file has one column for each.", required: true,
            invalid: false))
      },
      PMStateEntry("long labels at a narrow width", expect: ["selected": "archive"]) {
        PMListbox(props: PMListboxProps(options: Self.long, defaultValue: .single("archive"), ariaLabel: "Unit"))
      },
    ]
  }
}
