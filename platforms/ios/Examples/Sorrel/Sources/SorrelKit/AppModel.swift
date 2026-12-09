// The app around the store: where the person is (the tab, the screens pushed
// on each tab, the sheet up), the pairing and mode they wear, and the one
// Toast the app shows, which carries an Undo or an Open.

import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The four tabs of the bar.
public enum Tab: Int, CaseIterable, Hashable, Sendable {
  case mail, search, contacts, settings

  var icon: PMIconRole {
    switch self {
    case .mail: .mail
    case .search: .search
    case .contacts: .team
    case .settings: .settings
    }
  }
}

/// A screen pushed over a tab's first one.
public enum Destination: Hashable, Sendable {
  case view(MailView)
  case thread(String)
  case contact(String)
  case labels
  case replies
  case filters
}

/// A sheet over the tabs.
public enum Sheet: Hashable, Identifiable, Sendable {
  case compose(String)
  case newContact
  case editContact(String)

  public var id: String {
    switch self {
    case .compose(let id): "compose-\(id)"
    case .newContact: "new-contact"
    case .editContact(let id): "contact-\(id)"
    }
  }
}

/// Where the app is: the tab shown, the screens pushed on each tab's stack, and the sheet.
@MainActor @Observable
public final class Router {
  public var tab: Tab = .mail
  public var stacks: [Tab: [Destination]] = [:]
  public var sheet: Sheet?

  /// The screen pushed `depth` screens above `tab`'s first one, as the binding a page's
  /// `navigationDestination(item:)` reads. The system's Back and edge swipe set it to `nil`,
  /// which pops it and every screen above it.
  func pushed(_ depth: Int, on tab: Tab) -> Binding<Destination?> {
    Binding(
      get: { self.stack(tab).indices.contains(depth) ? self.stack(tab)[depth] : nil },
      set: { next in
        var stack = Array(self.stack(tab).prefix(depth))
        if let next { stack.append(next) }
        self.stacks[tab] = stack
      })
  }

  public func stack(_ tab: Tab) -> [Destination] { stacks[tab] ?? [] }
  public func depth(of tab: Tab) -> Int { stack(tab).count }

  /// Pushes a screen on the tab shown.
  public func open(_ destination: Destination) {
    stacks[tab, default: []].append(destination)
  }

  /// The screen on top of the tab shown replaced by another, as moving on after an archive does.
  public func replaceTop(with destination: Destination) {
    var stack = stack(tab)
    if !stack.isEmpty { stack.removeLast() }
    stack.append(destination)
    stacks[tab] = stack
  }

  /// Back to the screen before, on the tab shown.
  public func back() {
    if !stack(tab).isEmpty { stacks[tab]?.removeLast() }
  }

  /// A tab on a stack of screens.
  public func show(_ tab: Tab, _ stack: [Destination] = []) {
    self.tab = tab
    stacks[tab] = stack
  }

  /// The way the app opens on the Mail tab: the Inbox over the Mailboxes.
  public func home() {
    stacks = [.mail: [.view(.folder(.inbox))]]
    tab = .mail
    sheet = nil
  }
}

/// A Toast the app is showing. A new `id` shows the card again.
public struct Notice: Identifiable {
  public var id: Int
  public var title: String
  public var tone: PMToastTone
  public var action: PMToastAction?
  public var seconds: Double
}

@MainActor @Observable
public final class AppModel {
  public let store: MailStore
  public let router = Router()
  public let words = Words.shared

  /// A load state every data screen shows in place of its own, so each archetype's loading,
  /// empty and failed drawing can be seen. A launch sets it; the failed state's retry clears it.
  public var forced: PMLoadStatus?
  public private(set) var notice: Notice?

  /// The conversations a triage dialog is open for: a snooze, labels, a delete for good.
  public var snoozing: [String] = []
  public var labelling: [String] = []
  public var purging: [String] = []

  /// The conversations ticked in a list, and whether the list is choosing them.
  public var selecting = false

  /// What the Search tab is asked.
  var search = SearchAsk()

  /// What the Contacts tab is narrowed by.
  var contactsQuery = ""
  var contactsShow = "all"
  var contactsCompany: String?
  public var selection: [String] = []

  public init(store: MailStore) {
    self.store = store
    store.onHappening = { [weak self] happening in self?.told(happening) }
  }

  // MARK: The theme

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  public var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == store.pairing } ?? .default
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  public var colorScheme: ColorScheme? {
    switch store.mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  /// The state a data screen shows: the forced one while one is set.
  public func shown(_ natural: PMLoadStatus) -> PMLoadStatus { forced ?? natural }

  public func retry() { forced = nil }

  // MARK: The Toast

  public func announce(
    _ title: String, tone: PMToastTone = .neutral, action: PMToastAction? = nil,
    seconds: Double = 4
  ) {
    notice = Notice(
      id: (notice?.id ?? 0) + 1, title: title, tone: tone, action: action, seconds: seconds)
  }

  /// An act's Toast, with the Undo that puts it back.
  public func announceUndoable(_ title: String) {
    announce(
      title, tone: .neutral,
      action: PMToastAction(label: words.mail.undo) { [weak self] in
        guard let self else { return }
        self.store.undo()
        self.announce(self.words.mail.undone, seconds: 2.5)
      }, seconds: 8)
  }

  /// Clears the notice `id`. A Toast calls this after its action runs, when the action may
  /// already have put up the next notice, which stays.
  public func dismissNotice(_ id: Int? = nil) {
    if id == nil || notice?.id == id { notice = nil }
  }

  private func told(_ happening: Happening) {
    switch happening {
    case .sent:
      // The Toast that offered Undo has nothing left to offer.
      if notice?.title == words.compose.sendingTitle { announce(words.shell.sent, tone: .success) }
    case .arrived(let id, let from):
      announce(
        words.shell.arrived(from), tone: .info,
        action: PMToastAction(label: words.shell.open) { [weak self] in
          self?.openThread(id, fromTab: true)
        }, seconds: 6)
    }
  }

  // MARK: Going places

  /// Opens a conversation: a draft opens its sheet, any other pushes the thread.
  public func openThread(_ id: String, fromTab: Bool = false) {
    if fromTab, router.tab != .mail || router.stack(.mail).last == .thread(id) {
      router.show(.mail, [.view(.folder(.inbox)), .thread(id)])
    } else if fromTab {
      router.show(.mail, router.stack(.mail) + [.thread(id)])
    } else {
      router.open(.thread(id))
    }
  }

  public func compose(to: [Party] = []) {
    let draft = store.compose(to: to)
    router.sheet = .compose(draft.id)
  }

  public func openDraft(_ id: String) {
    router.sheet = .compose(id)
  }

  public func signIn(_ persona: String) {
    store.signIn(persona)
    router.home()
  }

  public func signOut() {
    store.signOut()
    router.home()
    notice = nil
  }

  /// Says what a triage act did, with its Undo.
  public func triage(_ ids: [String], _ change: Change) {
    guard !ids.isEmpty else { return }
    store.triage(ids, change)
    announceUndoable(said(change, count: ids.count))
  }

  func said(_ change: Change, count: Int) -> String {
    let words = words.mail
    switch change {
    case .move(let place):
      return place == .archive
        ? words.archived(count) : place == .trash ? words.trashed(count) : words.movedToInbox(count)
    case .read(let read): return read ? words.markedRead(count) : words.markedUnread(count)
    case .star(let on): return on ? words.starred(count) : words.unstarred(count)
    case .snooze(let until):
      return until.map { words.snoozed(count, store.clock.whenText($0)) } ?? words.unsnoozed
    case .label(let id, let on):
      let name = store.label(id)?.name ?? ""
      return on ? words.labelled(count, name) : words.unlabelled(count, name)
    }
  }

  /// Sends a draft and closes its sheet. Returns what stops it, or nil.
  public func send(_ draft: Draft, at sendAt: Date? = nil) -> Compose.Problem? {
    if let problem = store.send(draft, at: sendAt) { return problem }
    router.sheet = nil
    let messageId = "m-\(draft.id)"
    let words = words.compose
    if let sendAt {
      announce(
        words.scheduled(store.clock.whenText(sendAt)), tone: .success,
        action: PMToastAction(label: words.cancelScheduled) { [weak self] in
          self?.takeBack(messageId, saying: words.cancelled)
        }, seconds: 8)
    } else {
      announce(
        words.sendingTitle,
        action: PMToastAction(label: words.undo) { [weak self] in
          self?.takeBack(messageId, saying: words.undone)
        }, seconds: Double(store.preferences.undoSeconds))
    }
    return nil
  }

  /// A message that has not left, back to a draft, which opens again.
  public func takeBack(_ messageId: String, saying: String) {
    guard let draft = store.unsend(messageId) else { return }
    announce(saying, seconds: 4)
    router.sheet = .compose(draft.id)
  }
}
