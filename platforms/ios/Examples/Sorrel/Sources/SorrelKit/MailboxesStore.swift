// The Mail tab's first screen and the sign-in screen: their emitted views'
// models, read from the store, and their actions.

import PolymorphUI
import SwiftUI

/// One row of the Mailboxes screen: a folder or a label.
struct MailboxRow: Hashable {
  /// `folder:<name>` or `label:<id>`.
  var key: String
  var title: String
  /// What waits in it: "3 unread", "2 drafts", or nothing.
  var meta: String?
  var icon: PMIconRole

  /// The list a row's key opens.
  static func view(_ key: String) -> MailView? {
    let parts = key.split(separator: ":", maxSplits: 1).map(String.init)
    guard parts.count == 2 else { return nil }
    if parts[0] == "label" { return .label(parts[1]) }
    return Folder(rawValue: parts[1]).map(MailView.folder)
  }
}

struct MailboxesRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    MailboxesView(model: model, actions: actions)
      .task { app.store.load() }
  }

  private var model: MailboxesModel {
    let store = app.store
    let words = app.words.mail
    let now = store.clock.now
    let all = store.conversations
    let unread = { (view: MailView) in
      Mailbox.unread(all, in: view, now: now, account: store.account)
    }
    let folders = Folder.allCases.map { folder in
      let meta: String? =
        switch folder {
        case .inbox, .starred, .snoozed, .all:
          unread(.folder(folder)) > 0 ? words.unread(unread(.folder(folder))) : nil
        case .drafts:
          store.writtenDrafts.isEmpty ? nil : words.draftsCount(store.writtenDrafts.count)
        case .scheduled:
          Mailbox.conversations(all, in: .folder(.scheduled), now: now, account: store.account)
            .count.nonZero.map(words.waiting)
        case .sent, .archive, .trash: nil
        }
      return MailboxRow(
        key: "folder:\(folder.rawValue)", title: words.folder(folder), meta: meta,
        icon: folder.icon)
    }
    let labels = store.labels.map { label in
      let count = unread(.label(label.id))
      return MailboxRow(
        key: "label:\(label.id)", title: label.name, meta: count > 0 ? words.unread(count) : nil,
        icon: .tag)
    }
    let inbox = Mailbox.conversations(all, in: .folder(.inbox), now: now, account: store.account)
    let empty = words.empty[.all]
    return MailboxesModel(
      loadStatus: app.shown(store.loaded ? .ready : .loading),
      words: words,
      description: words.inboxDescription(
        unread: inbox.filter(Mailbox.isUnread).count, total: inbox.count),
      account: store.account.rawValue,
      accounts: AccountFilter.allCases.map {
        PMSegmentedControlOption(value: $0.rawValue, label: words.accounts[$0] ?? $0.rawValue)
      },
      folders: folders, labels: labels, hasLabels: !labels.isEmpty,
      emptyState: PMEmptyStateProps(
        title: empty?.title ?? "", icon: .mail, description: empty?.description),
      refreshing: store.refreshing)
  }

  private var actions: MailboxesActions {
    MailboxesActions(
      onAccountChange: { app.store.account = AccountFilter(rawValue: $0) ?? .all },
      onOpen: { key in
        if let view = MailboxRow.view(key) { app.router.open(.view(view)) }
      },
      onCompose: { app.compose() },
      onRefresh: { Task { await app.checkMail() } },
      onRetry: { app.retry() })
  }
}

extension Int {
  /// The number, or nil for zero.
  var nonZero: Int? { self == 0 ? nil : self }
}

extension AppModel {
  /// A pull to refresh: the next message of the queue, or a word that nothing came.
  func checkMail() async {
    let came = await store.refresh()
    if !came { announce(words.shell.nothingNew, seconds: 2.5) }
  }
}

struct SignInRoute: View {
  @Environment(AppModel.self) private var app
  @State private var persona = "maya"

  var body: some View {
    let words = app.words.signIn
    let personas = app.store.file.personas
    SignInView(
      model: SignInModel(
        loadStatus: .ready, words: words, product: app.words.product, persona: persona,
        personas: personas.enumerated().map { index, held in
          PMChoiceCardOption(
            value: held.id, label: held.name,
            description: "\(held.account(.work).email). "
              + (index == 0 ? words.full(held.role) : words.empty(held.role)),
            icon: .user)
        }),
      actions: SignInActions(
        onPersonaChange: { persona = $0 },
        onSubmit: { app.signIn(persona) }))
  }
}
