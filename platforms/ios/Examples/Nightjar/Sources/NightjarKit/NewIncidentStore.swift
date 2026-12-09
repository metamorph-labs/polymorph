// Declare an incident, in a sheet: the emitted FormPage's model and actions.

import PolymorphUI
import SwiftUI

enum IncidentField: String, CaseIterable {
  case title = "incident-title"
  case services = "incident-services"
  case summary = "incident-summary"
}

func incidentFaults(_ draft: IncidentDraft) -> [IncidentField: String] {
  let words = Words.shared.newIncident
  var faults: [IncidentField: String] = [:]
  if draft.title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
    faults[.title] = words.errorTitle
  }
  if draft.serviceIds.isEmpty { faults[.services] = words.errorServices }
  if draft.summary.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
    faults[.summary] = words.errorSummary
  }
  return faults
}

struct NewIncidentRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    NewIncidentView(model: model, actions: actions)
  }

  private var model: NewIncidentModel {
    let words = app.words
    let draft = app.incidentDraft
    let faults = app.incidentTried ? incidentFaults(draft) : [:]
    return NewIncidentModel(
      loadStatus: .ready,
      words: words.newIncident,
      hasErrors: !faults.isEmpty,
      errors: IncidentField.allCases.compactMap { field in
        faults[field].map { PMErrorSummaryError(label: $0, fieldId: field.rawValue) }
      },
      title: draft.title,
      titleError: faults[.title],
      severity: draft.severity.rawValue,
      severities: Severity.allCases.map {
        PMRadioOption(value: $0.rawValue, label: "\(words.severity($0)): \(words.severityHelp($0))")
      },
      env: draft.env.rawValue,
      envs: Env.allCases.map { .option(PMSelectOption(value: $0.rawValue, label: words.env($0))) },
      services: draft.serviceIds,
      serviceOptions: app.store.catalog.services.map {
        PMMultiSelectOption(value: $0.id, label: $0.name)
      },
      servicesError: faults[.services],
      summary: draft.summary,
      summaryError: faults[.summary])
  }

  private var actions: NewIncidentActions {
    NewIncidentActions(
      onTitleChange: { app.incidentDraft.title = $0 },
      onSeverityChange: {
        if let severity = Severity(rawValue: $0) { app.incidentDraft.severity = severity }
      },
      onEnvChange: { if let env = $0.flatMap(Env.init(rawValue:)) { app.incidentDraft.env = env } },
      onServicesChange: { app.incidentDraft.serviceIds = $0 },
      onSummaryChange: { app.incidentDraft.summary = $0 },
      onCancel: { app.router.sheet = nil },
      onSubmit: {
        app.incidentTried = true
        guard incidentFaults(app.incidentDraft).isEmpty else { return }
        var draft = app.incidentDraft
        draft.title = draft.title.trimmingCharacters(in: .whitespacesAndNewlines)
        draft.summary = draft.summary.trimmingCharacters(in: .whitespacesAndNewlines)
        let id = app.store.declare(draft)
        app.router.sheet = nil
        app.announce(app.words.newIncident.declared(id), tone: .warning)
        app.router.show(.incidents, [.incident(id)])
      },
      onRetry: { app.retry() })
  }
}
