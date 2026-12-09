// A segment's rules, new or changed, in a sheet over the tab (`screens/SegmentPage.tsx`): a name,
// what it is for, whether every rule or any rule must hold, and up to six rules, each of a field,
// a comparison and a value. The count under the rules follows every change, so a person sees who
// the rules hold before saving. Errors show after the first refused save, in an ErrorSummary at
// the top and at each field, and then follow every change.
//
// Written by hand: each rule draws one of three value controls by its field's shape (a Select, a
// Combobox for a long list, a NumberInput for a number) and no comparison for a yes or no. Inside
// a list, a screen spec's `$when` decides only by a boolean, so a spec would carry three flags on
// every rule to make one choice the shape already makes. The view holds no state; the route holds
// the form and builds the model. A segment that no longer exists shows the gone state
// (`Screens/gone.json`).

import PolymorphUI
import SwiftUI

// MARK: The form

/// A rule being written, with a key of its own so its controls keep their place when a rule
/// before it is removed.
struct DraftRule: Hashable, Sendable {
  let key: Int
  var rule: Rule
}

/// What the segment sheet holds, and every way it changes.
struct SegmentForm: Hashable, Sendable {
  /// The most rules a segment takes, as on the web.
  static let most = 6

  var name: String
  var about: String
  var match: Match
  var rules: [DraftRule]
  /// The key the next rule takes.
  private var serial: Int

  init(_ segment: Segment?) {
    name = segment?.name ?? ""
    about = segment?.description ?? ""
    match = segment?.match ?? .all
    let start = segment?.rules ?? [Rules.ruleFor(.plan)]
    rules = start.enumerated().map { DraftRule(key: $0.offset, rule: $0.element) }
    serial = start.count
  }

  var canAdd: Bool { rules.count < Self.most }
  var canRemove: Bool { rules.count > 1 }

  /// Adds a rule on country, as the web's "Add a rule" does.
  mutating func add() {
    guard canAdd else { return }
    rules.append(DraftRule(key: serial, rule: Rules.ruleFor(.country)))
    serial += 1
  }

  mutating func remove(_ key: Int) {
    guard canRemove else { return }
    rules.removeAll { $0.key == key }
  }

  /// A new field starts the rule again from that field's first comparison and value.
  mutating func setField(_ key: Int, _ field: RuleField) {
    edit(key) { $0 = Rules.ruleFor(field) }
  }

  mutating func setOp(_ key: Int, _ op: RuleOp) {
    edit(key) { $0.op = op }
  }

  /// A value as text: a list's key, or a number written out. Empty is a value still to be given.
  mutating func setValue(_ key: Int, _ value: String) {
    edit(key) { $0.value = value }
  }

  mutating func setNumber(_ key: Int, _ number: Double?) {
    setValue(key, number.map(Self.written) ?? "")
  }

  private mutating func edit(_ key: Int, _ change: (inout Rule) -> Void) {
    guard let at = rules.firstIndex(where: { $0.key == key }) else { return }
    change(&rules[at].rule)
  }

  /// A number as a rule keeps it: a whole number without a fraction, `20` and not `20.0`.
  static func written(_ number: Double) -> String {
    number.rounded() == number && abs(number) < 1e15 ? String(Int(number)) : String(number)
  }

  /// The rules a count reads: a rule still waiting for its value is left out.
  var counted: [Rule] { rules.map(\.rule).filter { !$0.value.isEmpty } }

  /// Why the form cannot be saved as it stands, by field.
  func errors(among segments: [Segment], editing segmentId: String?) -> SegmentFormErrors {
    let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
    let taken = segments.contains {
      $0.id != segmentId && $0.name.lowercased() == trimmed.lowercased()
    }
    var errors = SegmentFormErrors()
    if trimmed.isEmpty {
      errors.name = Words.Segment.nameError
    } else if taken {
      errors.name = Words.Segment.nameTaken
    }
    for (index, draft) in rules.enumerated() where draft.rule.value.isEmpty {
      errors.values[draft.key] = Words.Segment.valueError(index + 1)
    }
    return errors
  }

  /// The segment the form saves as, under `id`.
  func segment(id: String) -> Segment {
    Segment(
      id: id, name: name.trimmingCharacters(in: .whitespacesAndNewlines),
      description: about.trimmingCharacters(in: .whitespacesAndNewlines), match: match,
      rules: rules.map(\.rule))
  }
}

/// The form's errors: the name's, and each rule's value's by the rule's key.
struct SegmentFormErrors: Hashable, Sendable {
  var name: String?
  var values: [Int: String] = [:]

  var isEmpty: Bool { name == nil && values.isEmpty }

  /// The id of the field a rule's value is in, which the ErrorSummary's link names.
  static func ruleField(_ n: Int) -> String { "segment-rule-\(n)" }
  static let nameField = "segment-name"

  /// The summary's list, each error with the id of its field, in the order the fields are drawn.
  func summary(_ rules: [DraftRule]) -> [(label: String, fieldId: String)] {
    var found: [(label: String, fieldId: String)] = []
    if let name { found.append((name, Self.nameField)) }
    for (index, draft) in rules.enumerated() {
      if let error = values[draft.key] { found.append((error, Self.ruleField(index + 1))) }
    }
    return found
  }
}

// MARK: The view

/// The sheet's words.
struct SegmentFormWords {
  var description = Words.Segment.description
  var name = Words.Segment.name
  var namePlaceholder = Words.Segment.namePlaceholder
  var about = Words.Segment.about
  var aboutPlaceholder = Words.Segment.aboutPlaceholder
  var match = Words.Segment.match
  var rules = Words.Segment.rules
  var add = Words.Segment.add
  var value = AppWords.ruleValue
  var size = Words.Segment.size
  var sizeMeter = Words.Segment.sizeMeter
  var save = Words.Segment.save
  var cancel = Words.Segment.cancel
  var errors = Words.Segment.errors
}

/// The control a rule's value takes, by its field's shape.
enum RuleValueControl {
  /// A short list: a Select.
  case choose([PMSelectOptionEntry], String)
  /// A long list: a Combobox, `nil` until a value is picked.
  case search([PMComboboxOption], String?)
  /// A number: a NumberInput, `nil` while it is empty.
  case number(Double?)
}

/// One rule as the sheet draws it.
struct RuleRowModel: Identifiable {
  /// The rule's key in the form.
  let id: Int
  /// Its place, from 1.
  let n: Int
  var field: String
  var fieldOptions: [PMSelectOptionEntry]
  /// The comparison, or nil for a yes or no field, which compares one way.
  var op: String?
  var opOptions: [PMSelectOptionEntry]
  var value: RuleValueControl
  var error: String?
  var canRemove: Bool
}

struct SegmentFormModel {
  var title: String
  var words: SegmentFormWords
  /// The errors of a refused save, empty until the first one.
  var errors: [PMErrorSummaryError]
  var name: String
  var nameError: String?
  var about: String
  var match: String
  var matchOptions: [PMRadioOption]
  var rules: [RuleRowModel]
  var canAdd: Bool
  var size: Double
  var total: Double
  /// "1,204 accounts of 2,787 (43.2%)".
  var sizeText: String
  /// A few accounts the rules hold, or that they hold nobody yet.
  var note: String
}

struct SegmentFormActions {
  let onName: @MainActor (String) -> Void
  let onAbout: @MainActor (String) -> Void
  let onMatch: @MainActor (String) -> Void
  let onField: @MainActor (Int, String?) -> Void
  let onOp: @MainActor (Int, String?) -> Void
  let onValue: @MainActor (Int, String?) -> Void
  let onNumber: @MainActor (Int, Double?) -> Void
  let onRemove: @MainActor (Int) -> Void
  let onAdd: @MainActor () -> Void
  let onCancel: @MainActor () -> Void
  let onSubmit: @MainActor () -> Void
}

/// The segment sheet: the fields, the rules and who they hold, over Save and Cancel.
struct SegmentFormView: View {
  let model: SegmentFormModel
  let actions: SegmentFormActions

  var body: some View {
    let words = model.words
    PMFormPage(
      loadStatus: .ready, title: model.title,
      actions: {
        PMButton(label: words.cancel, appearance: .ghostNeutral, onClick: actions.onCancel)
        PMButton(label: words.save, type: .submit)
      },
      description: words.description, onSubmit: actions.onSubmit
    ) {
      if !model.errors.isEmpty {
        PMErrorSummary(title: words.errors, errors: model.errors)
      }
      PMCard {
        PMStack(gap: .s5) {
          PMFormField(
            label: words.name, error: model.nameError, required: true,
            id: SegmentFormErrors.nameField
          ) {
            PMInput(
              invalid: model.nameError != nil, value: model.name, onChange: actions.onName,
              placeholder: words.namePlaceholder, maxLength: 60)
          }
          PMFormField(label: words.about) {
            PMTextarea(
              rows: 2, value: model.about, onChange: actions.onAbout,
              placeholder: words.aboutPlaceholder, maxLength: 160)
          }
          PMFormField(label: words.match) {
            PMRadioGroup(options: model.matchOptions, value: model.match, onChange: actions.onMatch)
          }
        }
      }
      PMCard(title: words.rules) {
        PMStack(gap: .s5) {
          ForEach(model.rules) { rule in
            if rule.n > 1 { PMSeparator() }
            RuleRowView(rule: rule, value: words.value, actions: actions)
          }
          PMInline {
            PMButton(
              label: words.add, appearance: .outlineNeutral, size: .sm, icon: .add,
              disabled: !model.canAdd, onClick: actions.onAdd)
          }
        }
      }
      PMCard(title: words.size) {
        PMStack(gap: .s3) {
          PMMeter(label: words.sizeMeter, value: model.size, max: model.total, valueText: model.sizeText)
          PMText(model.note, size: .sm, tone: .secondary)
        }
      }
    }
  }
}

/// One rule: its place and its remove, what it reads, how it compares and the value it compares with.
private struct RuleRowView: View {
  let rule: RuleRowModel
  let value: String
  let actions: SegmentFormActions

  var body: some View {
    let words = Words.Segment.self
    let key = rule.id
    PMStack(gap: .s3) {
      PMInline(gap: .s2, align: .center, justify: .between, wrap: false) {
        PMHeading(words.rule(rule.n), level: .level3, size: .md)
        PMButton(
          label: words.remove(rule.n), appearance: .ghostNeutral, size: .sm, icon: .remove,
          iconOnly: true, disabled: !rule.canRemove, onClick: { actions.onRemove(key) })
      }
      PMSelect(
        options: rule.fieldOptions, value: rule.field, onChange: { actions.onField(key, $0) },
        ariaLabel: words.field(rule.n))
      if let op = rule.op {
        PMSelect(
          options: rule.opOptions, value: op, onChange: { actions.onOp(key, $0) },
          ariaLabel: words.op(rule.n))
      }
      PMFormField(label: value, error: rule.error, id: SegmentFormErrors.ruleField(rule.n)) {
        switch rule.value {
        case .choose(let options, let chosen):
          PMSelect(
            options: options, invalid: rule.error != nil, value: chosen,
            onChange: { actions.onValue(key, $0) }, ariaLabel: words.value(rule.n))
        case .search(let options, let chosen):
          PMCombobox(
            options: options, value: chosen, onChange: { actions.onValue(key, $0) },
            invalid: rule.error != nil, ariaLabel: words.value(rule.n))
        case .number(let number):
          PMNumberInput(
            value: number, onChange: { actions.onNumber(key, $0) }, min: 0,
            invalid: rule.error != nil, ariaLabel: words.value(rule.n))
        }
      }
    }
  }
}

// MARK: The route

struct SegmentFormRoute: View {
  @Environment(Tidemark.self) private var app
  /// The segment changed, or nil for a new one.
  let segmentId: String?
  /// The form as the person has it; nil until they change it.
  @State private var edited: SegmentForm?
  @State private var tried = false

  var body: some View {
    if let session = app.session {
      let existing = session.state.segment(segmentId)
      if segmentId != nil && existing == nil {
        GoneView(
          model: GoneModel(
            loadStatus: .ready, title: Words.Segment.Missing.title, message: Words.Segment.Missing.body,
            icon: .filter, action: Words.Segment.Missing.action),
          actions: GoneActions(onClose: { app.router.dismiss() }))
      } else {
        SegmentFormView(model: model(session, existing), actions: actions(session, existing))
      }
    }
  }

  private func form(_ existing: Segment?) -> SegmentForm { edited ?? SegmentForm(existing) }

  private func model(_ session: Session, _ existing: Segment?) -> SegmentFormModel {
    let words = Words.Segment.self
    let form = form(existing)
    let errors = tried ? form.errors(among: session.state.segments, editing: segmentId) : SegmentFormErrors()
    let data = session.data
    let holds = Query.accountsMatching(data, form.match, form.counted)
    let size = holds.count
    let total = data.accounts.count
    let sample = data.accounts.lazy.filter { holds.contains($0.index) }.prefix(5).map(\.name)
    return SegmentFormModel(
      title: existing.map { words.editTitle($0.name) } ?? words.newTitle,
      words: SegmentFormWords(),
      errors: errors.summary(form.rules).map { PMErrorSummaryError(label: $0.label, fieldId: $0.fieldId) },
      name: form.name, nameError: errors.name, about: form.about, match: form.match.rawValue,
      matchOptions: Match.allCases.map { PMRadioOption(value: $0.rawValue, label: words.matchLabel($0)) },
      rules: form.rules.enumerated().map { index, draft in
        RuleRows.row(draft, n: index + 1, error: errors.values[draft.key], canRemove: form.canRemove)
      },
      canAdd: form.canAdd, size: Double(size), total: Double(total),
      sizeText:
        "\(words.sizeText(size, total)) (\(session.format.percent(total == 0 ? 0 : Double(size) / Double(total))))",
      note: size == 0 ? words.nobody : "\(words.sample): \(sample.joined(separator: ", "))")
  }

  private func actions(_ session: Session, _ existing: Segment?) -> SegmentFormActions {
    SegmentFormActions(
      onName: { name in change(existing) { $0.name = name } },
      onAbout: { about in change(existing) { $0.about = about } },
      onMatch: { value in
        if let match = Match(rawValue: value) { change(existing) { $0.match = match } }
      },
      onField: { key, value in
        if let field = value.flatMap(RuleField.init(rawValue:)) { change(existing) { $0.setField(key, field) } }
      },
      onOp: { key, value in
        if let op = value.flatMap(RuleOp.init(rawValue:)) { change(existing) { $0.setOp(key, op) } }
      },
      onValue: { key, value in change(existing) { $0.setValue(key, value ?? "") } },
      onNumber: { key, number in change(existing) { $0.setNumber(key, number) } },
      onRemove: { key in change(existing) { $0.remove(key) } },
      onAdd: { change(existing) { $0.add() } },
      onCancel: { app.router.dismiss() },
      onSubmit: { save(existing) })
  }

  private func change(_ existing: Segment?, _ edit: (inout SegmentForm) -> Void) {
    var next = form(existing)
    edit(&next)
    edited = next
  }

  /// Saves the form as it stands when the person submits, after the field being edited commits.
  private func save(_ existing: Segment?) {
    guard let state = app.state else { return }
    let form = form(existing)
    guard form.errors(among: state.segments, editing: segmentId).isEmpty else {
      tried = true
      return
    }
    let segment = form.segment(id: existing?.id ?? app.nextId("s"))
    app.dispatch(.saveSegment(segment))
    app.notify(Words.Segment.saved(segment.name))
    app.router.dismiss()
  }
}

/// A rule's controls, apart from the view so a test can read them.
enum RuleRows {
  static let fields = options(RuleField.allCases.map { ($0.rawValue, Words.fieldLabel($0)) })

  /// A list longer than this is searched in a Combobox rather than scrolled in a Select: the
  /// countries are, the channels, plans, devices and features are not.
  static let longList = 8

  static func row(_ draft: DraftRule, n: Int, error: String?, canRemove: Bool) -> RuleRowModel {
    let rule = draft.rule
    let shape = Rules.shapeOf(rule.field)
    let ops = Rules.opsOf(rule.field).map { op in
      (op.rawValue, shape == .feature ? Words.featureOpLabel(op) : Words.opLabel(op))
    }
    return RuleRowModel(
      id: draft.key, n: n, field: rule.field.rawValue, fieldOptions: fields,
      op: shape == .flag ? nil : rule.op.rawValue, opOptions: options(ops),
      value: control(rule), error: error, canRemove: canRemove)
  }

  /// The control a rule's value takes: a NumberInput for a number, a Combobox for a long list, a
  /// Select for a short one.
  static func control(_ rule: Rule) -> RuleValueControl {
    guard let values = Rules.valuesOf(rule.field) else {
      return .number(rule.value.isEmpty ? nil : Double(rule.value))
    }
    if values.count > longList {
      return .search(
        values.map { PMComboboxOption(value: $0.value, label: $0.label) },
        rule.value.isEmpty ? nil : rule.value)
    }
    return .choose(options(values.map { ($0.value, $0.label) }), rule.value)
  }
}
