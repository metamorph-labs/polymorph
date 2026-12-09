// Incidents: the emitted ListPage's model and actions. Open incidents come
// first, then the rest newest first, as on the web.

import PolymorphUI
import SwiftUI

/// One incident in the list.
struct IncidentRow {
  var id: String
  var title: String
  var line: String
  var severity: String
  var tone: PMBadgeTone
}

func severityTone(_ severity: Severity) -> PMBadgeTone {
  switch severity {
  case .sev1: .danger
  case .sev2: .warning
  case .sev3: .info
  }
}

struct IncidentsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    IncidentsView(model: model, actions: actions)
      .task { await app.load("incidents") }
  }

  private var model: IncidentsModel {
    let store = app.store
    let words = app.words
    let filter = app.incidentsFilter
    let now = store.now
    let all = store.state.incidents.sorted {
      ($0.resolvedAt == nil) != ($1.resolvedAt == nil)
        ? $0.resolvedAt == nil : $0.startedAt > $1.startedAt
    }
    let names = { (ids: [String]) in
      ids.map { store.catalog.service($0)?.name ?? $0 }.joined(separator: ", ")
    }
    let text = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    let rows = all.filter { incident in
      (filter.show == "all" || (filter.show == "open") == (incident.resolvedAt == nil))
        && (filter.severity == nil || incident.severity.rawValue == filter.severity)
        && (text.isEmpty
          || [incident.id, incident.title, names(incident.serviceIds)].contains {
            $0.lowercased().contains(text)
          })
    }
    let filtered = filter != IncidentsFilter()
    let noneOpen = filter.show == "open" && filter.query.isEmpty && filter.severity == nil
    let clear = { app.incidentsFilter = IncidentsFilter() }
    return IncidentsModel(
      loadStatus: app.shown(rows.isEmpty ? .empty : .ready, page: "incidents"),
      words: words.incidents,
      description: words.incidents.description(store.state.openIncidents.count),
      query: filter.query,
      show: filter.show,
      shows: [
        PMSegmentedControlOption(value: "all", label: words.incidents.all),
        PMSegmentedControlOption(value: "open", label: words.incidents.open),
        PMSegmentedControlOption(value: "resolved", label: words.incidents.resolved),
      ],
      severity: filter.severity,
      severities: Severity.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.severity($0)))
      },
      filtered: filtered,
      resultCount: PMFilterResultCount(shown: Double(rows.count), total: Double(all.count)),
      rows: rows.map { incident in
        IncidentRow(
          id: incident.id, title: "\(incident.id) · \(incident.title)",
          line: words.incidents.line(
            words.incidentStatus(incident.status), names(incident.serviceIds),
            words.incidents.lasted(
              Format.span((incident.resolvedAt ?? now) - incident.startedAt),
              ongoing: incident.resolvedAt == nil)),
          severity: words.severity(incident.severity), tone: severityTone(incident.severity))
      },
      emptyState: noneOpen
        ? PMEmptyStateProps(
          title: words.incidents.noneOpenTitle, icon: .success,
          description: words.incidents.noneOpenBody,
          action: AnyView(
            PMButton(label: words.incidents.all, appearance: .outlineNeutral, onClick: clear)))
        : PMEmptyStateProps(
          title: words.incidents.emptyTitle, icon: .warning,
          description: words.incidents.emptyBody,
          action: filtered
            ? AnyView(
              PMButton(label: words.incidents.clear, appearance: .outlineNeutral, onClick: clear))
            : nil),
      refreshing: refreshing)
  }

  private var actions: IncidentsActions {
    IncidentsActions(
      onQueryChange: { app.incidentsFilter.query = $0 },
      onShowChange: { app.incidentsFilter.show = $0 },
      onSeverityChange: { app.incidentsFilter.severity = $0 },
      onClear: { app.incidentsFilter = IncidentsFilter() },
      results: { app.words.incidents.results(Int($0.shown), Int($0.total ?? $0.shown)) },
      onOpen: { app.router.open(.incident($0)) },
      onDeclare: { app.declareIncident() },
      onRefresh: {
        refreshing = true
        Task {
          try? await Task.sleep(for: .seconds(app.store.loadSeconds))
          app.store.tick()
          refreshing = false
        }
      },
      onRetry: { app.retry() })
  }
}

/// A service a record touches, with its health now.
struct HealthRow {
  var id: String
  var title: String
  var line: String
  var tone: PMBadgeTone
}

func incidentTone(_ status: IncidentStatus) -> PMBadgeTone {
  switch status {
  case .investigating: .danger
  case .identified: .warning
  case .monitoring: .info
  case .resolved: .success
  }
}

func updateTone(_ status: IncidentStatus) -> PMTimelineTone {
  switch status {
  case .investigating: .danger
  case .identified: .warning
  case .monitoring: .info
  case .resolved: .success
  }
}

// MARK: An incident

/// One incident: the emitted DetailPage's model and actions. Resolving asks
/// first and offers Undo in its Toast; a resolved incident can be reopened.
struct IncidentRoute: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var status: IncidentStatus?
  @State private var update = ""
  @State private var tried = false
  @State private var resolving = false

  var body: some View {
    Group {
      if let incident = app.store.incident(id) {
        IncidentView(model: model(incident), actions: actions(incident))
      } else {
        MissingScreen(
          title: app.words.missing.incidentTitle, description: app.words.missing.incidentBody)
      }
    }
    .task { await app.load("incident") }
  }

  private func model(_ incident: Incident) -> IncidentModel {
    let store = app.store
    let words = app.words
    let iw = words.incident
    let now = store.now
    let beat = (now / 5000).rounded(.down) * 5000
    let open = incident.resolvedAt == nil
    func fact(_ term: String, _ detail: some View) -> PMDescriptionListItem {
      PMDescriptionListItem(term: term, detail: AnyView(detail))
    }
    var facts = [
      fact(iw.number, PMCode(incident.id)),
      fact(iw.severity, PMText(words.severity(incident.severity))),
      fact(iw.status, PMText(words.incidentStatus(incident.status))),
      fact(iw.environment, PMText(words.env(incident.env))),
      fact(iw.commander, PMText(store.name(of: incident.commanderId))),
      fact(iw.started, PMText(app.format.day(incident.startedAt))),
    ]
    if let resolvedAt = incident.resolvedAt {
      facts.append(fact(iw.resolvedAt, PMText(app.format.day(resolvedAt))))
    }
    var review: [PMAccordionItem] = []
    if let written = incident.review {
      review = [
        PMAccordionItem(value: "summary", label: iw.reviewSummary, content: AnyView(PMText(written.summary))),
        PMAccordionItem(value: "impact", label: iw.reviewImpact, content: AnyView(PMText(written.impact))),
        PMAccordionItem(value: "cause", label: iw.reviewCause, content: AnyView(PMText(written.cause))),
        PMAccordionItem(
          value: "followUps", label: iw.reviewFollowUps,
          content: AnyView(
            PMList(label: iw.reviewFollowUps) {
              ForEach(written.followUps, id: \.self) { PMList.Item(title: $0) }
            })),
      ]
    }
    return IncidentModel(
      loadStatus: app.shown(.ready, page: "incident"),
      words: iw,
      title: "\(incident.id) · \(incident.title)",
      severity: words.severity(incident.severity),
      severityTone: severityTone(incident.severity),
      status: words.incidentStatus(incident.status),
      statusTone: incidentTone(incident.status),
      meta: iw.meta(store.name(of: incident.commanderId), Format.ago(incident.startedAt, now)),
      open: open,
      facts: facts,
      services: incident.serviceIds.compactMap { id in
        guard let service = store.catalog.service(id) else { return nil }
        let health = Metrics.health(
          service, Metrics.sample(service, incident.env, beat, store.effects))
        return HealthRow(
          id: id, title: service.name, line: words.health(health), tone: healthTone(health))
      },
      command: "nightjar incident follow \(incident.id)",
      copied: words.common.copied,
      duration: open
        ? iw.openFor(Format.span(now - incident.startedAt))
        : iw.lasted(Format.span((incident.resolvedAt ?? now) - incident.startedAt)),
      updateStatus: (status ?? incident.status).rawValue,
      statuses: [IncidentStatus.investigating, .identified, .monitoring].map {
        .option(PMSelectOption(value: $0.rawValue, label: words.incidentStatus($0)))
      },
      update: update,
      updateError: tried && update.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        ? iw.textError : nil,
      updates: incident.updates.reversed().map { entry in
        PMTimelineEvent(
          title: iw.updateTitle(words.incidentStatus(entry.status), store.name(of: entry.byId)),
          time: app.format.day(entry.at), detail: entry.text, tone: updateTone(entry.status))
      },
      timelineLabel: iw.timelineLabel(incident.id),
      hasReview: incident.review != nil,
      review: review,
      resolving: resolving,
      resolveTitle: iw.resolveTitle(incident.id),
      cancel: words.common.cancel)
  }

  private func actions(_ incident: Incident) -> IncidentActions {
    let store = app.store
    let iw = app.words.incident
    return IncidentActions(
      onResolve: { resolving = true },
      onReopen: {
        store.reopen(incident.id)
        status = nil
        app.announce(iw.reopened(incident.id))
      },
      onOpenService: { app.router.open(.service($0)) },
      onUpdateStatusChange: { status = $0.flatMap(IncidentStatus.init(rawValue:)) },
      onUpdateChange: { update = $0 },
      onPost: {
        tried = true
        let text = update.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        store.update(incident.id, status: status ?? incident.status, text: text)
        update = ""
        tried = false
        app.announce(iw.posted, tone: .success)
      },
      onResolvingChange: { resolving = $0 },
      onConfirmResolve: {
        resolving = false
        let text = update.trimmingCharacters(in: .whitespacesAndNewlines)
        store.update(incident.id, status: .resolved, text: text.isEmpty ? iw.resolveDefault : text)
        update = ""
        tried = false
        app.announce(
          iw.resolved(incident.id), tone: .success,
          action: PMToastAction(label: app.words.common.undo) {
            store.reopen(incident.id)
            app.announce(iw.reopened(incident.id))
          }, seconds: 6)
      },
      onRetry: { app.retry() })
  }
}
