// The overview (`apps/analytics/src/screens/HomePage.tsx`): the four numbers
// the team opens the day with, each against the period before, then the
// reports they pinned in the order they chose, the month's goals, the plan's
// usage, the annotated dates and the reports changed lately.
//
// Written by hand: a pin draws its report's chart, and which chart member that
// is depends on the report's kind, which a spec cannot choose. The route holds
// the state and works the numbers out away from the main thread; the view
// below it holds none.
//
// On a phone the pins are one column. The web's half and full widths mean
// nothing there, so the arrange drawer orders, removes and adds pins and has
// no width control.

import PolymorphUI
import SwiftUI

/// What Ferrule's plan on Tidemark allows a month. The meter warns as the month fills it.
private let eventQuota = 6000.0
private let seatQuota = 5

/// The four headline numbers and the month's progress, worked out together.
struct OverviewNumbers: Sendable {
  var stats: [MeasureKey: (now: Double?, before: Double?)]
  var monthSignups: Double
  var monthActivation: Double?
  var monthEvents: Double

  static let measures: [MeasureKey] = [.activeAccounts, .signups, .activationRate, .mrr]

  static func of(_ context: RunContext, preset: Preset, segmentId: String?) -> OverviewNumbers {
    let lastDay = context.data.lastDay
    let range = Time.resolveRange(.of(preset), lastDay)
    let scope = Scope(range: range, segmentId: segmentId)
    var before = scope
    before.range = Time.previousRange(range)
    var stats: [MeasureKey: (now: Double?, before: Double?)] = [:]
    for measure in measures {
      stats[measure] = (Query.total(context, measure, scope), Query.total(context, measure, before))
    }
    let month = Scope(range: DayRange(Time.monthOf(lastDay), lastDay))
    let signups = Query.total(context, .signups, month) ?? 0
    return OverviewNumbers(
      stats: stats, monthSignups: signups,
      monthActivation: Query.total(context, .activationRate, month),
      monthEvents: (Query.total(context, .featureUses, month) ?? 0) + signups
        + (Query.total(context, .activations, month) ?? 0))
  }

  static func unit(_ measure: MeasureKey) -> ValueUnit {
    switch measure {
    case .activationRate: .percent
    case .mrr: .money
    default: .count
    }
  }

  static func label(_ measure: MeasureKey) -> String {
    switch measure {
    case .activeAccounts: Words.Home.Stats.active
    case .signups: Words.Home.Stats.signups
    case .activationRate: Words.Home.Stats.activation
    default: Words.Home.Stats.mrr
    }
  }
}

/// What the overview's answers depend on: a change elsewhere does not work them out again.
private struct OverviewKey: Hashable {
  var run: RunKey
  var preset: Preset
  var segmentId: String?
  var pins: [String]
  var defs: [ReportDef]
}

struct OverviewRoute: View {
  @Environment(Tidemark.self) private var app
  static let key = "overview"

  @State private var numbers: OverviewNumbers?
  @State private var runs: [String: Run] = [:]
  @State private var arranging = false
  @State private var editingGoals = false
  @State private var goalSignups: Double?
  @State private var goalRate: Double?
  @State private var goalsTried = false
  @State private var refreshing = false

  var body: some View {
    if let session = app.session {
      let state = session.state
      let preset = state.home.range
      let segmentId = state.home.segmentId
      let pins = state.pins.compactMap { state.report($0.reportId) }
      let key = OverviewKey(
        run: session.runKey, preset: preset, segmentId: segmentId, pins: pins.map(\.id),
        defs: pins.map(\.def))
      OverviewView(
        model: model(session, pins: pins),
        actions: actions(session))
        .task { await app.load(Self.key) }
        .task(id: key) { await work(session, pins: pins, preset: preset, segmentId: segmentId) }
    }
  }

  /// The numbers and each pin's report, away from the main thread.
  private func work(_ session: Session, pins: [SavedReport], preset: Preset, segmentId: String?) async {
    let context = session.context
    numbers = await Task.detached(priority: .userInitiated) {
      OverviewNumbers.of(context, preset: preset, segmentId: segmentId)
    }.value
    var next: [String: Run] = [:]
    for report in pins {
      var def = report.def
      if let segmentId { def.segmentId = segmentId }
      next[report.id] = await session.run(def)
      if Task.isCancelled { return }
    }
    runs = next
  }

  private func model(_ session: Session, pins: [SavedReport]) -> OverviewModel {
    let state = session.state
    let format = session.format
    let busy = app.isLoading(Self.key) || refreshing || numbers == nil
    let range = Time.resolveRange(.of(state.home.range), session.data.lastDay)
    let stats = OverviewNumbers.measures.map { measure -> PMStatProps in
      let unit = OverviewNumbers.unit(measure)
      let pair = numbers?.stats[measure]
      let now = pair?.now ?? nil
      let then = pair?.before ?? nil
      let change: Double? = now.flatMap { now in then.flatMap { $0 == 0 ? nil : (now - $0) / abs($0) } }
      let rate = unit == .money ? format.rate : 1
      return PMStatProps(
        label: OverviewNumbers.label(measure), value: format.short(now.map { $0 * rate }, unit),
        numeric: true,
        delta: change.map {
          PMStatDelta(value: format.percent(abs($0)), direction: $0 >= 0 ? .up : .down, positive: $0 >= 0)
        },
        deltaLabel: change.map { _ in { facts in Words.Home.Stats.against(facts.value, facts.direction == .up) } },
        loading: busy, loadingLabel: Words.Home.Stats.loading)
    }
    let goals = state.goals
    let signups = numbers?.monthSignups ?? 0
    let activation = numbers?.monthActivation
    let events = numbers?.monthEvents ?? 0
    let pinned = Set(state.pins.map(\.reportId))
    let failed: PMLoadStatus? =
      if case .failed = app.status(Self.key) { app.status(Self.key) } else { nil }
    return OverviewModel(
      loadStatus: failed ?? .ready,
      title: Words.Home.title(session.me.first),
      description: Words.Home.description(format.range(range.start, range.end)),
      preset: state.home.range.rawValue,
      presets: Words.Home.ranges.map { PMSegmentedControlOption(value: $0.rawValue, label: Words.Home.range($0)) },
      segmentId: state.home.segmentId,
      segments: options(state.segments.map { ($0.id, $0.name) }),
      refreshing: refreshing,
      stats: stats,
      pins: pins.enumerated().map { index, report in
        PinModel(
          report: report, run: runs[report.id], first: index == 0, last: index == pins.count - 1,
          busy: busy)
      },
      format: format,
      goalSignups: Words.Home.Goals.signupsOf(
        format.value(signups, .count), format.value(Double(goals.signups), .count)),
      goalSignupsShare: min(100, (signups / Double(max(goals.signups, 1)) * 100).rounded()),
      goalActivation: Words.Home.Goals.activationOf(
        format.percent(activation, digits: 0), format.percent(goals.activationRate, digits: 0)),
      goalActivationShare: min(100, ((activation ?? 0) / max(goals.activationRate, 0.01) * 100).rounded()),
      events: events,
      eventsText: Words.Home.Usage.eventsOf(format.value(events, .count), format.value(eventQuota, .count)),
      seats: Double(Catalog.people.count),
      seatsText: Words.Home.Usage.seatsOf(Catalog.people.count, seatQuota),
      annotations: state.annotations.sorted { $0.date > $1.date }.prefix(5).map {
        PMTimelineEvent(
          title: $0.label, time: format.day(Time.dayOfIso($0.date) ?? session.data.lastDay),
          icon: annotationIcon($0.kind), tone: annotationTone($0.kind))
      },
      recent: state.reports.sorted { $0.updatedAt > $1.updatedAt }.prefix(5).map { $0 },
      arranging: arranging,
      unpinned: state.reports.filter { !pinned.contains($0.id) }
        .map { PMComboboxOption(value: $0.id, label: $0.name, description: Words.kindLabel($0.def.kind)) },
      editingGoals: editingGoals,
      goalSignupsField: goalSignups,
      goalRateField: goalRate,
      goalSignupsError: goalsTried ? signupsError : nil,
      goalRateError: goalsTried ? rateError : nil)
  }

  private var signupsError: String? {
    guard let goalSignups, goalSignups >= 1 else { return Words.Home.Goals.signupsError }
    return nil
  }

  private var rateError: String? {
    guard let goalRate, goalRate >= 1, goalRate <= 100 else { return Words.Home.Goals.activationError }
    return nil
  }

  private func actions(_ session: Session) -> OverviewActions {
    let state = session.state
    return OverviewActions(
      onRetry: { app.retry(Self.key) },
      onPresetChange: { value in Preset(rawValue: value).map { app.dispatch(.setHome(range: $0)) } },
      onSegmentChange: { value in
        app.dispatch(value == nil ? .setHome(clearSegment: true) : .setHome(segmentId: value))
      },
      onRefresh: {
        refreshing = true
        Task {
          try? await Task.sleep(for: .milliseconds(max(session.loadMillis, 400)))
          refreshing = false
          app.notify(Words.Home.refreshed)
        }
      },
      onArrange: { arranging = $0 },
      onOpenReport: { app.router.open(.report($0)) },
      onBrowse: { app.router.show(.reports) },
      onMovePin: { id, by in app.dispatch(.movePin(reportId: id, by: by)) },
      onUnpin: { report in
        app.change(
          .unpin(reportId: report.id), said: Words.Home.Pins.unpinned(report.name),
          before: Restore(pins: state.pins))
      },
      onPin: { id in id.map { app.dispatch(.pinReport(reportId: $0)) } },
      onDrill: { app.router.open(.accounts($0)) },
      onAccount: { app.router.open(.account($0)) },
      onAllAnnotations: { app.router.show(.annotations) },
      onEditGoals: { open in
        if open {
          goalSignups = Double(state.goals.signups)
          goalRate = (state.goals.activationRate * 100).rounded()
          goalsTried = false
        }
        editingGoals = open
      },
      onGoalSignups: { goalSignups = $0 },
      onGoalRate: { goalRate = $0 },
      onSaveGoals: {
        goalsTried = true
        guard signupsError == nil, rateError == nil, let goalSignups, let goalRate else { return }
        app.dispatch(.setGoals(signups: Int(goalSignups), activationRate: goalRate / 100))
        app.notify(Words.Home.Goals.saved)
        editingGoals = false
      })
  }
}

// MARK: - The view

struct PinModel {
  var report: SavedReport
  /// `nil` until the report has run.
  var run: Run?
  var first: Bool
  var last: Bool
  var busy: Bool
}

struct OverviewModel {
  var loadStatus: PMLoadStatus
  var title: String
  var description: String
  var preset: String
  var presets: [PMSegmentedControlOption]
  var segmentId: String?
  var segments: [PMSelectOptionEntry]
  var refreshing: Bool
  var stats: [PMStatProps]
  var pins: [PinModel]
  var format: Format
  var goalSignups: String
  var goalSignupsShare: Double
  var goalActivation: String
  var goalActivationShare: Double
  var events: Double
  var eventsText: String
  var seats: Double
  var seatsText: String
  var annotations: [PMTimelineEvent]
  var recent: [SavedReport]
  var arranging: Bool
  var unpinned: [PMComboboxOption]
  var editingGoals: Bool
  var goalSignupsField: Double?
  var goalRateField: Double?
  var goalSignupsError: String?
  var goalRateError: String?
}

struct OverviewActions {
  let onRetry: @MainActor () -> Void
  let onPresetChange: @MainActor (String) -> Void
  let onSegmentChange: @MainActor (String?) -> Void
  let onRefresh: @MainActor () -> Void
  let onArrange: @MainActor (Bool) -> Void
  let onOpenReport: @MainActor (String) -> Void
  let onBrowse: @MainActor () -> Void
  let onMovePin: @MainActor (String, Int) -> Void
  let onUnpin: @MainActor (SavedReport) -> Void
  let onPin: @MainActor (String?) -> Void
  let onDrill: @MainActor (Drill) -> Void
  let onAccount: @MainActor (String) -> Void
  let onAllAnnotations: @MainActor () -> Void
  let onEditGoals: @MainActor (Bool) -> Void
  let onGoalSignups: @MainActor (Double?) -> Void
  let onGoalRate: @MainActor (Double?) -> Void
  let onSaveGoals: @MainActor () -> Void
}

@MainActor
struct OverviewView: View {
  let model: OverviewModel
  let actions: OverviewActions

  var body: some View {
    PMDashboard(
      loadStatus: model.loadStatus, onRetry: actions.onRetry, title: model.title,
      primary: { primary },
      description: model.description,
      actions: {
        PMStack(gap: .s3) {
          PMSegmentedControl(
            options: model.presets, label: Words.Home.range, value: model.preset,
            onChange: actions.onPresetChange, size: .sm)
          PMInline(gap: .s2, align: .center, wrap: true) {
            PMSelect(
              options: model.segments, size: .sm, emptyOption: Words.Home.everyone,
              value: model.segmentId, onChange: actions.onSegmentChange,
              ariaLabel: Words.Home.segment)
            PMButton(
              label: Words.Home.arrange, appearance: .outlineNeutral, size: .sm, icon: .sort,
              onClick: { actions.onArrange(true) })
          }
        }
      },
      onRefresh: actions.onRefresh, refreshing: model.refreshing, refreshLabel: Words.Home.refresh,
      stats: model.stats,
      secondary: {
        PMStack(gap: .s6) {
          goals
          usage
          annotated
          recent
        }
      }
    )
    .overlay {
      arrange
      goalsDialog
    }
  }

  @ViewBuilder
  private var primary: some View {
    if model.pins.isEmpty {
      PMDashboard.Panel {
        PMEmptyState(
          title: Words.Home.Pins.emptyTitle, icon: .pinned, description: Words.Home.Pins.emptyBody,
          action: {
            PMButton(label: Words.Home.Pins.emptyAction, appearance: .softAccent, onClick: actions.onBrowse)
          })
      }
    } else {
      PMStack(gap: .s6) {
        ForEach(model.pins, id: \.report.id) { pin in
          PinPanel(pin: pin, format: model.format, actions: actions)
        }
      }
    }
  }

  private var goals: some View {
    let words = Words.Home.Goals.self
    return PMDashboard.Panel(title: words.title) {
      PMStack(gap: .s4) {
        PMStack(gap: .s2) {
          PMInline(gap: .s2, justify: .between, wrap: true) {
            PMText(words.signups, size: .sm)
            PMText(model.goalSignups, size: .sm, tone: .secondary)
          }
          PMProgress(value: model.goalSignupsShare, label: words.signups)
        }
        PMStack(gap: .s2) {
          PMInline(gap: .s2, justify: .between, wrap: true) {
            PMText(words.activation, size: .sm)
            PMText(model.goalActivation, size: .sm, tone: .secondary)
          }
          PMProgress(value: model.goalActivationShare, label: words.activation)
        }
        PMInline {
          PMButton(
            label: words.edit, appearance: .outlineNeutral, size: .sm, icon: .edit,
            onClick: { actions.onEditGoals(true) })
        }
      }
    }
  }

  private var usage: some View {
    let words = Words.Home.Usage.self
    return PMDashboard.Panel(title: words.title) {
      PMStack(gap: .s4) {
        PMMeter(
          label: words.events, value: model.events, max: eventQuota, warning: eventQuota * 0.8,
          danger: eventQuota, valueText: model.eventsText,
          messages: PMMeterMessages(warning: words.high, danger: words.over))
        PMMeter(
          label: words.seats, value: model.seats, max: Double(seatQuota), valueText: model.seatsText)
      }
    }
  }

  private var annotated: some View {
    let words = Words.Home.Annotations.self
    return PMDashboard.Panel(title: words.title) {
      PMStack(gap: .s3) {
        if model.annotations.isEmpty {
          PMText(words.none, tone: .secondary)
        } else {
          PMTimeline(events: model.annotations, label: words.label)
        }
        PMInline {
          PMButton(
            label: words.all, appearance: .ghostAccent, size: .sm, onClick: actions.onAllAnnotations)
        }
      }
    }
  }

  private var recent: some View {
    let words = Words.Home.Recent.self
    return PMDashboard.Panel(title: words.title) {
      PMList(label: words.label) {
        ForEach(model.recent) { report in
          PMList.Item(
            title: report.name,
            description: "\(Words.kindLabel(report.def.kind)) \(words.by(personName(report.ownerId)))",
            onSelect: { actions.onOpenReport(report.id) })
        }
      }
    }
  }

  /// The drawer that orders the pins, removes one and adds another.
  private var arrange: some View {
    let words = Words.Home.ArrangeDrawer.self
    return PMDrawer(
      title: words.title, open: model.arranging, onOpenChange: actions.onArrange,
      footer: {
        PMButton(label: words.done, appearance: .solidAccent, onClick: { actions.onArrange(false) })
      }
    ) {
      PMStack(gap: .s5) {
        if model.pins.isEmpty {
          PMText(words.empty, tone: .secondary)
        } else {
          PMList(label: words.list) {
            ForEach(model.pins, id: \.report.id) { pin in
              let report = pin.report
              PMList.Item(
                title: report.name, description: Words.kindLabel(report.def.kind),
                trailing: {
                  PMInline(gap: .s1, align: .center, wrap: false) {
                    PMButton(
                      label: words.upOf(report.name), appearance: .ghostNeutral, size: .sm, icon: .up,
                      iconOnly: true, disabled: pin.first,
                      onClick: { actions.onMovePin(report.id, -1) })
                    PMButton(
                      label: words.downOf(report.name), appearance: .ghostNeutral, size: .sm,
                      icon: .down, iconOnly: true, disabled: pin.last,
                      onClick: { actions.onMovePin(report.id, 1) })
                    PMButton(
                      label: words.unpinOf(report.name), appearance: .ghostNeutral, size: .sm,
                      icon: .remove, iconOnly: true, onClick: { actions.onUnpin(report) })
                  }
                })
            }
          }
        }
        PMFormField(label: words.add, description: model.unpinned.isEmpty ? words.none : nil) {
          PMCombobox(
            options: model.unpinned, value: nil, onChange: actions.onPin,
            placeholder: words.addPlaceholder, disabled: model.unpinned.isEmpty)
        }
      }
    }
  }

  private var goalsDialog: some View {
    let words = Words.Home.Goals.self
    return PMDialog(
      title: words.editTitle, open: model.editingGoals, onOpenChange: actions.onEditGoals,
      footer: {
        PMInline(gap: .s2, justify: .end) {
          PMButton(
            label: words.cancel, appearance: .ghostNeutral, onClick: { actions.onEditGoals(false) })
          PMButton(label: words.save, appearance: .solidAccent, onClick: actions.onSaveGoals)
        }
      }
    ) {
      PMStack(gap: .s4) {
        PMFormField(label: words.signupsField, error: model.goalSignupsError, required: true) {
          PMNumberInput(value: model.goalSignupsField, onChange: actions.onGoalSignups, min: 1)
        }
        PMFormField(label: words.activationField, error: model.goalRateError, required: true) {
          PMNumberInput(
            value: model.goalRateField, onChange: actions.onGoalRate, min: 1, max: 100,
            suffix: "%")
        }
      }
    }
  }
}

/// One pinned report: its headline, its chart, and what can be done with the pin.
@MainActor
private struct PinPanel: View {
  let pin: PinModel
  let format: Format
  let actions: OverviewActions

  var body: some View {
    let report = pin.report
    let words = Words.Home.Pins.self
    PMDashboard.Panel(title: report.name) {
      PMStack(gap: .s3) {
        PMInline(gap: .s2, align: .center, justify: .between) {
          PMBadge(Words.kindLabel(report.def.kind), icon: kindIcon(report.def.kind))
          PMInline(gap: .s1, align: .center, wrap: false) {
            PMButton(
              label: words.open, appearance: .ghostAccent, size: .sm,
              onClick: { actions.onOpenReport(report.id) })
            PMMenu(
              trigger: {
                PMButton(
                  label: words.more(report.name), appearance: .ghostNeutral, size: .sm,
                  icon: .overflow, iconOnly: true)
              },
              items: [
                .item(PMMenuItemEntry(label: words.up, icon: .up, disabled: pin.first, onSelect: {
                  actions.onMovePin(report.id, -1)
                })),
                .item(PMMenuItemEntry(label: words.down, icon: .down, disabled: pin.last, onSelect: {
                  actions.onMovePin(report.id, 1)
                })),
                .separator,
                .item(PMMenuItemEntry(label: words.unpin, icon: .remove, tone: .danger, onSelect: {
                  actions.onUnpin(report)
                })),
              ])
          }
        }
        switch pin.run {
        case nil:
          PMText(Words.Common.loading, size: .sm, tone: .secondary)
        case .broken(let fault):
          PMEmptyState(
            title: words.broken, icon: .warning, description: fault,
            action: {
              PMButton(
                label: words.fix, appearance: .outlineNeutral, onClick: { actions.onOpenReport(report.id) })
            })
        case .done(let result):
          if let headline = result.headlines.first {
            let value =
              headline.text ?? format.value(headline.value, headline.unit == .text ? .count : headline.unit)
            let change = headline.change.map { " (\(format.change($0)))" } ?? ""
            PMText("\(headline.label): \(value)\(change)", size: .sm, tone: .secondary)
          }
          ReportChart(
            result: result, label: report.name, format: format, size: .sm, loading: pin.busy,
            onDrill: actions.onDrill, onAccount: actions.onAccount)
        }
      }
    }
  }
}
