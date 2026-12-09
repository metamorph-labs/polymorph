// Logs: the emitted MasterDetailPage's model and actions. The tail holds
// twenty minutes of lines on arrival and reads each second's lines as the
// clock reaches them, up to 4,000, as the web's does. While it is paused
// nothing is read, and resuming reads what was held back.

import PolymorphUI
import SwiftUI

/// One stream in the list: a service, or all of them.
struct StreamRow {
  var id: String
  var title: String
  var line: String
  var current: Bool
  var hasErrors: Bool
  var errors: String
}

/// The lines held for an environment, brought up to a moment when read.
@MainActor
final class LogTail {
  static let backlogMs = 20 * 60_000.0
  static let maxLines = 4000

  private(set) var env: Env?
  private(set) var to = 0.0
  private(set) var entries: [LogEntry] = []

  func read(_ store: OpsStore, upTo now: Double) -> [LogEntry] {
    let services = store.catalog.services
    if env != store.env || now - to > Self.backlogMs {
      env = store.env
      entries = Logs.between(services, store.env, from: now - Self.backlogMs, to: now, store.effects)
      to = now
    } else if now > to {
      entries += Logs.between(services, store.env, from: to, to: now, store.effects)
      if entries.count > Self.maxLines { entries.removeFirst(entries.count - Self.maxLines) }
      to = now
    }
    return entries
  }
}

struct LogsRoute: View {
  @Environment(AppModel.self) private var app
  let initial: String
  @State private var stream: String?
  @State private var tail = LogTail()

  var body: some View {
    let chosen = stream ?? initial
    let picked = chosen.isEmpty ? nil : chosen
    Group {
      if let picked, picked != "all", app.store.catalog.service(picked) == nil {
        MissingScreen(
          title: app.words.missing.streamTitle, description: app.words.missing.streamBody)
      } else {
        LogsView(model: model(picked), actions: actions)
      }
    }
    .task { await app.load("logs") }
  }

  private func model(_ picked: String?) -> LogsModel {
    let store = app.store
    let words = app.words
    let lw = words.logs
    let filter = app.logsFilter
    let entries = tail.read(store, upTo: filter.pausedAt ?? store.now)
    let level = LogLevel(rawValue: filter.level)
    let matching = Logs.filter(entries, serviceId: nil, level: level, query: filter.query)
    var lines: [String: Int] = [:]
    var errors: [String: Int] = [:]
    for entry in matching {
      lines[entry.serviceId, default: 0] += 1
      if entry.level == .error { errors[entry.serviceId, default: 0] += 1 }
    }
    let service = picked.flatMap { store.catalog.service($0) }
    let shown = service.map { one in matching.filter { $0.serviceId == one.id } } ?? matching
    let streamName = service?.name ?? lw.allServices
    let totalErrors = errors.values.reduce(0, +)
    let filtered = !filter.query.isEmpty || filter.level != "all"
    let names = Dictionary(uniqueKeysWithValues: store.catalog.services.map { ($0.id, $0.name) })
    return LogsModel(
      loadStatus: app.shown(.ready, page: "logs"),
      words: lw,
      description: lw.description(words.env(store.env), Format.count(Double(entries.count))),
      query: filter.query,
      level: filter.level,
      levels: [
        PMSegmentedControlOption(value: "all", label: lw.all),
        PMSegmentedControlOption(value: "warning", label: lw.warnings),
        PMSegmentedControlOption(value: "error", label: lw.errors),
      ],
      wrap: store.state.settings.wrapLogs,
      streams: [
        StreamRow(
          id: "all", title: lw.allServices, line: lw.lines(Format.count(Double(matching.count))),
          current: picked == "all", hasErrors: totalErrors > 0,
          errors: lw.errorCount(totalErrors))
      ]
        + store.catalog.services.map { each in
          StreamRow(
            id: each.id, title: each.name,
            line: lw.lines(Format.count(Double(lines[each.id] ?? 0))),
            current: picked == each.id, hasErrors: (errors[each.id] ?? 0) > 0,
            errors: lw.errorCount(errors[each.id] ?? 0))
        },
      hasStream: picked != nil,
      noneMatch: shown.isEmpty && filtered,
      noneBody: lw.noneBody(streamName),
      logLabel: lw.logLabel(streamName),
      lines: shown.map { entry in
        PMLogLine(
          id: entry.id, text: entry.text, level: logLevel(entry.level),
          time: app.format.log(entry.at), source: service == nil ? names[entry.serviceId] : nil)
      },
      streaming: filter.pausedAt == nil && store.state.live,
      logMessages: logMessages(words),
      paused: filter.pausedAt != nil,
      emptyState: PMEmptyStateProps(title: lw.emptyTitle, icon: .terminal, description: lw.emptyBody))
  }

  private var actions: LogsActions {
    LogsActions(
      onQueryChange: { app.logsFilter.query = $0 },
      onLevelChange: { app.logsFilter.level = $0 },
      onWrapChange: { app.store.state.settings.wrapLogs = $0 },
      onOpenStream: { stream = $0 },
      onClearFilter: {
        app.logsFilter.query = ""
        app.logsFilter.level = "all"
      },
      onToggleTail: {
        app.logsFilter.pausedAt = app.logsFilter.pausedAt == nil ? app.store.now : nil
      },
      onBack: { stream = "" },
      onRetry: { app.retry() })
  }
}
