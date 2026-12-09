// The audit trail and an entry: the emitted screens' models and actions. The
// trail is read twenty entries at a time by cursor, and each window takes a
// moment to arrive, as one from a server does. The web's entry Drawer is a
// pushed page on a phone, with a button to what the entry names.

import PolymorphUI
import SwiftUI

struct AuditRow {
  var id: String
  var title: String
  var line: String
  var source: String
}

/// A window of `size` entries, newest first: from the head, after an entry or before one.
func auditWindow(_ events: [AuditEvent], after: String?, before: String?, size: Int) -> (
  events: [AuditEvent], previous: String?, next: String?, first: Int
) {
  var start = 0
  if let after, let at = events.firstIndex(where: { $0.id == after }) {
    start = at + 1
  } else if let before, let at = events.firstIndex(where: { $0.id == before }) {
    start = max(0, at - size)
  }
  let window = Array(events.dropFirst(start).prefix(size))
  return (
    window,
    start > 0 ? window.first?.id : nil,
    start + size < events.count ? window.last?.id : nil,
    start + 1
  )
}

struct AuditRoute: View {
  @Environment(AppModel.self) private var app
  @State private var pending = false

  static let size = 20

  var body: some View {
    AuditView(model: model, actions: actions)
      .task { await app.load("audit") }
  }

  private var matching: [AuditEvent] {
    let filter = app.auditFilter
    let query = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    return app.store.state.audit.filter { event in
      (filter.actor == nil || event.actorId == filter.actor)
        && (filter.kind == nil || event.action.hasPrefix((filter.kind ?? "") + "."))
        && (query.isEmpty || event.target.lowercased().contains(query)
          || event.action.lowercased().contains(query))
    }
  }

  private var model: AuditModel {
    let store = app.store
    let words = app.words
    let aw = words.audit
    let filter = app.auditFilter
    let matching = matching
    let window = auditWindow(
      matching, after: filter.after, before: filter.before, size: Self.size)
    let filtered = !filter.query.isEmpty || filter.actor != nil || filter.kind != nil
    return AuditModel(
      loadStatus: app.shown(matching.isEmpty ? .empty : .ready, page: "audit"),
      words: aw,
      query: filter.query,
      actor: filter.actor,
      actors: store.catalog.people.map {
        .option(PMSelectOption(value: $0.id, label: store.name(of: $0.id)))
      },
      kind: filter.kind,
      kinds: aw.kinds.map { .option(PMSelectOption(value: $0.0, label: $0.1)) },
      filtered: filtered,
      summary: aw.matching(Format.count(Double(matching.count))),
      events: window.events.map { event in
        AuditRow(
          id: event.id, title: words.auditSentence(store.name(of: event.actorId), event.action),
          line: "\(event.target) · \(app.format.day(event.at))",
          source: words.source(event.source))
      },
      hasPrevious: window.previous != nil,
      hasNext: window.next != nil,
      pending: pending,
      position: window.events.isEmpty
        ? nil
        : aw.position(
          Format.count(Double(window.first)),
          Format.count(Double(window.first + window.events.count - 1))),
      pageMessages: PMCursorPaginationMessages(
        previous: aw.newer, next: aw.older, end: aw.end),
      emptyState: PMEmptyStateProps(
        title: aw.emptyTitle, icon: .ledger, description: aw.emptyBody,
        action: AnyView(
          PMButton(
            label: aw.clear, appearance: .outlineNeutral,
            onClick: { app.auditFilter = AuditFilter() }))))
  }

  private var actions: AuditActions {
    let window = auditWindow(
      matching, after: app.auditFilter.after, before: app.auditFilter.before, size: Self.size)
    let move = { (after: String?, before: String?) in
      app.auditFilter.after = after
      app.auditFilter.before = before
      pending = app.store.loadSeconds > 0
      Task {
        try? await Task.sleep(for: .seconds(app.store.loadSeconds / 2))
        pending = false
      }
    }
    return AuditActions(
      onQueryChange: {
        app.auditFilter.query = $0
        app.auditFilter.after = nil
        app.auditFilter.before = nil
      },
      onActorChange: {
        app.auditFilter.actor = $0
        app.auditFilter.after = nil
        app.auditFilter.before = nil
      },
      onKindChange: {
        app.auditFilter.kind = $0
        app.auditFilter.after = nil
        app.auditFilter.before = nil
      },
      onClear: { app.auditFilter = AuditFilter() },
      onOpen: { app.router.open(.event($0)) },
      onPrevious: { if let previous = window.previous { move(nil, previous) } },
      onNext: { if let next = window.next { move(next, nil) } },
      onRetry: { app.retry() })
  }
}

struct EventRoute: View {
  @Environment(AppModel.self) private var app
  let id: String

  var body: some View {
    Group {
      if let event = app.store.event(id) {
        view(event)
      } else {
        MissingScreen(title: app.words.missing.eventTitle, description: app.words.missing.eventBody)
      }
    }
    .task { await app.load("event") }
  }

  private func view(_ event: AuditEvent) -> some View {
    let store = app.store
    let words = app.words
    let aw = words.audit
    let target = event.href.flatMap { app.destination($0) }
    func fact(_ term: String, _ detail: some View) -> PMDescriptionListItem {
      PMDescriptionListItem(term: term, detail: AnyView(detail))
    }
    return EventView(
      model: EventModel(
        loadStatus: app.shown(.ready, page: "event"),
        words: aw,
        title: aw.entryTitle(event.id),
        sentence: words.auditSentence(store.name(of: event.actorId), event.action),
        facts: [
          fact(aw.when, PMText(app.format.day(event.at))),
          fact(aw.who, PMText(store.name(of: event.actorId))),
          fact(aw.what, PMCode(event.action)),
          fact(aw.target, PMText(event.target)),
          fact(aw.through, PMText(words.source(event.source))),
          fact(aw.address, PMCode(event.ip)),
        ],
        hasTarget: target != nil,
        record: Config.record(event),
        recordLabel: aw.recordLabel(event.id)),
      actions: EventActions(
        onOpenTarget: { if let target { app.router.open(target) } },
        onRetry: { app.retry() }))
  }
}
