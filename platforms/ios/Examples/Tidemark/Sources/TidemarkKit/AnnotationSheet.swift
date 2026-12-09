// An annotation, new or changed, in a sheet over the tab (`parts/AnnotationDialog.tsx`): the
// emitted form's model and actions (`Screens/annotation.json`). A new one starts on the day it is
// given, or on the last day of data. Errors show after the first refused save and then follow
// every change. Saved, the date shows on every trend that covers it, and the toast says so. An
// annotation that no longer exists shows the gone state (`Screens/gone.json`).

import PolymorphUI
import SwiftUI

/// What the annotation sheet holds.
struct AnnotationForm: Hashable, Sendable {
  /// The day it marks, or nil once the person clears the date.
  var day: Int?
  var label: String
  var kind: AnnotationKind

  /// An annotation's own values, or a new one on `day`, a note by default.
  init(_ annotation: Annotation?, day: Int) {
    self.day = annotation.flatMap { Time.dayOfIso($0.date) } ?? day
    label = annotation?.label ?? ""
    kind = annotation?.kind ?? .note
  }

  var dateError: String? { day == nil ? Words.Annotate.dateError : nil }

  var labelError: String? {
    label.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? Words.Annotate.labelError : nil
  }

  /// The annotation the form saves as, under `id`, or nil while it cannot be saved.
  func annotation(id: String) -> Annotation? {
    guard let day, labelError == nil else { return nil }
    return Annotation(
      id: id, date: Time.isoOfDay(day), label: label.trimmingCharacters(in: .whitespacesAndNewlines),
      kind: kind)
  }
}

/// The sheet's words.
struct AnnotationFormWords {
  var description = Words.Annotate.description
  var date = Words.Annotate.date
  var label = Words.Annotate.label
  var labelPlaceholder = Words.Annotate.labelPlaceholder
  var labelHelp = Words.Annotate.labelHelp
  var kind = Words.Annotate.kind
  var cancel = Words.Annotate.cancel
}

struct AnnotationSheet: View {
  @Environment(Tidemark.self) private var app
  /// The annotation changed, or nil for a new one.
  let annotationId: String?
  /// The day a new one starts on, or nil for the last day of data.
  let day: Int?
  /// The form as the person has it; nil until they change it.
  @State private var edited: AnnotationForm?
  @State private var tried = false

  var body: some View {
    if let session = app.session {
      let existing = session.state.annotations.first { $0.id == annotationId }
      if annotationId != nil && existing == nil {
        GoneView(
          model: GoneModel(
            loadStatus: .ready, title: AppWords.AnnotationMissing.title,
            message: AppWords.AnnotationMissing.body, icon: .comment,
            action: AppWords.AnnotationMissing.action),
          actions: GoneActions(onClose: { app.router.dismiss() }))
      } else {
        AnnotationFormView(model: model(session, existing), actions: actions(session, existing))
      }
    }
  }

  private func form(_ session: Session, _ existing: Annotation?) -> AnnotationForm {
    edited ?? AnnotationForm(existing, day: day ?? session.data.lastDay)
  }

  private func model(_ session: Session, _ existing: Annotation?) -> AnnotationFormModel {
    let words = Words.Annotate.self
    let form = form(session, existing)
    let preferences = session.state.settings.preferences
    return AnnotationFormModel(
      loadStatus: .ready, words: AnnotationFormWords(),
      title: existing == nil ? words.newTitle : words.editTitle,
      submitLabel: existing == nil ? words.add : words.save,
      day: form.day.map(Days.calendarDate),
      dateError: tried ? form.dateError : nil,
      firstDay: Days.calendarDate(session.data.firstDay),
      lastDay: Days.calendarDate(session.data.lastDay + 1),
      firstDayOfWeek: preferences.weekStart.firstDayOfWeek,
      locale: preferences.locale.rawValue,
      label: form.label,
      labelError: tried ? form.labelError : nil,
      kind: form.kind.rawValue,
      kindOptions: AnnotationKind.allCases.map {
        PMRadioOption(value: $0.rawValue, label: Words.annotationKind($0))
      })
  }

  private func actions(_ session: Session, _ existing: Annotation?) -> AnnotationFormActions {
    AnnotationFormActions(
      onDayChange: { date in change(session, existing) { $0.day = date.map(Days.day) } },
      onLabelChange: { label in change(session, existing) { $0.label = label } },
      onKindChange: { value in
        if let kind = AnnotationKind(rawValue: value) { change(session, existing) { $0.kind = kind } }
      },
      onCancel: { app.router.dismiss() },
      onSubmit: { save(session, existing) })
  }

  private func change(_ session: Session, _ existing: Annotation?, _ edit: (inout AnnotationForm) -> Void) {
    var next = form(session, existing)
    edit(&next)
    edited = next
  }

  /// Saves the form as it stands when the person submits, after the field being edited commits.
  private func save(_ session: Session, _ existing: Annotation?) {
    guard let annotation = form(session, existing).annotation(id: existing?.id ?? app.nextId("n")) else {
      tried = true
      return
    }
    app.dispatch(.saveAnnotation(annotation))
    app.notify(existing == nil ? Words.Annotate.saved(annotation.label) : Words.Annotate.changed)
    app.router.dismiss()
  }
}
