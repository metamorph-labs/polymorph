// One account (`apps/analytics/src/screens/AccountsPage.tsx`, `AccountDetail`): who it is, how much
// it uses Ferrule and what it has done, pushed from a list, a drill or Search. Written by hand,
// because its body is a DescriptionList whose details are members, a Card with a Sparkline and a
// Timeline that opens its older events, which a screen spec's archetype props do not compose. The
// route holds the state and the view draws it. An id no account has draws the missing record.

import PolymorphUI
import SwiftUI

/// What the account page shows.
struct AccountScreenModel {
  var loadStatus: PMLoadStatus
  var name: String
  var plan: String
  var standing: AccountStanding
  /// The facts, each a term and its words, in the web's order; the features used follow them.
  var facts: [(term: String, detail: String)]
  /// The features it has used, in the order it first used them.
  var features: [String]
  var weekly: [Double]
  var sparkLabel: String
  /// The line under the Sparkline: what it draws and the uses in all.
  var usesNote: String
  var timelineLabel: String
  var events: [PMTimelineEvent]
  /// The events the Timeline does not show yet.
  var older: Int
}

/// Where an account stands, the Badge beside its plan.
enum AccountStanding: Sendable {
  case active, cancelled, notActivated

  init(_ account: Account) {
    self = account.churned ? .cancelled : account.activatedMinute == nil ? .notActivated : .active
  }
}

struct AccountScreenActions {
  let onRetry: @MainActor () -> Void
  /// Shows every event, oldest included.
  let onShowOlder: @MainActor () -> Void
}

struct AccountRoute: View {
  @Environment(Tidemark.self) private var app
  let accountId: String
  /// Whether the Timeline shows every event.
  @State private var all = false

  private static let key = "account"

  var body: some View {
    if let session = app.session, let account = session.data.account(accountId) {
      AccountScreen(
        model: model(session, account),
        actions: AccountScreenActions(onRetry: { app.retry(Self.key) }, onShowOlder: { all = true })
      )
      .task { await app.load(Self.key) }
    } else {
      AccountMissing(id: accountId, onEveryAccount: { app.router.show(.accounts) })
    }
  }

  private func model(_ session: Session, _ account: Account) -> AccountScreenModel {
    let data = session.data
    let format = session.format
    let offset = session.context.workspace.zoneOffset
    let words = Words.Accounts.Detail.self
    let moments = AccountHistory.momentsOf(data, account, offset)
    let weekly = AccountHistory.weeklyUses(data, account, AccountReading.weeks)
    let uses = AccountHistory.usesOf(data, account)
    let shown = all ? moments : Array(moments.prefix(AccountReading.firstMoments))
    let money = { (cents: Int) in format.value(Double(cents) / 100 * format.rate, .money) }
    let day = { (minute: Int) in format.day(Time.dayOfMinute(minute, offset)) }
    return AccountScreenModel(
      loadStatus: app.status(Self.key),
      name: account.name,
      plan: AccountReading.plan(account.plan),
      standing: AccountStanding(account),
      facts: [
        (words.id, account.id),
        (words.mrr, money(account.mrr)),
        (words.seats, format.value(Double(account.seats), .count)),
        (words.country, AccountReading.label(Catalog.countries, account.country)),
        (words.channel, AccountReading.label(Catalog.channels, account.channel)),
        (words.device, AccountReading.label(Catalog.devices, account.device)),
        (words.signedUp, day(account.signupMinute)),
        (words.activated, account.activatedMinute.map(day) ?? words.never),
      ],
      features: AccountReading.featuresUsed(moments),
      weekly: weekly.map(Double.init),
      sparkLabel: AppWords.usesTrend(AccountReading.trend(weekly)),
      usesNote: "\(words.usesSpark). \(words.usesTotal(uses)).",
      timelineLabel: words.timelineLabel(account.name),
      events: shown.map { event($0, format: format, money: money) },
      older: moments.count - shown.count)
  }

  /// A moment as the Timeline draws it: what happened, when, and the revenue after a move.
  private func event(_ moment: Moment, format: Format, money: (Int) -> String) -> PMTimelineEvent {
    let said = Words.Accounts.Events.self
    let time = format.day(moment.day)
    let plan = AccountReading.plan
    switch moment.kind {
    case .signup:
      return PMTimelineEvent(title: said.signup(plan(moment.plan)), time: time, icon: .user)
    case .activate:
      return PMTimelineEvent(title: said.activate, time: time, icon: .confirm, tone: .success)
    case .firstUse:
      return PMTimelineEvent(
        title: said.firstUse(AccountReading.label(Catalog.features, moment.feature)), time: time, icon: .tool)
    case .upgrade:
      return PMTimelineEvent(
        title: said.upgrade(plan(moment.fromPlan), plan(moment.plan)),
        time: time, detail: said.revenue(money(moment.mrr)), icon: .up, tone: .success)
    case .downgrade:
      return PMTimelineEvent(
        title: said.downgrade(plan(moment.fromPlan), plan(moment.plan)),
        time: time, detail: said.revenue(money(moment.mrr)), icon: .down, tone: .warning)
    case .churn:
      return PMTimelineEvent(title: said.churn(plan(moment.fromPlan)), time: time, icon: .close, tone: .danger)
    }
  }
}

/// The account's page: its plan and standing, its facts, its use by week and what it has done.
struct AccountScreen: View {
  let model: AccountScreenModel
  let actions: AccountScreenActions

  var body: some View {
    let words = Words.Accounts.Detail.self
    PMDetailPage(
      loadStatus: model.loadStatus, onRetry: actions.onRetry, title: model.name,
      meta: {
        PMBadge(model.plan)
        switch model.standing {
        case .cancelled: PMBadge(words.cancelled, tone: .danger)
        case .notActivated: PMBadge(words.notActivated, tone: .warning)
        case .active: PMBadge(words.active, tone: .success)
        }
      }
    ) {
      PMStack(gap: .s6) {
        PMDescriptionList(
          items: model.facts.map { PMDescriptionListItem(term: $0.term, detail: AnyView(PMText($0.detail))) }
            + [PMDescriptionListItem(term: words.features, detail: AnyView(features))],
          orientation: .horizontal)
        PMCard(title: words.uses, headingLevel: .headingLevel2) {
          PMStack(gap: .s3) {
            PMSparkline(data: model.weekly, label: model.sparkLabel, size: .md)
            PMText(model.usesNote, size: .sm, tone: .secondary)
          }
        }
        PMStack(gap: .s3) {
          PMHeading(words.timeline, level: .level2)
          PMTimeline(events: model.events, label: model.timelineLabel)
          if model.older > 0 {
            PMInline {
              PMButton(
                label: words.older(model.older), appearance: .ghostNeutral, size: .sm, icon: .down,
                onClick: actions.onShowOlder)
            }
          }
        }
      }
    }
  }

  /// The features used, each an outline Badge, or the words for none.
  @ViewBuilder
  private var features: some View {
    if model.features.isEmpty {
      PMText(Words.Accounts.Detail.noFeatures)
    } else {
      PMInline(gap: .s1, wrap: true) {
        ForEach(model.features, id: \.self) { PMBadge($0, variant: .outline) }
      }
    }
  }
}

/// An id no account has: the reason, and the way to every account.
private struct AccountMissing: View {
  let id: String
  let onEveryAccount: @MainActor () -> Void

  var body: some View {
    let words = Words.Accounts.Missing.self
    PMDetailPage(loadStatus: .ready, title: Words.Report.account) {
      PMEmptyState(
        title: words.title, icon: .search, description: words.body(id),
        action: {
          PMButton(label: words.action, appearance: .softAccent, onClick: onEveryAccount)
        })
    }
  }
}
