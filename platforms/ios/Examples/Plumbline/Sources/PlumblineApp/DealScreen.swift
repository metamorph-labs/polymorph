// One deal (`screens/DealPage.tsx`), as a DetailPage written by hand: its
// stage steps, next step edited in place, an activity timeline with a note
// composer, its contacts, and an aside of details and time in stage, which a
// phone draws under the body. Win, lose and reopen are the page's buttons;
// edit, move and delete are in its menu.
//
// An id no deal has draws the missing record with the way back. The deal
// `d-1002` fails to load its activity the first time, so the failure and its
// Try again can be seen.

import PolymorphUI
import SwiftUI

struct DealScreen: View {
  @Environment(AppModel.self) private var app
  let id: String

  var body: some View {
    if let deal = app.state.deal(id) {
      DealPage(deal: deal)
    } else {
      Missing(
        title: Words.Deal.notFoundTitle, body: Words.Deal.notFoundBody,
        action: Words.Deal.notFoundAction,
        onAction: { app.router.show(.pipeline) })
    }
  }
}

/// What a pushed screen shows when its record is gone: the way back.
struct Missing: View {
  let title: String
  let body_: String
  let action: String
  let onAction: @MainActor () -> Void

  init(title: String, body: String, action: String, onAction: @escaping @MainActor () -> Void) {
    self.title = title
    body_ = body
    self.action = action
    self.onAction = onAction
  }

  var body: some View {
    PMDetailPage(loadStatus: .ready, title: title) {
      PMEmptyState(
        title: title, icon: .search, description: body_,
        action: { PMButton(label: action, appearance: .softAccent, onClick: onAction) })
    }
  }
}

private struct DealPage: View {
  @Environment(AppModel.self) private var app
  @Environment(\.verticalSizeClass) private var height
  let deal: Deal
  @State private var kind = ActivityKind.call
  @State private var text = ""
  @State private var tried = false
  @State private var all = false
  @State private var refreshing = false

  /// The events the timeline shows before "Show older".
  private static let firstEvents = 8
  /// The days in one stage from which a deal has sat longer than usual, and from which it is stalled.
  private static let stageLong = 21.0
  private static let stageStalled = 45.0

  private var activityKey: String { "activity:\(deal.id)" }

  var body: some View {
    let open = deal.isOpen
    let status = app.shown("deal:\(deal.id)", .ready)
    // A deal that has not loaded offers nothing to act on: the header keeps its name only.
    let loaded = status == .ready
    PMDetailPage(
      loadStatus: status,
      onRetry: { app.retry() },
      title: deal.name,
      meta: { if loaded { meta } },
      actions: {
        if loaded {
          PMInline(gap: .s2, align: .center, wrap: true) {
            if open {
              PMButton(
                label: Words.Deal.win, appearance: .solidAccent, icon: .confirm,
                onClick: { app.overlay = .win(deal.id) })
              PMButton(
                label: Words.Deal.lose, appearance: .outlineNeutral,
                onClick: { app.overlay = .lose(deal.id) })
            } else {
              PMButton(
                label: Words.Deal.reopen, appearance: .outlineNeutral, icon: .undo,
                onClick: { app.move([deal.id], to: .negotiation) })
            }
            PMMenu(
              trigger: {
                PMButton(
                  label: Words.Deal.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true)
              },
              items: app.dealEntries(deal, brief: true), align: .end)
          }
        }
      },
      aside: { aside },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      },
      refreshing: refreshing
    ) {
      PMStack(gap: .s5) {
        steps
        nextStep
        activity
        contacts
      }
    }
    .task(id: deal.id) {
      await app.visit("deal:\(deal.id)")
      await app.visit(activityKey)
    }
  }

  private var meta: some View {
    PMInline(gap: .s2, align: .center, wrap: true) {
      StageBadge(stage: deal.stage)
      if deal.isOpen { ForecastBadge(forecast: deal.forecast) }
      PMText(Format.money(deal.value), size: .sm, tone: .secondary)
      PMText(app.name(deal.ownerId), size: .sm)
    }
  }

  // MARK: The stage

  private var steps: some View {
    let open = deal.isOpen
    // A closed deal has every step behind it: Stepper completes each step before `activeIndex`.
    let index = open ? Stage.open.firstIndex(of: deal.stage) ?? 0 : Stage.open.count + 1
    let select: @MainActor (Double) -> Void = { picked in
      let at = Int(picked)
      if at < Stage.open.count {
        let stage = Stage.open[at]
        if stage != deal.stage { app.move([deal.id], to: stage) }
      } else {
        app.overlay = .win(deal.id)
      }
    }
    let steps =
      Stage.open.map { PMStep(label: Words.stage($0)) } + [
        PMStep(label: open ? Words.Deal.closedStep : Words.stage(deal.stage), error: deal.stage == .lost)
      ]
    return PMStack(gap: .s2) {
      PMStepper(
        steps: steps,
        activeIndex: Double(index),
        onStepSelect: open ? select : nil,
        // Five steps across a phone in portrait leave each label a fifth of the
        // width, and "Negotiation" breaks inside the word, so the steps stand in a
        // column there; on its side the phone has the width for a row.
        orientation: height == .compact ? .horizontal : .vertical)
      if open { PMText(Words.Deal.stepsHint, size: .sm, tone: .secondary) }
    }
  }

  // MARK: The next step

  private var nextStep: some View {
    PMCard(title: Words.Deal.nextStepTitle) {
      if deal.isOpen {
        PMStack(gap: .s4) {
          PMInlineEdit(
            value: deal.nextStep,
            onCommit: { next in
              app.dispatch(.nextStep(deal.id, text: next, day: deal.nextStepDay))
              app.say(Words.Deal.nextStepSaved)
            }, label: Words.Deal.nextStepLabel, placeholder: Words.Deal.nextStepPlaceholder)
          PMFormField(label: Words.Deal.dueLabel) {
            PMDatePicker(
              value: deal.nextStepDay.map(calendarDate),
              onChange: { next in
                app.dispatch(.nextStep(deal.id, text: deal.nextStep, day: next.map(day)))
              }, locale: Format.locale, clearable: true, size: .sm)
          }
        }
      } else {
        PMText(Words.Deal.nextStepClosed, tone: .secondary)
      }
    }
  }

  // MARK: Activity

  private var activity: some View {
    let events = timeline
    let visible = all ? events : Array(events.prefix(Self.firstEvents))
    return PMCard(title: Words.Deal.activityTitle) {
      PMStack(gap: .s5) {
        PMStack(gap: .s3) {
          PMSegmentedControl(
            options: ActivityKind.allCases.map {
              PMSegmentedControlOption(value: $0.rawValue, label: Words.kind($0))
            },
            label: Words.Deal.activityKind, value: kind.rawValue,
            onChange: { value in kind = ActivityKind(rawValue: value) ?? kind }, size: .sm)
          PMFormField(
            label: Words.Deal.activityText,
            error: tried && text.trimmingCharacters(in: .whitespaces).isEmpty
              ? Words.Deal.activityRequired : nil
          ) {
            PMTextarea(
              rows: 2, value: text, onChange: { text = $0 },
              placeholder: Words.Deal.activityPlaceholder)
          }
          PMInline {
            PMButton(
              label: Words.Deal.activityAdd, appearance: .softAccent, icon: .add,
              onClick: { log() })
          }
        }
        if !app.visited.contains(activityKey) && app.forced == nil {
          PMText("\(Words.Common.loading)…", tone: .secondary)
        } else if !app.activityLoads(deal.id) {
          PMAlert(
            tone: .danger, title: Words.Deal.activityFailedTitle,
            action: {
              PMButton(
                label: Words.Deal.retry, appearance: .outlineNeutral, size: .sm, icon: .refresh,
                onClick: { app.retry(deal.id) })
            }
          ) {
            PMText(Words.Deal.activityFailedBody)
          }
        } else {
          PMStack(gap: .s3) {
            PMTimeline(events: visible, label: Words.Deal.activityLabel(deal.name))
            if events.count > visible.count {
              PMInline {
                PMButton(
                  label: Words.Deal.older(events.count - visible.count), appearance: .ghostNeutral,
                  size: .sm, onClick: { all = true })
              }
            }
          }
        }
      }
    }
  }

  private func log() {
    tried = true
    let clean = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !clean.isEmpty else { return }
    app.dispatch(.log(deal.id, kind: kind, text: clean, day: app.today, byId: app.meId))
    text = ""
    tried = false
    app.say(Words.Deal.activityAdded)
  }

  /// The deal's stage changes and its activity as one timeline, newest first.
  private var timeline: [PMTimelineEvent] {
    struct Dated {
      var day: Int
      var order: Int
      var event: PMTimelineEvent
    }
    var dated: [Dated] = []
    for (index, entry) in deal.history.enumerated() {
      let title =
        index == 0
        ? Words.Deal.activityCreated
        : entry.stage == .won
          ? Words.Deal.activityWon
          : entry.stage == .lost
            ? Words.Deal.activityLost(deal.lostReason.map(Words.reason) ?? Words.stage(.lost))
            : Words.Deal.activityMoved(Words.stage(entry.stage))
      let icon: PMIconRole =
        switch entry.stage {
        case .won: .confirm
        case .lost: .close
        default: .next
        }
      dated.append(
        Dated(
          day: entry.day, order: index,
          event: PMTimelineEvent(
            title: title, time: Format.day(entry.day), icon: icon,
            tone: stageTimelineTone(entry.stage))))
    }
    for (index, activity) in app.state.activities.filter({ $0.dealId == deal.id }).enumerated() {
      dated.append(
        Dated(
          day: activity.day, order: 100 + index,
          event: PMTimelineEvent(
            title: activity.text, time: Format.day(activity.day),
            detail: Words.Deal.activityBy(Words.kind(activity.kind), app.name(activity.byId)),
            icon: kindIcon(activity.kind), tone: .neutral)))
    }
    return dated.sorted { $0.day != $1.day ? $0.day > $1.day : $0.order > $1.order }.map(\.event)
  }

  // MARK: Contacts

  private var contacts: some View {
    let people = app.state.contacts.filter { deal.contactIds.contains($0.id) }
    return PMCard(title: Words.Deal.contactsTitle) {
      if people.isEmpty {
        PMText(Words.Deal.contactsNone, tone: .secondary)
      } else {
        PMList(label: Words.Deal.contactsLabel) {
          ForEach(people) { contact in
            PMList.Item(title: contact.name, description: "\(contact.title) · \(contact.email)")
          }
        }
      }
    }
  }

  // MARK: The aside

  private var aside: some View {
    let today = app.today
    let open = deal.isOpen
    let inStage = today - (deal.history.last?.day ?? deal.created)
    let company = app.state.account(deal.accountId)
    var items: [PMDescriptionListItem] = []
    func add(_ term: String, _ value: String) {
      items.append(PMDescriptionListItem(term: term, detail: AnyView(PMText(value))))
    }
    if let company {
      items.append(
        PMDescriptionListItem(
          term: Words.Deal.account,
          detail: AnyView(
            PMLink(
              company.name, href: "account:\(company.id)",
              onNavigate: { _ in app.router.open(.account(company.id)) }))))
    }
    add(Words.Deal.owner, app.name(deal.ownerId))
    add(Words.Deal.value, Format.money(deal.value))
    if open { add(Words.Deal.category, Words.forecast(deal.forecast)) }
    add(
      open ? Words.Deal.close : Words.Deal.closedOn,
      open
        ? "\(Format.day(deal.close)) (\(Words.Common.fromToday(deal.close - today)))"
        : Format.day(deal.close))
    if let reason = deal.lostReason { add(Words.Deal.reason, Words.reason(reason)) }
    add(Words.Deal.created, Format.day(deal.created))
    add(Words.Deal.source, Words.source(deal.source))
    add(Words.Deal.id, Words.Common.dealId(deal.id))
    return PMStack(gap: .s5) {
      PMCard(title: Words.Deal.factsTitle) { PMDescriptionList(items: items) }
      PMCard(title: Words.Deal.ageTitle) {
        if open {
          PMMeter(
            label: Words.Deal.ageLabel, value: Double(max(inStage, 0)), max: 60,
            warning: Self.stageLong, danger: Self.stageStalled,
            valueText: Words.Deal.age(inStage, Words.stage(deal.stage)))
        } else {
          PMText(Words.Deal.cycle(deal.close - deal.created))
        }
      }
    }
  }
}
