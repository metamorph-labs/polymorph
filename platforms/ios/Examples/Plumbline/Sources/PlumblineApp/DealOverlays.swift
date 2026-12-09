// What a deal action opens over any screen (`parts/DealActions.tsx`): the
// deal form in a Drawer, which an iPhone draws as a sheet from the bottom,
// the win and loss Dialogs, and the delete confirmation. Each change says so
// in the Toast and offers Undo.

import PolymorphUI
import SwiftUI

struct DealOverlays: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let close = { app.overlay = nil }
    ZStack {
      switch app.overlay {
      case .form(let dealId, let accountId, let stage):
        DealForm(dealId: dealId, accountId: accountId, stage: stage, onClose: close)
          .id(app.overlay?.id)
      case .win(let id):
        if let deal = app.state.deal(id) { WinDialog(deal: deal, onClose: close).id(id) }
      case .lose(let id):
        if let deal = app.state.deal(id) { LoseDialog(deal: deal, onClose: close).id(id) }
      case .remove, nil:
        EmptyView()
      }
      remove
    }
  }

  /// The delete confirmation. A deleted deal's page closes; Undo brings the deal back.
  private var remove: some View {
    let ids: Set<String> = if case .remove(let ids) = app.overlay { ids } else { [] }
    let removing = app.state.deals.filter { ids.contains($0.id) }
    return PMConfirmDialog(
      title: Words.Remove.title(removing.count, removing.first?.name ?? ""),
      confirmLabel: Words.Remove.confirm,
      onConfirm: {
        let said =
          removing.count == 1
          ? Words.Deal.deleted(removing[0].name) : Words.Deal.deletedMany(removing.count)
        app.overlay = nil
        app.router.close { destination in
          if case .deal(let id) = destination { return ids.contains(id) }
          return false
        }
        app.change(.delete(ids), said: said)
      },
      description: Words.Remove.body, tone: .danger, cancelLabel: Words.Common.cancel,
      open: !removing.isEmpty,
      onOpenChange: { if !$0 { app.overlay = nil } })
  }
}

/// The deal form. It checks on save and names every fault at the top.
private struct DealForm: View {
  @Environment(AppModel.self) private var app
  let dealId: String?
  let onClose: @MainActor () -> Void
  @State private var name: String
  @State private var accountId: String?
  @State private var ownerId: String
  @State private var value: Double?
  @State private var stage: Stage
  @State private var forecast: Forecast
  @State private var closeDay: Int
  @State private var source: Source
  @State private var nextStep: String
  @State private var nextStepDay: Int?
  /// The faults as the last attempt to save found them. They change on the
  /// next attempt and not while a field is corrected, so the save button does
  /// not move under the press that follows.
  @State private var faults: [String: String] = [:]

  @MainActor
  init(dealId: String?, accountId: String?, stage: Stage?, onClose: @escaping @MainActor () -> Void) {
    self.dealId = dealId
    self.onClose = onClose
    _name = State(initialValue: "")
    _accountId = State(initialValue: accountId)
    _ownerId = State(initialValue: "")
    _value = State(initialValue: nil)
    _stage = State(initialValue: stage ?? .lead)
    _forecast = State(initialValue: .pipeline)
    _closeDay = State(initialValue: 0)
    _source = State(initialValue: .inbound)
    _nextStep = State(initialValue: "")
    _nextStepDay = State(initialValue: nil)
  }

  var body: some View {
    let deal = app.state.deal(dealId)
    let closed = deal.map { !$0.isOpen } ?? false
    PMDrawer(
      title: deal == nil ? Words.Form.createTitle : Words.Form.editTitle, size: .lg, open: true,
      onOpenChange: { if !$0 { onClose() } },
      description: Words.Form.description,
      footer: {
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(label: Words.Common.cancel, appearance: .ghostNeutral, onClick: onClose)
          PMButton(
            label: deal == nil ? Words.Form.create : Words.Form.save, appearance: .solidAccent,
            onClick: { save(deal) })
        }
      }, closeLabel: Words.Common.close
    ) {
      PMStack(gap: .s4) {
        if !faults.isEmpty {
          PMErrorSummary(
            title: Words.Form.errorsTitle,
            errors: ["deal-account", "deal-name", "deal-value"].compactMap { key in
              faults[key].map { PMErrorSummaryError(label: $0, fieldId: key) }
            })
        }
        PMFormField(label: Words.Form.account, error: faults["deal-account"], required: true, id: "deal-account") {
          PMCombobox(
            options: app.state.accounts.map {
              PMComboboxOption(value: $0.id, label: $0.name, description: $0.city)
            },
            value: accountId,
            onChange: { next in
              accountId = next
              // A new deal takes its account's name and owner until the person writes their own.
              if deal == nil, let account = app.state.account(next) {
                if name.trimmingCharacters(in: .whitespaces).isEmpty { name = "\(account.name): " }
                ownerId = account.ownerId
              }
            },
            emptyMessage: Words.Form.accountEmpty, placeholder: Words.Form.accountPlaceholder)
        }
        PMFormField(label: Words.Form.name, error: faults["deal-name"], required: true, id: "deal-name") {
          PMInput(value: name, onChange: { name = $0 }, placeholder: Words.Form.namePlaceholder)
        }
        PMFormField(label: Words.Form.value, error: faults["deal-value"], required: true, id: "deal-value") {
          PMNumberInput(value: value, onChange: { value = $0 }, min: 0, step: 500, prefix: "$")
        }
        PMFormField(label: Words.Form.close, required: true) {
          PMDatePicker(
            value: calendarDate(closeDay),
            onChange: { next in if let next { closeDay = day(next) } }, locale: Format.locale)
        }
        if !closed {
          PMFormField(label: Words.Form.stage) {
            PMSelect(
              options: options(Stage.open.map { ($0.rawValue, Words.stage($0)) }),
              value: stage.rawValue,
              onChange: { next in stage = next.flatMap(Stage.init(rawValue:)) ?? stage })
          }
          PMFormField(label: Words.Form.forecast) {
            PMSelect(
              options: options(Forecast.allCases.map { ($0.rawValue, Words.forecast($0)) }),
              value: forecast.rawValue,
              onChange: { next in forecast = next.flatMap(Forecast.init(rawValue:)) ?? forecast })
          }
        }
        PMFormField(label: Words.Form.owner) {
          PMSelect(
            options: options(app.state.reps.map { ($0.id, $0.name) }), value: ownerId,
            onChange: { next in if let next { ownerId = next } })
        }
        PMFormField(label: Words.Form.source) {
          PMSelect(
            options: options(Source.allCases.map { ($0.rawValue, Words.source($0)) }),
            value: source.rawValue,
            onChange: { next in source = next.flatMap(Source.init(rawValue:)) ?? source })
        }
        if !closed {
          PMFormField(label: Words.Form.nextStep) {
            PMInput(value: nextStep, onChange: { nextStep = $0 })
          }
          PMFormField(label: Words.Form.nextStepDay) {
            PMDatePicker(
              value: nextStepDay.map(calendarDate), onChange: { nextStepDay = $0.map(day) },
              locale: Format.locale, clearable: true)
          }
        }
      }
    }
    .onAppear { start(deal) }
  }

  /// The form's first values: the deal's, or a new deal's from the account and stage it starts with.
  private func start(_ deal: Deal?) {
    guard ownerId.isEmpty else { return }
    let state = app.state
    let me = app.me
    if let deal {
      name = deal.name
      accountId = deal.accountId
      ownerId = deal.ownerId
      value = deal.value
      stage = deal.isOpen ? deal.stage : .lead
      forecast = deal.forecast
      closeDay = deal.close
      source = deal.source
      nextStep = deal.nextStep
      nextStepDay = deal.nextStepDay
    } else {
      let account = state.account(accountId)
      name = account.map { "\($0.name): " } ?? ""
      ownerId = account?.ownerId ?? (me?.role == .rep ? me?.id : nil) ?? state.reps.first?.id ?? ""
      closeDay = app.today + 45
    }
  }

  private func save(_ deal: Deal?) {
    var found: [String: String] = [:]
    let clean = name.trimmingCharacters(in: .whitespaces)
    if clean.isEmpty || clean.hasSuffix(":") && app.state.account(accountId).map({ "\($0.name):" == clean }) == true {
      found["deal-name"] = Words.Form.errorName
    }
    if accountId == nil { found["deal-account"] = Words.Form.errorAccount }
    if (value ?? 0) <= 0 { found["deal-value"] = Words.Form.errorValue }
    faults = found
    guard found.isEmpty, let accountId, let value else { return }
    let draft = DealDraft(
      name: clean, accountId: accountId, ownerId: ownerId, value: value, stage: stage,
      forecast: forecast, close: closeDay, source: source,
      nextStep: nextStep.trimmingCharacters(in: .whitespaces), nextStepDay: nextStepDay)
    // The drawer closes first, so the Toast is drawn over the page and not under the sheet.
    onClose()
    if let deal {
      app.change(.edit(deal.id, draft, today: app.today), said: Words.Deal.saved(draft.name))
    } else {
      let id = app.state.nextDealId
      app.change(.create(draft, today: app.today), said: Words.Deal.created(draft.name))
      app.router.open(.deal(id))
    }
  }
}

private struct WinDialog: View {
  @Environment(AppModel.self) private var app
  let deal: Deal
  let onClose: @MainActor () -> Void
  @State private var value: Double?
  @State private var closed: Int?
  @State private var fault: String?

  var body: some View {
    let today = app.today
    PMDialog(
      title: Words.Win.title(deal.name), open: true, onOpenChange: { if !$0 { onClose() } },
      description: Words.Win.description,
      footer: {
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(label: Words.Common.cancel, appearance: .ghostNeutral, onClick: onClose)
          PMButton(
            label: Words.Win.confirm, appearance: .solidAccent, icon: .confirm,
            onClick: {
              let amount = value ?? deal.value
              guard amount > 0 else {
                fault = Words.Win.valueError
                return
              }
              let day = closed ?? today
              onClose()
              app.change(
                .win(deal.id, value: amount, day: day),
                said: Words.Deal.won(deal.name, Format.money(amount)))
            })
        }
      }, closeLabel: Words.Common.close
    ) {
      PMStack(gap: .s4) {
        PMFormField(label: Words.Win.value, error: fault, required: true) {
          PMNumberInput(
            value: value ?? deal.value, onChange: { value = $0 ?? 0 }, min: 0, step: 500, prefix: "$")
        }
        PMFormField(label: Words.Win.day, required: true) {
          PMDatePicker(
            value: calendarDate(closed ?? today), onChange: { next in if let next { closed = day(next) } },
            maxValue: calendarDate(today), locale: Format.locale)
        }
      }
    }
  }
}

private struct LoseDialog: View {
  @Environment(AppModel.self) private var app
  let deal: Deal
  let onClose: @MainActor () -> Void
  @State private var reason: LostReason?
  @State private var note = ""
  @State private var tried = false

  var body: some View {
    PMDialog(
      title: Words.Lose.title(deal.name), open: true, onOpenChange: { if !$0 { onClose() } },
      description: Words.Lose.description,
      footer: {
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(label: Words.Common.cancel, appearance: .ghostNeutral, onClick: onClose)
          PMButton(
            label: Words.Lose.confirm, appearance: .solidDanger,
            onClick: {
              tried = true
              guard let reason else { return }
              onClose()
              app.change(
                .lose(deal.id, reason: reason, note: note, day: app.today, byId: app.meId),
                said: Words.Deal.lost(deal.name))
            })
        }
      }, closeLabel: Words.Common.close
    ) {
      PMStack(gap: .s4) {
        PMFormField(
          label: Words.Lose.reason, error: tried && reason == nil ? Words.Lose.reasonError : nil,
          required: true
        ) {
          PMSelect(
            options: options(LostReason.allCases.map { ($0.rawValue, Words.reason($0)) }),
            placeholder: Words.Lose.reasonPlaceholder, value: reason?.rawValue,
            onChange: { reason = $0.flatMap(LostReason.init(rawValue:)) })
        }
        PMFormField(label: Words.Lose.note) {
          PMTextarea(rows: 3, value: note, onChange: { note = $0 }, placeholder: Words.Lose.notePlaceholder)
        }
      }
    }
  }
}
