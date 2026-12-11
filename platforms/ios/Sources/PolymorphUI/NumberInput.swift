// NumberInput (`design/components/number-input.md`): a field that holds,
// formats and steps a number. Input's container in every state (`PMFieldBox`),
// with Input's affixes, and the stepper pair inside its trailing end: step
// down, then step up, each the small control height wide and the field's own
// height tall, in the embedded-button recipe; a stepper that cannot move, at
// `min` or `max`, is disabled and dimmed while the other keeps working.
//
// The text is a SwiftUI `TextField` whose typing is a draft, and the value is
// committed on Return, when the field loses focus and when a Button or
// ProviderButton is pressed, before the press's own action (`PMEditing`),
// because a tap moves no focus and the number pad has no Return key; the web
// commits on blur and Enter. The draft is read by the format's own parse
// strategy, else as a plain number in the locale: the committed number is
// clamped to `min` and `max`, an empty field commits `nil`, and text that does
// not read as a number restores the last committed value, so `onChange` only
// ever reports a number or `nil`. `format` formats the shown text in the
// field's locale, `locale` when it is given and the environment's otherwise,
// which reads typed text too: `decimal` (the default), `percent`, which shows a ratio
// multiplied by 100 and steps by 0.01 unless `step` is set, or `currency` in
// its ISO 4217 code, written as `currencyDisplay` says (the locale's symbol,
// the narrow symbol, the code or the name, as a chart writes it);
// `maximumFractionDigits` caps the fraction. A currency field reads a figure
// written with any of its currency's marks: Foundation's currency parse reads
// the symbol, the code and the name but not a narrow symbol that differs from
// the symbol ("$" in British English), so text it does not read is read again
// with the currency's marks taken out. The steppers
// snap to `step` (1 by default), from the draft when it reads as a number, and
// commit as they fire. `onBlur` fires after the commit, so touched validation
// reads the committed number.
//
// VoiceOver steps the field with its adjustable action, the counterpart of
// the arrow keys, and the steppers are buttons named by `messages`, or else
// "Increase" and "Decrease". `readOnly` shows the formatted value as selectable text with no
// steppers, because a value that cannot be edited cannot be stepped; a
// disabled field keeps its steppers, disabled, so the frame keeps its shape.
// `name`, `id` and the `aria-*by` ids have no SwiftUI counterpart.

import PolymorphTokens
import SwiftUI

public struct PMNumberInput: PMNumberInputRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmField) private var field
  @Environment(\.locale) private var environmentLocale
  @FocusState private var focused: Bool
  /// The committed number while the app does not hold it.
  @State private var kept: Double?
  /// The text being typed, until it commits.
  @State private var typed: String?
  private let props: PMNumberInputProps

  public init(props: PMNumberInputProps) {
    self.props = props
    _kept = State(initialValue: props.defaultValue)
  }

  public var body: some View {
    let size = props.size ?? .md
    let metrics = PMControlMetrics(size, theme)
    let disabled = props.disabled ?? false
    let readOnly = props.readOnly ?? false
    let invalid = (props.invalid ?? false) || (field?.invalid ?? false)
    let colors = theme.colors
    let current = value

    HStack(spacing: metrics.gap) {
      if let prefix = props.prefix { affix(prefix, disabled: disabled) }
      if readOnly {
        Text(current.map(formatted) ?? "")
          .lineLimit(1)
          .textSelection(.enabled)
          .modifier(
            PMReadOnlyValue(
              name: name ?? "", value: current.map(formatted) ?? "", height: metrics.height))
      } else {
        PMNumberField(name: name ?? "", text: text, placeholder: props.placeholder)
          .focused($focused)
          .onSubmit { commitTyped() }
          .pmFocusWhenNamed($focused)
          .disabled(disabled)
          .tint(colors.accentText.color)
          .pmFieldHint(invalid: invalid, field?.hint)
          .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: stepBy(1)
            case .decrement: stepBy(-1)
            @unknown default: break
            }
          }
          // The field's element is its part of the box, grown to the hit
          // target, as Input's is, and not its one line of text: UIKit takes
          // the frame of the container that holds the field alone.
          .frame(maxWidth: .infinity, minHeight: metrics.height)
          .pmHitTargetOutset()
          .accessibilityElement(children: .contain)
      }
      if let suffix = props.suffix { affix(suffix, disabled: disabled) }
      if !readOnly {
        HStack(spacing: 0) {
          stepper(
            .down, by: -1, label: props.messages?.decrement ?? PMStrings.numberInputDecrement,
            height: metrics.height, disabled: disabled || !canStep(-1))
          stepper(
            .up, by: 1, label: props.messages?.increment ?? PMStrings.numberInputIncrement,
            height: metrics.height, disabled: disabled || !canStep(1))
        }
      }
    }
    .pmTextStyle(metrics.text)
    .foregroundStyle(
      (disabled ? colors.textDisabled : readOnly ? colors.textSecondary : colors.textPrimary).color
    )
    .padding(.leading, metrics.padding)
    .padding(.trailing, readOnly ? metrics.padding : 0)
    .frame(minHeight: metrics.height)
    .modifier(
      PMFieldBox(invalid: invalid, disabled: disabled, readOnly: readOnly, focused: focused))
    .pmHitTarget()
    // A tap in the frame outside the steppers focuses the field; a stepper's tap is its own.
    .pmOpensOnTap(!disabled && !readOnly) { focused = true }
    .onChange(of: focused) { _, now in
      if now {
        props.onFocus?()
      } else {
        // The commit settles first, so touched validation reads the committed number.
        commitTyped()
        props.onBlur?()
      }
    }
    // A press of a Button commits the number being typed before its action.
    .pmHoldsCommit(typed != nil) { commitTyped() }
    .accessibilityElement(children: .contain)
    .pmMember(
      "NumberInput", attributes(size, invalid: invalid, disabled: disabled, readOnly: readOnly))
    .preference(key: PMFieldControlKey.self, value: PMFieldControl(disabled: disabled))
  }

  /// The committed number: the controlled `value` when given (`nil` inside it
  /// is the empty field), otherwise the field's own.
  private var value: Double? {
    props.value.or(kept)
  }

  /// The text the field shows: the draft while there is one, otherwise the
  /// committed number formatted. Setting the shown text unchanged starts no
  /// draft, so a field that is focused and left reports nothing.
  private var text: Binding<String> {
    Binding {
      typed ?? value.map(formatted) ?? ""
    } set: { next in
      if typed == nil, next == (value.map(formatted) ?? "") { return }
      typed = next
    }
  }

  /// The draft read as a number, clamped: `nil` inside for an empty draft,
  /// and `nil` for a draft that does not read as a number.
  private func read(_ text: String) -> Double?? {
    let trimmed = text.trimmingCharacters(in: .whitespaces)
    if trimmed.isEmpty { return .some(nil) }
    guard let number = PMNumberField.number(trimmed, format: props.format, locale: locale) else {
      return .none
    }
    return .some(clamped(number))
  }

  /// The draft commits: an empty one as `nil`, one that does not read as a
  /// number restores the committed value.
  private func commitTyped() {
    guard let draft = typed else { return }
    typed = nil
    if let next = read(draft) { commit(next) }
  }

  private func commit(_ next: Double?) {
    typed = nil
    guard next != value else { return }
    kept = next
    props.onChange?(next)
  }

  /// The number a stepper starts from: the draft when it reads as one,
  /// otherwise the committed number.
  private var base: Double? {
    guard let typed, let number = read(typed) else { return value }
    return number
  }

  private var step: Double {
    props.step ?? (props.format?.style == .percent ? 0.01 : 1)
  }

  private func clamped(_ number: Double) -> Double {
    min(props.max ?? .infinity, max(props.min ?? -.infinity, number))
  }

  /// The next value a stepper gives: the next multiple of the step in its
  /// direction, then clamped. An empty field steps to `min`, or to zero.
  private func stepped(_ direction: Double) -> Double {
    guard let base else { return clamped(props.min ?? 0) }
    let ratio = base / step
    // A value on the step moves a whole step; one between steps snaps to the next.
    let onStep = abs(ratio - ratio.rounded()) < 1e-9
    let index =
      onStep ? ratio.rounded() + direction : ratio.rounded(direction > 0 ? .up : .down)
    return clamped(index * step)
  }

  private func canStep(_ direction: Double) -> Bool {
    guard let current = base else { return true }
    return stepped(direction) != current
  }

  private func stepBy(_ direction: Double) {
    guard !(props.disabled ?? false), !(props.readOnly ?? false) else { return }
    commit(stepped(direction))
  }

  /// A stepper, identified as the member's `decrement` or `increment` part,
  /// so a UI test finds it and the harness reads whether it is disabled.
  private func stepper(
    _ role: PMIconRole, by direction: Double, label: String, height: CGFloat, disabled: Bool
  ) -> some View {
    Button {
      stepBy(direction)
    } label: {
      PMIconView(role, size: props.size ?? .md)
    }
    .buttonStyle(
      PMEmbeddedButtonStyle(side: height, width: theme.defaultDensity.controlHeight.sm))
    .disabled(disabled)
    .accessibilityLabel(Text(label))
    .pmMember(
      "NumberInput",
      ["part": direction < 0 ? "decrement" : "increment"].merging(
        disabled ? ["disabled": "true"] : [:], uniquingKeysWith: { a, _ in a }))
  }

  /// The locale the field writes and reads its number in: `locale`, else the
  /// environment's.
  private var locale: Locale {
    props.locale.map(Locale.init(identifier:)) ?? environmentLocale
  }

  /// The name the field is spoken by: its own `ariaLabel`, else its FormField's label.
  private var name: String? {
    props.ariaLabel ?? field?.label ?? props.placeholder
  }

  private func formatted(_ number: Double) -> String {
    PMNumberField.text(number, format: props.format, locale: locale)
  }

  /// A prefix or suffix: muted, not part of the value, and not spoken.
  private func affix(_ text: String, disabled: Bool) -> some View {
    Text(text)
      .lineLimit(1)
      .fixedSize()
      .foregroundStyle((disabled ? theme.colors.textDisabled : theme.colors.textMuted).color)
      .accessibilityHidden(true)
  }

  private func attributes(_ size: PMControlSize, invalid: Bool, disabled: Bool, readOnly: Bool)
    -> [String: String]
  {
    var attributes = ["size": size.rawValue]
    if invalid { attributes["invalid"] = "true" }
    if disabled { attributes["disabled"] = "true" }
    if readOnly { attributes["readonly"] = "true" }
    // The committed number, as written for a machine, and the text the field
    // shows and speaks: the web's `aria-valuenow` and `aria-valuetext`.
    if let number = value {
      attributes["valuenow"] = number.formatted(
        .number.grouping(.never).locale(Locale(identifier: "en_US_POSIX")))
      attributes["valuetext"] = formatted(number)
    }
    if let prefix = props.prefix { attributes["prefix"] = prefix }
    if let suffix = props.suffix { attributes["suffix"] = suffix }
    return attributes
  }
}

/// The text field: the draft as text, which NumberInput reads and commits.
private struct PMNumberField: View {
  @Environment(\.pmTheme) private var theme
  let name: String
  @Binding var text: String
  let placeholder: String?

  var body: some View {
    let prompt = placeholder.map { Text($0).foregroundStyle(theme.colors.textMuted.color) }
    TextField(name, text: $text, prompt: prompt)
      .textFieldStyle(.plain)
      .lineLimit(1)
      .pmEntryName(name)
      #if os(iOS)
        .keyboardType(.decimalPad)
        .autocorrectionDisabled(true)
      #endif
  }

  /// Typed text as a number: read by the format's parse strategy, which
  /// takes the text the field shows ("$29.00", "90%"), else as a plain number
  /// in the locale, a percent's as the ratio, a currency's with its marks
  /// taken out. `nil` when none reads it.
  static func number(_ text: String, format: PMNumberFormat?, locale: Locale) -> Double? {
    let plain = FloatingPointFormatStyle<Double>.number.locale(locale)
    switch format?.style ?? .decimal {
    case .decimal:
      return try? plain.parseStrategy.parse(text)
    case .percent:
      let style = FloatingPointFormatStyle<Double>.Percent.percent.locale(locale)
      return (try? style.parseStrategy.parse(text))
        ?? (try? plain.parseStrategy.parse(text)).map { $0 / 100 }
    case .currency:
      let style = currency(format, locale)
      if let number = try? style.parseStrategy.parse(text) { return number }
      let bare = marks(format, locale).reduce(text) { text, mark in
        text.replacingOccurrences(of: mark, with: "")
      }
      return try? plain.parseStrategy.parse(bare.trimmingCharacters(in: .whitespaces))
    }
  }

  /// The currency format: the format's currency, written as its
  /// `currencyDisplay` says.
  private static func currency(_ format: PMNumberFormat?, _ locale: Locale)
    -> FloatingPointFormatStyle<Double>.Currency
  {
    FloatingPointFormatStyle<Double>.Currency(
      code: format?.currency ?? locale.currency?.identifier ?? "", locale: locale
    ).presentation(
      PMChartText.presentation(
        format?.currencyDisplay.flatMap { PMValueFormatCurrencyDisplay(rawValue: $0.rawValue) }))
  }

  /// Every way the locale writes the format's currency, the longest first:
  /// its symbol, narrow symbol, code and name, each in the singular and the
  /// plural, read off whole and fractional figures as the text before the
  /// first digit and after the last.
  private static func marks(_ format: PMNumberFormat?, _ locale: Locale) -> [String] {
    let code = format?.currency ?? locale.currency?.identifier ?? ""
    let presentations: [CurrencyFormatStyleConfiguration.Presentation] = [
      .standard, .narrow, .isoCode, .fullName,
    ]
    // Spaces, and the marks that set the direction of right-to-left text.
    let around = CharacterSet.whitespaces.union(
      CharacterSet(charactersIn: "\u{200E}\u{200F}\u{061C}"))
    var found = Set<String>()
    for presentation in presentations {
      let style = FloatingPointFormatStyle<Double>.Currency(code: code, locale: locale)
        .presentation(presentation)
      for sample in [1.0, 2.0, 5.0, 1.5] {
        let whole = sample.formatted(style.precision(.fractionLength(0...2)))
        for written in [whole, sample.formatted(style)] {
          let characters = Array(written)
          guard let first = characters.firstIndex(where: \.isNumber),
            let last = characters.lastIndex(where: \.isNumber)
          else { continue }
          for part in [characters[..<first], characters[(last + 1)...]] {
            let mark = String(part).trimmingCharacters(in: around)
            if !mark.isEmpty { found.insert(mark) }
          }
        }
      }
    }
    return found.sorted { $0.count > $1.count }
  }

  /// A number as the field shows it.
  static func text(_ number: Double, format: PMNumberFormat?, locale: Locale) -> String {
    let digits = format?.maximumFractionDigits.map { 0...Int($0) }
    switch format?.style ?? .decimal {
    case .decimal:
      let style = FloatingPointFormatStyle<Double>.number.locale(locale)
      return number.formatted(digits.map { style.precision(.fractionLength($0)) } ?? style)
    case .percent:
      let style = FloatingPointFormatStyle<Double>.Percent.percent.locale(locale)
      return number.formatted(digits.map { style.precision(.fractionLength($0)) } ?? style)
    case .currency:
      let style = currency(format, locale)
      return number.formatted(digits.map { style.precision(.fractionLength($0)) } ?? style)
    }
  }
}

/// NumberInput's states, from the spec's States table. The formatted entries
/// are laid out in American English, so the text they promise is the same on
/// every machine; the `locale` entries are laid out in another locale than the
/// one they pass, so the prop is what writes their text.
public struct NumberInputStates: PMStates {
  public let member = "NumberInput"

  public init() {}

  private static let american = Locale(identifier: "en_US")
  private static let indian = Locale(identifier: "en_IN")

  /// A deal's value in dollars, written and read in `locale`.
  private static func dealValue(_ locale: String) -> PMNumberInputProps {
    PMNumberInputProps(
      defaultValue: 184_000,
      format: PMNumberFormat(currency: "USD", maximumFractionDigits: 0, style: .currency),
      locale: locale, ariaLabel: "Deal value")
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "rest md",
        expect: [
          "size": "md", "valuenow": "",
          "contains": "NumberInput[part=decrement],NumberInput[part=increment]",
        ]
      ) {
        PMNumberInput(
          props: PMNumberInputProps(placeholder: "0", ariaLabel: "Agents on this plan"))
      },
      PMStateEntry("with value", expect: ["valuenow": "5", "valuetext": "5"]) {
        PMNumberInput(
          props: PMNumberInputProps(defaultValue: 5, min: 1, step: 1, ariaLabel: "Agents"))
        .environment(\.locale, Self.american)
      },
      PMStateEntry(
        "at the rail — step down disabled",
        expect: [
          "valuenow": "1",
          "contains":
            "NumberInput[part=decrement disabled=true],NumberInput[part=increment disabled=]",
        ]
      ) {
        PMNumberInput(props: PMNumberInputProps(defaultValue: 1, min: 1, ariaLabel: "Agents"))
      },
      PMStateEntry(
        "currency — the per-seat price", expect: ["valuenow": "29", "valuetext": "$29.00"]
      ) {
        PMNumberInput(
          props: PMNumberInputProps(
            defaultValue: 29, format: PMNumberFormat(currency: "USD", style: .currency),
            ariaLabel: "Price per seat"))
        .environment(\.locale, Self.american)
      },
      PMStateEntry(
        "a currency written as its code — the same price where the product writes codes",
        expect: ["valuenow": "29"]
      ) {
        PMNumberInput(
          props: PMNumberInputProps(
            defaultValue: 29,
            format: PMNumberFormat(currency: "USD", currencyDisplay: .code, style: .currency),
            ariaLabel: "Price per seat"))
        .environment(\.locale, Self.american)
      },
      PMStateEntry(
        "locale — en-US, the product's own, on a phone set to India",
        expect: ["valuenow": "184000", "valuetext": "$184,000"]
      ) {
        PMNumberInput(props: Self.dealValue("en-US"))
          .environment(\.locale, Self.indian)
      },
      PMStateEntry(
        "locale — de-DE", expect: ["valuenow": "184000", "valuetext": "184.000\u{00A0}$"]
      ) {
        PMNumberInput(props: Self.dealValue("de-DE"))
          .environment(\.locale, Self.american)
      },
      PMStateEntry(
        "locale — en-IN", expect: ["valuenow": "184000", "valuetext": "$1,84,000"]
      ) {
        PMNumberInput(props: Self.dealValue("en-IN"))
          .environment(\.locale, Self.american)
      },
      PMStateEntry(
        "percent — the CSAT target, stepping by 0.01",
        expect: ["valuenow": "0.9", "valuetext": "90%"]
      ) {
        PMNumberInput(
          props: PMNumberInputProps(
            defaultValue: 0.9, format: PMNumberFormat(style: .percent), ariaLabel: "CSAT target"))
        .environment(\.locale, Self.american)
      },
      PMStateEntry("affixed — hours", expect: ["valuenow": "4", "suffix": "hrs"]) {
        PMNumberInput(
          props: PMNumberInputProps(defaultValue: 4, suffix: "hrs", ariaLabel: "First response"))
      },
      PMStateEntry("sm", expect: ["size": "sm"]) {
        PMNumberInput(props: PMNumberInputProps(defaultValue: 5, size: .sm, ariaLabel: "Agents"))
      },
      PMStateEntry("invalid", expect: ["invalid": "true"]) {
        PMNumberInput(props: PMNumberInputProps(defaultValue: 0, invalid: true, ariaLabel: "Agents"))
      },
      PMStateEntry("disabled — the steppers disabled with it", expect: ["disabled": "true"]) {
        PMNumberInput(props: PMNumberInputProps(defaultValue: 5, disabled: true, ariaLabel: "Agents"))
      },
      PMStateEntry("readOnly — no steppers", expect: ["readonly": "true"]) {
        PMNumberInput(props: PMNumberInputProps(defaultValue: 5, readOnly: true, ariaLabel: "Agents"))
      },
      PMStateEntry("readOnly currency — the formatted text", expect: ["readonly": "true"]) {
        PMNumberInput(
          props: PMNumberInputProps(
            defaultValue: 1234.5, format: PMNumberFormat(currency: "USD", style: .currency),
            readOnly: true, ariaLabel: "Price per seat"))
      },
    ]
  }
}
