// The plan: what the account is on and when it renews, the three plans on the
// period chosen, each offering the step it is from here (upgrade through the
// checkout, move down after a question, switch the period), and the receipts.
// Written by hand: the table's actions follow the plan the account is on.

import PolymorphUI
import SwiftUI

struct PlanScreen: View {
  @Environment(AppModel.self) private var app
  @State private var period: Period?
  @State private var down: PlanId?

  var body: some View {
    Group {
      if let account = app.store.account { page(account) }
    }
    .task { await app.load("plan") }
  }

  private func page(_ account: Account) -> some View {
    let words = app.words.plan
    let store = app.store
    let current = store.plan(of: account)
    let shown = period ?? account.period
    let price = Billing.charge(current, account.period)
    let status = app.shown(.ready, page: "plan")
    return PMDetailPage(
      loadStatus: status == .empty ? .ready : status,
      onRetry: { app.retry() },
      title: words.title,
      meta: {
        PMStack(gap: .s1) {
          PMText { Text(words.on(current.name)) }
          PMText(size: .sm, tone: .secondary) {
            Text(
              account.plan == .free
                ? words.free
                : [
                  words.price(
                    Format.money(price, .EUR, whole: true),
                    account.period == .yearly ? words.perYear : words.perMonth),
                  Billing.renewsOn(account).map { words.renews(Format.longDay($0)) } ?? "",
                ].joined(separator: ". "))
          }
        }
      }
    ) {
      PMStack(gap: .s6) {
        PMStack(gap: .s4) {
          PMHeading(words.change, level: .level2, size: .md)
          PMSegmentedControl(
            options: [
              PMSegmentedControlOption(value: Period.monthly.rawValue, label: words.monthly),
              PMSegmentedControlOption(value: Period.yearly.rawValue, label: words.yearly),
            ],
            label: words.period, value: shown.rawValue,
            onChange: { period = Period(rawValue: $0) })
          PMPricingTable(
            plans: store.catalog.plans.map { plan in table(plan, account, shown) },
            label: words.plans, headingLevel: .headingLevel3,
            excludedLabel: app.words.welcome.notIncluded)
        }
        PMStack(gap: .s4) {
          PMHeading(words.receipts, level: .level2, size: .md)
          receipts(account)
        }
        PMConfirmDialog(
          title: words.downTitle(down.map { store.catalog.plan($0).name } ?? ""),
          confirmLabel: words.down,
          onConfirm: {
            guard let target = down else { return }
            down = nil
            store.changePlan(target, shown)
            app.announce(words.done(store.catalog.plan(target).name))
          },
          description: words.downBody(down == .free ? words.toFree : words.toSolo),
          tone: .danger, cancelLabel: app.words.common.cancel,
          open: down != nil, onOpenChange: { if !$0 { down = nil } })
      }
    }
  }

  private func table(_ plan: Plan, _ account: Account, _ period: Period) -> PMPricingPlan {
    let words = app.words.plan
    let welcome = app.words.welcome
    let price = Billing.monthlyPrice(plan, period)
    let same = plan.id == account.plan
    let action: PMPricingAction? =
      if same && (plan.id == .free || period == account.period) {
        nil
      } else if same {
        PMPricingAction(
          label: words.switchPeriod(period == .yearly ? words.yearly : words.monthly).lowercased()
            .capitalizedFirst,
          onSelect: { app.router.sheet = .checkout(plan.id, period, fromSetup: false) })
      } else if Billing.isUpgrade(from: account.plan, to: plan.id) {
        PMPricingAction(
          label: words.upgrade(plan.name),
          onSelect: { app.router.sheet = .checkout(plan.id, period, fromSetup: false) })
      } else {
        PMPricingAction(label: words.downgrade(plan.name), onSelect: { down = plan.id })
      }
    return PMPricingPlan(
      id: plan.id.rawValue, name: plan.name,
      price: price == 0 ? welcome.free : Format.money(price, .EUR, whole: true),
      period: price == 0 ? welcome.forever : welcome.perMonth,
      description: welcome.planFor[plan.id],
      features: (welcome.planPoints[plan.id] ?? []).map { PMPricingFeature(label: $0) },
      action: action, featured: same, badge: same ? words.yours : nil)
  }

  @ViewBuilder
  private func receipts(_ account: Account) -> some View {
    let words = app.words.plan
    if account.receipts.isEmpty {
      PMEmptyState(title: words.noneTitle, icon: .ledger, description: words.noneBody)
    } else {
      PMList(label: words.receiptsCaption) {
        ForEach(account.receipts.reversed()) { receipt in
          PMList.Item(
            title: Format.day(receipt.at),
            description: "\(app.store.catalog.plan(receipt.plan).name) · \(app.words.period(receipt.period)) · \(receipt.id)",
            meta: receipt.amount == 0 ? words.trial : Format.money(receipt.amount, .EUR),
            trailing: {
              PMCopyButton(
                value: receipt.id, label: words.copy(receipt.id), copiedLabel: words.copied,
                size: .sm)
            })
        }
      }
    }
  }
}

extension String {
  /// The text with its first letter a capital.
  var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }
}
