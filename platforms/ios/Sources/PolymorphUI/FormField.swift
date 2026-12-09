// FormField (`design/components/form-field.md`): one control with its label,
// help text and error, and the wiring between them.
//
// The web clones its child to inject `id`, `aria-describedby`,
// `aria-required` and `invalid`. A SwiftUI view cannot be cloned, so the field
// hands its control a `PMFieldContext` through the environment instead: the
// label the control is named by, the hint it is described by (the error, else
// the description), whether it is required, and whether it is invalid. Every
// control a field governs (Input, Textarea, SearchInput, Select, Checkbox,
// Switch) reads it. The visible label and messages are hidden from
// accessibility, because the control speaks them: its name is the label, and
// its hint is the message. In the other direction, the control reports
// whether it carries its label in its own row and whether it is disabled
// (`PMFieldControl`), which the web reads off the child element: a Checkbox or
// Switch takes the field's label as its row label and the field draws no label
// row, and a disabled control dims the label and the description.
//
// Column-labelled, the field is the label row (the label, the required marker,
// `labelEnd` at the far end), the description, the control and the error;
// row-labelled, it is the control's row, then the description and the error.
// The error replaces the description and slides in from above by one space
// step.
//
// `errorPresentation: .toast` keeps the label, the marker and the control's
// invalid state and draws no message. The web reports the message to its
// toast viewport; iOS has no viewport for a field to report to, so the app
// raises it as a `PMToast`. `required` has no accessibility trait on iOS: the
// marker is drawn and the control is not told. `id` is the name an
// ErrorSummary link gives the field: a link to `#<id>` moves focus to the
// field's control wherever the two are drawn (`PMFieldFocusBus`). An invalid field
// says so to the FormPage around it, which focuses the first one after a
// submit its handler refused.

import PolymorphTokens
import SwiftUI

public struct PMFormField: PMFormFieldRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var control = PMFieldControl()
  @Namespace private var place
  private let props: PMFormFieldProps

  public init(props: PMFormFieldProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let motion = theme.defaultMotion
    let error = props.error ?? ""
    let invalid = !error.isEmpty
    let inline = props.errorPresentation != .toast
    let description = invalid ? nil : props.description.flatMap { $0.isEmpty ? nil : $0 }
    let required = props.required ?? false
    let context = PMFieldContext(
      label: props.label, hint: invalid ? (inline ? error : nil) : description,
      required: required, invalid: invalid, id: props.id, place: place)

    VStack(alignment: .leading, spacing: space.s2) {
      if !control.rowLabelled {
        labelRow(required: required)
        if let description { message(description) }
      }
      props.children
        .environment(\.pmField, context)
      if control.rowLabelled, let description { message(description) }
      if invalid, inline {
        PMFieldErrorRow(text: error)
          .transition(
            reduceMotion ? .opacity : .opacity.combined(with: .offset(y: -space.s2)))
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .animation(motion.easing.enter.animation(duration: motion.duration.control), value: invalid)
    .onPreferenceChange(PMFieldControlKey.self) { control = $0 }
    // What the control reported is this field's; a container around the field reads nothing.
    .transformPreference(PMFieldControlKey.self) { $0 = PMFieldControl() }
    // A FormPage focuses the first invalid field after a refused submit.
    .preference(key: PMInvalidFieldsKey.self, value: invalid ? [place] : [])
    .accessibilityElement(children: .contain)
    .pmMember("FormField", attributes(invalid: invalid, required: required))
  }

  /// The label and its required marker at the start, `labelEnd` at the end.
  /// The label is not spoken here: it is the control's name. The label
  /// shrinks beside `labelEnd` down to its longest word, as the web's flex
  /// item does; where even that does not fit, as at the largest text sizes,
  /// `labelEnd` goes under the label at the start, `space.1` below, so no word
  /// breaks inside itself.
  private func labelRow(required: Bool) -> some View {
    let colors = theme.colors
    let space = theme.defaultDensity.space
    let label = PMRowLabel(label: props.label, required: required)
      .pmTextStyle(theme.text.sm)
      .foregroundStyle((control.disabled ? colors.textDisabled : colors.textPrimary).color)
      .accessibilityHidden(true)
    return Group {
      if let labelEnd = props.labelEnd {
        PMLabelEndRow(gap: space.s3, under: space.s1) {
          label
          labelEnd
            .pmTextStyle(theme.text.sm)
            .foregroundStyle(colors.textSecondary.color)
          // The label's longest word, each on a line of its own: its width is
          // the least the label takes beside `labelEnd`. Measured, not drawn.
          VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(words(required: required).enumerated()), id: \.offset) { _, word in
              Text(word).fixedSize()
            }
          }
          .pmTextStyle(theme.text.sm)
          .hidden()
          .accessibilityHidden(true)
        }
      } else {
        label.frame(maxWidth: .infinity, alignment: .leading)
      }
    }
  }

  /// The label's words, the required marker joined to the last, as a line
  /// break keeps it.
  private func words(required: Bool) -> [String] {
    var words = props.label.split(whereSeparator: \.isWhitespace).map(String.init)
    if required, let last = words.popLast() { words.append(last + " *") }
    return words
  }

  /// The description: `text.xs`, secondary, spoken as the control's hint.
  private func message(_ text: String) -> some View {
    let colors = theme.colors
    return Text(text)
      .pmTextStyle(theme.text.xs)
      .foregroundStyle((control.disabled ? colors.textDisabled : colors.textSecondary).color)
      .fixedSize(horizontal: false, vertical: true)
      .accessibilityHidden(true)
  }

  private func attributes(invalid: Bool, required: Bool) -> [String: String] {
    var attributes = ["kind": control.rowLabelled ? "row-labelled" : "field"]
    if let id = props.id { attributes["id"] = id }
    if invalid { attributes["invalid"] = "true" }
    if control.disabled { attributes["disabled"] = "true" }
    if required { attributes["required"] = "true" }
    return attributes
  }
}

/// FormField's states, from the spec's States table.
public struct FormFieldStates: PMStates {
  public let member = "FormField"

  public init() {}

  private static let subject = "Subject"
  private static let help = "One line, as the customer would say it."
  private static let missing = "A subject is required."
  private static let priorities: [PMSelectOptionEntry] = [
    .option(PMSelectOption(value: "urgent", label: "Urgent")),
    .option(PMSelectOption(value: "normal", label: "Normal")),
    .option(PMSelectOption(value: "low", label: "Low")),
  ]

  private static func subjectInput(disabled: Bool = false) -> PMContent {
    PMContent(
      PMInput(
        props: PMInputProps(
          disabled: disabled, defaultValue: disabled ? "Login loop" : nil,
          placeholder: "What went wrong?")))
  }

  private static var forgot: PMContent {
    PMContent(
      PMLink(
        props: PMLinkProps(
          href: "https://example.com/reset", variant: .standalone,
          children: "Forgot your password?")))
  }

  private static var password: PMContent {
    PMContent(PMInput(props: PMInputProps(type: .password)))
  }

  private static func select() -> PMContent {
    PMContent(
      PMSelect(props: PMSelectProps(options: Self.priorities, placeholder: "Choose one")))
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("plain", expect: ["kind": "field"]) {
        PMFormField(props: PMFormFieldProps(label: Self.subject, children: Self.subjectInput()))
      },
      PMStateEntry("described", expect: ["kind": "field"]) {
        PMFormField(
          props: PMFormFieldProps(
            label: Self.subject, description: Self.help, children: Self.subjectInput()))
      },
      PMStateEntry("required", expect: ["required": "true"]) {
        PMFormField(
          props: PMFormFieldProps(
            label: Self.subject, required: true, children: Self.subjectInput()))
      },
      PMStateEntry("labelEnd — the row has two ends") {
        PMFormField(
          props: PMFormFieldProps(
            label: "Password", labelEnd: Self.forgot, children: Self.password))
      },
      PMStateEntry(
        "labelEnd, required and in error — the row holds all three",
        expect: ["invalid": "true", "required": "true"]
      ) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Password", labelEnd: Self.forgot, error: "That password does not match.",
            required: true, children: Self.password))
      },
      PMStateEntry("error", expect: ["invalid": "true"]) {
        PMFormField(
          props: PMFormFieldProps(
            label: Self.subject, error: Self.missing, children: Self.subjectInput()))
      },
      PMStateEntry("error replaces description", expect: ["invalid": "true"]) {
        PMFormField(
          props: PMFormFieldProps(
            label: Self.subject, description: Self.help, error: Self.missing,
            children: Self.subjectInput()))
      },
      PMStateEntry(
        "error in a toast — the field stays invalid, no message", expect: ["invalid": "true"]
      ) {
        PMFormField(
          props: PMFormFieldProps(
            label: Self.subject, error: Self.missing, errorPresentation: .toast,
            children: Self.subjectInput()))
      },
      PMStateEntry("disabled control", expect: ["disabled": "true"]) {
        PMFormField(
          props: PMFormFieldProps(
            label: Self.subject, description: "Locked while the ticket is closed.",
            children: Self.subjectInput(disabled: true)))
      },
      PMStateEntry("with Textarea") {
        PMFormField(
          props: PMFormFieldProps(
            label: "What happened?",
            error: "Tell us what you were doing at the time.",
            children: PMContent(
              PMTextarea(props: PMTextareaProps(rows: 2, defaultValue: "It broke.")))))
      },
      PMStateEntry("with Select", expect: ["required": "true"]) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Priority", description: "How fast this needs an answer.", required: true,
            children: Self.select()))
      },
      PMStateEntry("with Select, in error", expect: ["invalid": "true"]) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Priority", error: "Pick a priority before sending.", required: true,
            children: Self.select()))
      },
      PMStateEntry("with SearchInput — the field is as wide as it is given") {
        PMFormField(
          props: PMFormFieldProps(
            label: "Search accounts",
            children: PMContent(
              PMSearchInput(props: PMSearchInputProps(placeholder: "Search accounts…")))))
      },
      PMStateEntry(
        "with Checkbox — the field label becomes the row label", expect: ["kind": "row-labelled"]
      ) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Email me about replies", description: "You can turn this off later.",
            children: PMContent(PMCheckbox(props: PMCheckboxProps()))))
      },
      PMStateEntry(
        "with Checkbox, in error", expect: ["kind": "row-labelled", "invalid": "true"]
      ) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Accept the terms", error: "You have to accept the terms to continue.",
            children: PMContent(PMCheckbox(props: PMCheckboxProps()))))
      },
      PMStateEntry(
        "required Checkbox — the row carries the marker",
        expect: ["kind": "row-labelled", "required": "true"]
      ) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Accept the terms", required: true,
            children: PMContent(PMCheckbox(props: PMCheckboxProps()))))
      },
      PMStateEntry("with Switch", expect: ["kind": "row-labelled"]) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Desktop notifications",
            children: PMContent(PMSwitch(props: PMSwitchProps()))))
      },
      PMStateEntry(
        "described Switch — the message sits below the row", expect: ["kind": "row-labelled"]
      ) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Send a daily digest",
            description:
              "One summary each morning instead of a notification per reply. Long enough to wrap, "
              + "because the message runs the full width of the field.",
            children: PMContent(PMSwitch(props: PMSwitchProps()))))
      },
    ]
  }
}

/// FormField's label row with `labelEnd`: the label, then `labelEnd` at the
/// row's end, centred on each other, while the label's longest word (the
/// third subview, measured and not drawn) fits beside `labelEnd`; otherwise
/// the label across the row and `labelEnd` under it at the start, `under`
/// below.
private struct PMLabelEndRow: Layout {
  let gap: CGFloat
  let under: CGFloat

  private struct Sizes {
    let width: CGFloat
    let label: CGSize
    let end: CGSize
    let beside: Bool
  }

  private func sizes(_ proposal: ProposedViewSize, _ subviews: Subviews) -> Sizes {
    let whole = subviews[1].sizeThatFits(.unspecified)
    let word = subviews[2].sizeThatFits(.unspecified).width
    let ideal = subviews[0].sizeThatFits(.unspecified).width
    let width = proposal.width ?? (ideal + gap + whole.width)
    let beside = word + gap + whole.width <= width
    let room = beside ? max(0, width - gap - whole.width) : width
    let label = subviews[0].sizeThatFits(ProposedViewSize(width: room, height: nil))
    // Beside the label `labelEnd` keeps its one line; under it, it wraps to
    // the row's width rather than run past the field.
    let end = beside ? whole : subviews[1].sizeThatFits(ProposedViewSize(width: width, height: nil))
    return Sizes(width: width, label: label, end: end, beside: beside)
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let found = sizes(proposal, subviews)
    let height =
      found.beside
      ? max(found.label.height, found.end.height) : found.label.height + under + found.end.height
    return CGSize(width: found.width, height: height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let found = sizes(ProposedViewSize(width: bounds.width, height: nil), subviews)
    if found.beside {
      let height = max(found.label.height, found.end.height)
      subviews[0].place(
        at: CGPoint(x: bounds.minX, y: bounds.minY + (height - found.label.height) / 2),
        proposal: ProposedViewSize(found.label))
      subviews[1].place(
        at: CGPoint(
          x: bounds.maxX - found.end.width, y: bounds.minY + (height - found.end.height) / 2),
        proposal: ProposedViewSize(found.end))
    } else {
      subviews[0].place(at: bounds.origin, proposal: ProposedViewSize(found.label))
      subviews[1].place(
        at: CGPoint(x: bounds.minX, y: bounds.minY + found.label.height + under),
        proposal: ProposedViewSize(found.end))
    }
    subviews[2].place(at: bounds.origin, proposal: .unspecified)
  }
}
