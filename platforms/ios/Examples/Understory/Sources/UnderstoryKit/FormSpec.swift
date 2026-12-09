// A form artifact drawn from the spec Fern wrote. The web draws it with
// ScreenView, the run-time renderer; iOS has none, so this reads the same
// `polymorph-screen/1` document and draws the members the web's renderer allows
// a form artifact, each from the SwiftUI member of the same name. A field keeps
// its value under its `name`, and the Button bound to `onSubmit` hands the
// values over, as the web's `onAction` does. A part it cannot draw is listed, as
// the web lists a fault.

import PolymorphUI
import SwiftUI

/// What the form handed over: every named value, and the names the person changed.
struct FormAnswers: Equatable, Sendable {
  var values: JSONValue
  var changed: [String]

  /// The prompt that sends them to Fern, as the web words it.
  func prompt(_ title: String) -> String {
    let body: JSONValue = .object([
      JSONValue.Member("values", values),
      JSONValue.Member("changed", .array(changed.map { .string($0) })),
    ])
    return "\(Words.Artifact.answers(title)): \(body.compact)"
  }
}

enum FormSpecs {
  /// The members a form artifact may use, the web's list (`apps/research/src/parts/ArtifactViews.tsx`).
  static let members: Set<String> = [
    "Stack", "Inline", "Grid", "Card", "Heading", "Text", "Badge", "Alert", "Separator", "Button",
    "FormField",
    "Input", "Textarea", "NumberInput", "Select", "RadioGroup", "Checkbox", "CheckboxGroup",
    "Switch",
    "SegmentedControl", "Rating", "Slider",
  ]

  /// The spec's root, or nil when the text is not a spec.
  static func root(_ text: String) -> JSONValue? {
    guard let spec = try? JSONValue.parse(text), let root = spec["root"], root.members != nil else {
      return nil
    }
    return root
  }

  /// The values the fields start with, by name, in the order the fields come.
  static func defaults(_ node: JSONValue) -> [JSONValue.Member] {
    guard node.members != nil else { return [] }
    var out: [JSONValue.Member] = []
    let props = node.props
    if let name = props.text("name") {
      let value: JSONValue =
        switch node.component {
        case "Checkbox", "Switch": .bool(props.flag("defaultChecked") ?? false)
        case "NumberInput", "Rating", "Slider":
          props.number("defaultValue").map { .number($0) } ?? .null
        case "CheckboxGroup": props["defaultValue"]?.elements.map { .array($0) } ?? .array([])
        case "Select", "RadioGroup":
          props["defaultValue"].flatMap { $0.stringValue.map { .string($0) } } ?? .null
        default: props["defaultValue"].flatMap(\.scalar) ?? .string("")
        }
      out.append(JSONValue.Member(name, value))
    }
    for child in node.children { out += defaults(child) }
    return out
  }

  /// Every part the form cannot draw, by its path, as the web's `onFault` reports them.
  static func faults(_ node: JSONValue, _ path: String = "root") -> [String] {
    guard node.members != nil else { return [] }
    var out: [String] = []
    if let name = node.component, !members.contains(name) {
      out.append("\(path): \(Words.Artifact.notAllowed(name))")
    }
    for (index, child) in node.children.enumerated() {
      out += faults(child, "\(path).children[\(index)]")
    }
    return out
  }

  /// The answers once the person submits: every value, and the names whose value moved off its default.
  static func answers(_ values: [JSONValue.Member], defaults: [JSONValue.Member]) -> FormAnswers {
    let start = Dictionary(
      defaults.map { ($0.key, $0.value) }, uniquingKeysWith: { first, _ in first })
    return FormAnswers(
      values: .object(values),
      changed: values.filter { start[$0.key] != $0.value }.map(\.key).sorted())
  }
}

extension JSONValue {
  fileprivate var props: JSONValue { self["props"] ?? .object([]) }
  fileprivate var component: String? { self["component"]?.stringValue }
  fileprivate var children: [JSONValue] { self["children"]?.elements ?? [] }

  fileprivate func text(_ key: String) -> String? {
    switch self[key] {
    case .string(let text): text
    case .number(let number): number.rounded() == number ? String(Int(number)) : String(number)
    default: nil
    }
  }

  fileprivate func number(_ key: String) -> Double? {
    if case .number(let number) = self[key] { return number }
    return nil
  }

  fileprivate func flag(_ key: String) -> Bool? {
    if case .bool(let flag) = self[key] { return flag }
    return nil
  }

  /// A string, number or flag as it is, and nothing else.
  fileprivate var scalar: JSONValue? {
    switch self {
    case .string, .number, .bool: self
    default: nil
    }
  }

  /// A literal option list, each entry an `$object`.
  fileprivate var options: [(value: String, label: String)] {
    (self["options"]?.elements ?? []).compactMap { entry in
      let fields = entry["$object"] ?? entry
      guard let value = fields.text("value") else { return nil }
      return (value, fields.text("label") ?? value)
    }
  }

  /// The text a member's children spell, for the members that take words.
  fileprivate var words: String { children.compactMap(\.stringValue).joined(separator: " ") }
}

/// Draws a spec's root, or says it could not be read. A new `text` starts again from its defaults.
struct FormSpecView: View {
  let text: String
  let onSubmit: @MainActor (FormAnswers) -> Void
  @State private var values: [JSONValue.Member] = []
  @State private var started: String?

  var body: some View {
    if let root = FormSpecs.root(text) {
      let faults = FormSpecs.faults(root)
      PMStack(gap: .s4) {
        node(root)
        if !faults.isEmpty {
          PMAlert(tone: .warning, title: Words.Artifact.faults(faults.count)) {
            PMStack(gap: .s1) {
              ForEach(faults, id: \.self) { PMText($0, size: .sm) }
            }
          }
        }
      }
      .onAppear { start(root) }
      .onChange(of: text) { start(root) }
    } else {
      PMAlert(Words.Artifact.unreadableSpec, tone: .warning)
    }
  }

  private func start(_ root: JSONValue) {
    guard started != text else { return }
    started = text
    values = FormSpecs.defaults(root)
  }

  private func value(_ name: String?) -> JSONValue? {
    guard let name else { return nil }
    return values.first { $0.key == name }?.value
  }

  private func set(_ name: String?, _ value: JSONValue) {
    guard let name else { return }
    if let index = values.firstIndex(where: { $0.key == name }) {
      values[index].value = value
    } else {
      values.append(JSONValue.Member(name, value))
    }
  }

  private func submit() {
    guard let root = FormSpecs.root(text) else { return }
    onSubmit(FormSpecs.answers(values, defaults: FormSpecs.defaults(root)))
  }

  private func gap(_ props: JSONValue) -> PMSpaceStep {
    PMSpaceStep.allCases.first { Double($0.rawValue) == props.number("gap") } ?? .s3
  }

  private func children(_ node: JSONValue) -> some View {
    ForEach(Array(node.children.enumerated()), id: \.offset) { _, child in
      if let words = child.stringValue {
        PMText(words)
      } else {
        AnyView(self.node(child))
      }
    }
  }

  @ViewBuilder
  private func node(_ node: JSONValue) -> some View {
    let props = node.props
    let name = props.text("name")
    switch node.component {
    case "Stack", "Grid":
      PMStack(gap: gap(props)) { children(node) }
    case "Inline":
      PMInline(gap: gap(props), wrap: true) { children(node) }
    case "Card":
      PMCard(title: props.text("title"), description: props.text("description")) {
        PMStack(gap: .s4) { children(node) }
      }
    case "Heading":
      PMHeading(node.words, level: .level3)
    case "Text":
      PMText(
        node.words, size: props.text("size") == "sm" ? .sm : nil,
        tone: props.text("tone") == "secondary" ? .secondary : nil)
    case "Badge":
      PMBadge(
        props.text("label") ?? node.words,
        tone: props.text("tone").flatMap(PMBadgeTone.init(rawValue:)))
    case "Alert":
      PMAlert(
        node.words, tone: props.text("tone").flatMap(PMAlertTone.init(rawValue:)),
        title: props.text("title"))
    case "Separator":
      PMSeparator()
    case "Button":
      let submits = props["onClick"]?.text("$") == "onSubmit" || props.text("type") == "submit"
      PMButton(
        label: props.text("label") ?? node.words, appearance: .solidAccent,
        icon: props.text("icon").map(iconOf),
        onClick: { if submits { submit() } })
    case "FormField":
      PMFormField(label: props.text("label") ?? "", description: props.text("description")) {
        children(node)
      }
    case "Input":
      PMInput(
        value: value(name)?.stringValue ?? "", onChange: { set(name, .string($0)) },
        placeholder: props.text("placeholder"), name: name, prefix: props.text("prefix"),
        suffix: props.text("suffix"))
    case "Textarea":
      PMTextarea(
        rows: props.number("rows"), value: value(name)?.stringValue ?? "",
        onChange: { set(name, .string($0)) }, placeholder: props.text("placeholder"), name: name)
    case "NumberInput":
      PMNumberInput(
        value: {
          if case .number(let number) = value(name) { return number } else { return nil }
        }(),
        onChange: { set(name, $0.map { .number($0) } ?? .null) },
        min: props.number("min"), max: props.number("max"), step: props.number("step"),
        prefix: props.text("prefix"), suffix: props.text("suffix"))
    case "Select":
      PMSelect(
        options: props.options.map { option($0.value, $0.label) },
        placeholder: props.text("placeholder"), value: value(name)?.stringValue,
        onChange: { set(name, $0.map { .string($0) } ?? .null) }, name: name,
        ariaLabel: props.text("aria-label"))
    case "RadioGroup":
      PMRadioGroup(
        options: props.options.map { PMRadioOption(value: $0.value, label: $0.label) },
        value: value(name)?.stringValue, onChange: { set(name, .string($0)) },
        orientation: props.text("orientation") == "horizontal" ? .horizontal : nil)
    case "CheckboxGroup":
      PMCheckboxGroup(
        options: props.options.map { PMCheckboxGroupOption(value: $0.value, label: $0.label) },
        value: value(name)?.elements?.compactMap(\.stringValue) ?? [],
        onChange: { set(name, .array($0.map { .string($0) })) })
    case "Checkbox":
      PMCheckbox(
        label: props.text("label"), checked: value(name) == .bool(true) ? .checked : .unchecked,
        onCheckedChange: { set(name, .bool($0 == .checked)) })
    case "Switch":
      PMSwitch(
        label: props.text("label"), checked: value(name) == .bool(true),
        onCheckedChange: { set(name, .bool($0)) })
    case "SegmentedControl":
      PMSegmentedControl(
        options: props.options.map { PMSegmentedControlOption(value: $0.value, label: $0.label) },
        label: props.text("label") ?? name ?? "", value: value(name)?.stringValue,
        onChange: { set(name, .string($0)) })
    case "Rating":
      PMRating(
        label: props.text("label") ?? name ?? "",
        value: {
          if case .number(let number) = value(name) { return number } else { return nil }
        }(),
        onChange: { set(name, $0.map { .number($0) } ?? .null) }, max: props.number("max"))
    case "Slider":
      PMSlider(
        value: { if case .number(let number) = value(name) { return number } else { return nil } }()
          ?? props.number("min") ?? 0,
        onChange: { set(name, .number($0)) }, min: props.number("min"), max: props.number("max"),
        step: props.number("step"), showValue: true,
        ariaLabel: props.text("aria-label") ?? props.text("label") ?? name)
    default:
      EmptyView()
    }
  }
}
