// Home: the web's dashboard. The four numbers (outstanding, paid this month,
// overdue, days to be paid), income by month, who the person is waiting on,
// the first tasks that tick themselves, the plan's allowance, setup's resume
// notice, and the tour, which on a phone is a sheet per step. A new account
// with no invoice sees the way to write one or to load samples. Written by
// hand: the chart's series and the tasks' actions are built from the account,
// and the tour is opened by the app.

import PolymorphUI
import SwiftUI

struct HomeScreen: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    Group {
      if let account = app.store.account {
        page(account)
      }
    }
    .task { await app.load("home") }
  }

  private func page(_ account: Account) -> some View {
    let words = app.words.home
    let store = app.store
    let today = store.today
    let currency = account.business.currency
    let summary = Ledger.summarise(account.invoices, today: today)
    let status = app.shown(.ready, page: "home")
    let none = account.invoices.isEmpty || status == .empty
    let money = { (amount: Double) in Format.money(amount, currency, whole: true) }
    let change = summary.paidThisMonth - summary.paidLastMonth
    let first = account.name.split(separator: " ").first.map(String.init) ?? account.name
    return PMDashboard(
      loadStatus: status == .empty ? .ready : status,
      onRetry: { app.retry() },
      title: words.greeting(partOfDay(store.clock()), first),
      primary: {
        if !account.setup.finished { resume(account) }
        if none {
          empty
        } else {
          income(account)
          waiting(account)
        }
      },
      description: [account.business.name, Format.longDay(today)].filter { !$0.isEmpty }
        .joined(separator: " · "),
      actions: {
        PMButton(
          label: words.newInvoice, appearance: .solidAccent, icon: .add,
          onClick: { app.newInvoice() })
      },
      onRefresh: {
        refreshing = true
        Task {
          try? await Task.sleep(for: .seconds(store.loadSeconds))
          refreshing = false
          app.announce(words.refreshed)
        }
      },
      refreshing: refreshing,
      stats: none
        ? []
        : [
          PMStatProps(
            label: words.outstanding, value: money(summary.outstanding), numeric: true,
            description: Format.plural(summary.outstandingCount, "invoice")),
          PMStatProps(
            label: words.paid, value: money(summary.paidThisMonth), numeric: true,
            delta: summary.paidLastMonth == 0 && summary.paidThisMonth == 0
              ? nil
              : PMStatDelta(
                value: money(abs(change)), direction: change >= 0 ? .up : .down,
                positive: change >= 0),
            deltaLabel: { facts in words.paidDelta(facts.value) }),
          PMStatProps(
            label: words.overdue, value: money(summary.overdue), numeric: true,
            description: summary.overdueCount == 0
              ? words.nothingLate : Format.plural(summary.overdueCount, "invoice")),
          PMStatProps(
            label: words.days, value: summary.daysToPay.map(String.init) ?? "–", numeric: true,
            description: summary.daysToPay == nil ? words.daysNone : words.daysNote),
        ],
      secondary: {
        if !(app.tasksHidden && Tasks.of(account).allSatisfy(\.done)) { tasks(account) }
        allowance(account)
      }
    )
    .overlay {
      PMTour(
        steps: words.tour.map { PMTourStep(id: $0.id, title: $0.title, body: $0.body) },
        open: app.touring,
        onEnd: { app.endTour($0) },
        messages: PMTourMessages(
          next: words.tourNext, previous: words.tourPrevious, done: words.tourDone,
          close: words.tourClose,
          position: { words.tourPosition(Int($0), Int($1)) }))
    }
  }

  private func partOfDay(_ date: Date) -> String {
    let hour = Calendar.current.component(.hour, from: date)
    return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"
  }

  private func resume(_ account: Account) -> some View {
    let words = app.words.home
    let done = min(account.setup.step, 5)
    return PMAlert(
      tone: .info,
      action: {
        PMButton(
          label: words.resumeAction, appearance: .outlineNeutral, size: .sm,
          onClick: { app.resumeSetup() })
      }
    ) { Text(words.resume(done, 5)) }
  }

  private var empty: some View {
    let words = app.words.home
    // The sample is a button of its own under the empty state, so each button keeps its words.
    return PMCard {
      PMStack(gap: .s4) {
        PMEmptyState(
          title: words.emptyTitle, icon: .document, description: words.emptyBody,
          action: {
            PMButton(
              label: app.words.invoices.new, appearance: .outlineNeutral, icon: .add,
              onClick: { app.newInvoice() })
          })
        PMButton(
          label: words.sample, appearance: .ghostAccent,
          onClick: {
            app.store.loadSamples()
            app.announce(words.loaded, tone: .success)
          })
      }
    }
  }

  private func income(_ account: Account) -> some View {
    let words = app.words.home
    let months = Ledger.income(account.invoices, today: app.store.today, count: 12)
    let anything = months.contains { $0.paid > 0 || $0.waiting > 0 }
    return PMCard(title: words.income, headingLevel: .headingLevel2) {
      if anything {
        PMBarChart(
          data: months.map { month in
            [
              "month": .text(Format.monthShort(month.month)),
              "paid": .number(month.paid),
              "waiting": .number(month.waiting),
            ]
          },
          series: [
            PMChartSeries(key: "paid", label: words.paidSeries),
            PMChartSeries(key: "waiting", label: words.waitingSeries),
          ],
          x: PMChartXAxis(key: "month"),
          label: words.incomeLabel,
          y: PMChartYAxis(
            format: PMValueFormat(
              style: .currency, currency: account.business.currency.rawValue,
              maximumFractionDigits: 0)),
          mode: .stacked, locale: "en-GB")
      } else {
        PMEmptyState(
          title: words.incomeNone, icon: .table, description: words.incomeNoneBody)
      }
    }
  }

  private func waiting(_ account: Account) -> some View {
    let words = app.words.home
    let today = app.store.today
    let unpaid = Ledger.waiting(account.invoices)
    return PMCard(
      title: words.waiting, headingLevel: .headingLevel2,
      trailing: {
        PMButton(
          label: words.allInvoices, appearance: .ghostAccent, size: .sm,
          onClick: { app.router.show(.invoices) })
      }
    ) {
      if unpaid.isEmpty {
        PMEmptyState(
          title: words.waitingNone, icon: .success, description: words.waitingNoneBody)
      } else {
        PMList(label: words.waiting) {
          ForEach(unpaid.prefix(5)) { invoice in
            let days = Day.between(today, invoice.due)
            let late = days < 0
            PMList.Item(
              title: account.client(invoice.clientId)?.name ?? invoice.number,
              description: late ? words.late(-days) : words.dueIn(days),
              meta: Format.money(Ledger.total(invoice), account.business.currency),
              onSelect: { app.openInvoice(invoice.id) },
              trailing: {
                if late {
                  PMBadge(app.words.status(.overdue), tone: .danger)
                }
              })
          }
        }
      }
    }
  }

  private func tasks(_ account: Account) -> some View {
    let words = app.words.home
    let tasks = Tasks.of(account)
    let done = tasks.filter(\.done).count
    return PMCard(title: words.tasks, headingLevel: .headingLevel2) {
      PMStack(gap: .s3) {
        PMProgress(
          value: Double(done) / Double(tasks.count) * 100, label: words.progress(done, tasks.count))
        PMList(label: words.tasks) {
          ForEach(tasks, id: \.id) { task in
            PMList.Item(
              title: words.taskLabels[task.id] ?? "",
              description: task.done ? words.done : words.toDo,
              leading: { PMIcon(name: task.done ? .success : .indeterminate) },
              trailing: {
                if !task.done {
                  PMButton(
                    label: words.taskActions[task.id] ?? "", appearance: .outlineNeutral,
                    size: .sm, onClick: { act(task.id) })
                }
              })
          }
        }
        if done == tasks.count {
          PMText(size: .sm, tone: .secondary) { Text(words.allDone) }
          PMButton(
            label: words.hide, appearance: .ghostNeutral, size: .sm,
            onClick: { app.tasksHidden = true })
        }
      }
    }
  }

  private func act(_ task: TaskId) {
    switch task {
    case .setup: app.resumeSetup()
    case .send, .paid: app.router.show(.invoices)
    case .invite: app.router.show(.account)
    case .tour: app.startTour()
    }
  }

  private func allowance(_ account: Account) -> some View {
    let words = app.words.home
    let plan = app.store.plan(of: account)
    return PMCard(title: words.month, headingLevel: .headingLevel2) {
      PMStack(gap: .s3) {
        if let allowance = Billing.allowance(account, plan, today: app.store.today) {
          PMMeter(
            label: words.allowanceLabel, value: Double(allowance.used), min: 0,
            max: Double(allowance.limit), warning: Double(allowance.limit - 1),
            danger: Double(allowance.limit),
            valueText: words.allowance(allowance.used, allowance.limit),
            messages: PMMeterMessages(warning: words.nearlyUsed, danger: words.allUsed))
          PMText(size: .sm, tone: .secondary) { Text(words.allowanceNote) }
          PMButton(
            label: words.seePlans, appearance: .outlineNeutral, size: .sm,
            onClick: { app.router.show(.account, [.plan]) })
        } else {
          PMText { Text(words.unlimited(plan.name)) }
          if let renews = Billing.renewsOn(account) {
            PMText(size: .sm, tone: .secondary) { Text(words.renews(Format.longDay(renews))) }
          }
          PMButton(
            label: words.managePlan, appearance: .outlineNeutral, size: .sm,
            onClick: { app.router.show(.account, [.plan]) })
        }
      }
    }
  }
}
