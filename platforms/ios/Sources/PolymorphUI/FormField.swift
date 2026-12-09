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
  /// The label is not spoken here: it is the control's name.
  private func labelRow(required: Bool) -> some View {
    let colors = theme.colors
    return HStack(alignment: .center, spacing: theme.defaultDensity.space.s3) {
      PMRowLabel(label: props.label, required: required)
        .pmTextStyle(theme.text.sm)
        .foregroundStyle((control.disabled ? colors.textDisabled : colors.textPrimary).color)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityHidden(true)
      if let labelEnd = props.labelEnd {
        labelEnd
          .pmTextStyle(theme.text.sm)
          .foregroundStyle(colors.textSecondary.color)
          .fixedSize()
      }
    }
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
