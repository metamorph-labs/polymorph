// Everything the person changes: the mailbox, the drafts, the contacts, the
// labels, the filters and the preferences, with the pairing and the mode. It
// starts from the seed of the stand-in account the person signs in as, lives
// in a JSON file in Application Support, and survives a relaunch. What belongs
// to one sitting (the act that can be undone, the messages inside their undo
// window) is not stored.
//
// The store is the mail server too: a sent message waits out its undo window
// and then leaves, a contact answers a few seconds later, and a queue of
// seeded messages arrives, one a while after signing in and one on each
// refresh. Each of those is told to the app through `onHappening`.

import Foundation
import Observation
import PolymorphUI

/// The mode the person chose in Settings.
public enum Mode: String, Codable, CaseIterable, Hashable, Sendable {
  case system, light, dark
}

/// What the store tells the app has happened by itself, so the app can say so.
public enum Happening: Hashable, Sendable {
  case sent(conversationId: String)
  case arrived(conversationId: String, from: String)
}

/// How long the store's own waits last. A test passes short ones.
public struct Pace: Sendable {
  /// The mailbox's first load in a sitting.
  public var loadSeconds: Double
  /// How long a correspondent takes to answer.
  public var replySeconds: Double
  /// How long after the mailbox loads the first message arrives. Zero: none arrives by itself.
  public var arrivalSeconds: Double
  /// How often the clock is read.
  public var tickSeconds: Double
  /// The undo window of a send. `nil`: the person's preference.
  public var undoSeconds: Double?

  public static let real = Pace(
    loadSeconds: 0.7, replySeconds: 7, arrivalSeconds: 25, tickSeconds: 15, undoSeconds: nil)
  public static let none = Pace(
    loadSeconds: 0, replySeconds: 0, arrivalSeconds: 0, tickSeconds: 0, undoSeconds: 0)
}

/// The stored mailbox.
struct Stored: Codable {
  var personaId: String
  var signedIn: Bool
  var labels: [MailLabel]
  var contacts: [Contact]
  var conversations: [Conversation]
  var drafts: [Draft]
  var filters: [MailFilter]
  var preferences: Preferences
  var arrivals: [Arrival]
  var replies: [String]
  var account: AccountFilter
  var recentSearches: [String]
  var pairing: String
  var mode: Mode
}

@MainActor @Observable
public final class MailStore {
  public let file: SeedFile
  public private(set) var clock: MailClock
  private let storage: URL?
  public let pace: Pace

  public private(set) var signedIn = false
  public private(set) var personaId = "maya"
  public private(set) var labels: [MailLabel] = []
  public private(set) var contacts: [Contact] = []
  public private(set) var conversations: [Conversation] = []
  public private(set) var drafts: [Draft] = []
  public private(set) var filters: [MailFilter] = []
  public private(set) var preferences: Preferences
  public private(set) var arrivals: [Arrival] = []
  public private(set) var replies: [String] = []
  public var account: AccountFilter = .all { didSet { changed() } }
  public private(set) var recentSearches: [String] = []
  public var pairing: String { didSet { changed() } }
  public var mode: Mode = .system { didSet { changed() } }

  /// Whether the mailbox has loaded once in this sitting.
  public private(set) var loaded = false
  /// Whether a refresh is checking for mail.
  public private(set) var refreshing = false

  /// What an undo puts back: the conversations as they were, or a deleted contact.
  private var undoConversations: [Conversation] = []
  private var undoContact: Contact?
  public var canUndo: Bool { !undoConversations.isEmpty || undoContact != nil }

  /// The drafts of messages inside their undo window, by message.
  private var outbox: [String: Draft] = [:]
  private var waits: [String: Task<Void, Never>] = [:]
  private var background: [Task<Void, Never>] = []
  private var saving: Task<Void, Never>?
  private var serial = 0

  public var onHappening: (@MainActor (Happening) -> Void)?

  public init(file: SeedFile, clock: MailClock, storage: URL?, pace: Pace = .real) {
    self.file = file
    self.clock = clock
    self.storage = storage
    self.pace = pace
    let seed = file.seed(for: "maya") ?? file.seeds.values.first
    preferences = seed?.preferences ?? Self.blankPreferences(clock)
    pairing = Self.firstPairing
    if let stored = Self.read(storage) { revive(stored) }
  }

  // MARK: - The person

  public var persona: Persona? { file.persona(personaId) }

  /// The person as the sender of mail from one of their addresses.
  public func me(_ account: AccountId) -> Party {
    Party(name: preferences.name, email: persona?.account(account).email ?? "")
  }

  /// Every address that is the person's.
  public var myAddresses: [String] {
    AccountId.allCases.compactMap { persona?.account($0).email }
  }

  public func label(_ id: String) -> MailLabel? { labels.first { $0.id == id } }
  public func conversation(_ id: String) -> Conversation? { conversations.first { $0.id == id } }
  public func draft(_ id: String) -> Draft? { drafts.first { $0.id == id } }
  public func contact(_ id: String) -> Contact? { contacts.first { $0.id == id } }
  public func contact(email: String) -> Contact? {
    contacts.first { $0.email.lowercased() == email.lowercased() }
  }

  /// The drafts that hold something: a new message nobody has written in is not listed.
  public var writtenDrafts: [Draft] {
    drafts.filter {
      $0.mode != .new || !Compose.isUntouched($0, signature: preferences.signature($0.account))
    }
    .sorted { $0.savedAt > $1.savedAt }
  }

  /// Whether today falls in the out-of-office reply's days.
  public var isAway: Bool {
    let away = preferences.outOfOffice
    let today = clock.today
    return away.on && away.start <= today && today <= away.end
  }

  // MARK: - Signing in and out

  /// Signs in as a stand-in account. The mailbox of the account last signed in is kept as it
  /// was left; another account starts from its seed.
  public func signIn(_ persona: String) {
    if persona != personaId || conversations.isEmpty { start(persona) }
    signedIn = true
    loaded = false
    changed()
    load()
  }

  public func signOut() {
    cancelWaits()
    signedIn = false
    undoConversations = []
    undoContact = nil
    changed()
  }

  /// Puts the account's mailbox back as seeded.
  public func reset() {
    cancelWaits()
    let pairing = pairing
    let mode = mode
    start(personaId)
    self.pairing = pairing
    self.mode = mode
    loaded = true
    changed()
  }

  private func start(_ persona: String) {
    guard let seed = file.seed(for: persona) else { return }
    personaId = persona
    labels = seed.labels
    contacts = seed.contacts
    conversations = seed.conversations
    drafts = seed.drafts
    filters = seed.filters
    preferences = seed.preferences
    arrivals = seed.arrivals
    replies = seed.replies
    account = .all
    recentSearches = []
    outbox = [:]
    undoConversations = []
    undoContact = nil
  }

  /// The first load of a sitting, which the lists show as skeleton rows; then the clock starts
  /// and the first message of the queue arrives a while later.
  public func load() {
    guard signedIn, !loaded else { return }
    let wait = pace.loadSeconds
    background.append(
      Task { [weak self] in
        if wait > 0 { try? await Task.sleep(for: .seconds(wait)) }
        guard let self, !Task.isCancelled else { return }
        self.loaded = true
        self.startClock()
      })
  }

  private func startClock() {
    if pace.tickSeconds > 0 {
      let every = pace.tickSeconds
      background.append(
        Task { [weak self] in
          while !Task.isCancelled {
            try? await Task.sleep(for: .seconds(every))
            self?.tick()
          }
        })
    }
    if pace.arrivalSeconds > 0 {
      let wait = pace.arrivalSeconds
      background.append(
        Task { [weak self] in
          try? await Task.sleep(for: .seconds(wait))
          guard let self, !Task.isCancelled else { return }
          _ = self.fetchNext()
        })
    }
  }

  private func cancelWaits() {
    background.forEach { $0.cancel() }
    background = []
    waits.values.forEach { $0.cancel() }
    waits = [:]
  }

  /// The clock read again: a snooze that has ended returns, and a scheduled message leaves.
  public func tick(_ now: Date = Date()) {
    clock = clock.later(now)
    let due = conversations.contains { conversation in
      (conversation.snoozedUntil.map { $0 <= now } ?? false)
        || conversation.messages.contains { $0.state == .scheduled && ($0.sendAt.map { $0 <= now } ?? false) }
    }
    guard due else { return }
    conversations = Mailbox.settle(conversations, now: clock.now)
    changed()
  }

  // MARK: - Triage

  /// Applies one change to some conversations. The act before it can no longer be undone.
  public func triage(_ ids: [String], _ change: Change) {
    let before = conversations.filter { ids.contains($0.id) }
    guard !before.isEmpty else { return }
    conversations = conversations.map { ids.contains($0.id) ? Mailbox.change($0, change) : $0 }
    undoConversations = before
    undoContact = nil
    changed()
  }

  /// Marks a conversation read as it opens, when the person wants that. It is not an act to undo.
  public func opened(_ id: String) {
    guard preferences.markReadOnOpen,
      let index = conversations.firstIndex(where: { $0.id == id }),
      Mailbox.isUnread(conversations[index]) || conversations[index].returned == true
    else { return }
    conversations[index] = Mailbox.change(conversations[index], .read(true))
    changed()
  }

  /// Puts back what the last act changed.
  public func undo() {
    for was in undoConversations {
      if let index = conversations.firstIndex(where: { $0.id == was.id }) {
        conversations[index] = was
      } else {
        conversations.insert(was, at: 0)
      }
    }
    if let contact = undoContact { contacts.append(contact) }
    undoConversations = []
    undoContact = nil
    changed()
  }

  /// Deletes conversations for good.
  public func purge(_ ids: [String]) {
    conversations.removeAll { ids.contains($0.id) }
    undoConversations = []
    undoContact = nil
    changed()
  }

  /// The seeded conversation that failed to load, tried again.
  public func retry(_ id: String) {
    guard let index = conversations.firstIndex(where: { $0.id == id }) else { return }
    conversations[index].fails = nil
    changed()
  }

  // MARK: - Drafts and sending

  public func newId(_ prefix: String) -> String {
    serial += 1
    let stamp = String(Int(Date().timeIntervalSince1970 * 1000), radix: 36)
    return "\(prefix)-\(stamp)\(String(serial, radix: 36))"
  }

  public func save(_ draft: Draft) {
    var draft = draft
    draft.savedAt = clock.later().now
    if let index = drafts.firstIndex(where: { $0.id == draft.id }) {
      drafts[index] = draft
    } else {
      drafts.append(draft)
    }
    changed()
  }

  public func discard(_ id: String) {
    drafts.removeAll { $0.id == id }
    changed()
  }

  /// Starts a reply or a forward in a conversation, or returns the draft it already has.
  public func answer(_ conversation: Conversation, mode: DraftMode, messageId: String? = nil)
    -> Draft
  {
    if let held = drafts.first(where: { $0.conversationId == conversation.id }) {
      guard held.mode != mode else { return held }
      // The same conversation answered another way: the draft keeps the words written.
      var next = Compose.draft(
        answering: conversation, mode: mode, id: held.id, at: clock.now, mine: myAddresses,
        messageId: messageId)
      next.body = held.body
      save(next)
      return next
    }
    let draft = Compose.draft(
      answering: conversation, mode: mode, id: newId("d"), at: clock.now, mine: myAddresses,
      messageId: messageId)
    save(draft)
    return draft
  }

  /// A new message. A blank one nobody has written in is used again, so Drafts does not fill.
  public func compose(to: [Party] = []) -> Draft {
    let account: AccountId = account == .personal ? .personal : .work
    if to.isEmpty,
      let blank = drafts.first(where: {
        $0.mode == .new && Compose.isUntouched($0, signature: preferences.signature($0.account))
      })
    {
      return blank
    }
    let draft = Compose.blank(
      id: newId("d"), at: clock.now, account: account,
      signature: preferences.signature(account), to: to)
    save(draft)
    return draft
  }

  /// Sends a draft, at once or at `sendAt`. Returns what stops it, or nil when it went.
  @discardableResult
  public func send(_ draft: Draft, at sendAt: Date? = nil) -> Compose.Problem? {
    if let problem = Compose.problem(draft) { return problem }
    save(draft)
    let now = clock.later().now
    let target = conversations.firstIndex { $0.id == draft.conversationId }
    let answered = target.flatMap { index in
      conversations[index].messages.first { $0.id == draft.messageId }
    }
    let message = Compose.message(
      from: draft, sender: me(draft.account), at: now, answering: answered, sendAt: sendAt)
    if let target, draft.mode != .forward {
      conversations[target].messages.append(message)
    } else {
      let made = Conversation(
        id: "c-\(draft.id)", account: draft.account, subject: draft.subject, messages: [message],
        labels: draft.mode == .forward ? (target.map { conversations[$0].labels } ?? []) : [],
        starred: false,
        // A conversation only the person has written in is not in the inbox.
        place: .archive, snoozedUntil: nil, returned: nil, fails: nil)
      conversations.insert(made, at: 0)
    }
    drafts.removeAll { $0.id == draft.id }
    outbox[message.id] = draft
    changed()
    if sendAt == nil { wait(message.id) }
    return nil
  }

  /// The undo window of a message: when it ends the message leaves, and a correspondent who is a
  /// contact answers a little later.
  private func wait(_ messageId: String) {
    let seconds = pace.undoSeconds ?? Double(preferences.undoSeconds)
    waits[messageId] = Task { [weak self] in
      if seconds > 0 { try? await Task.sleep(for: .seconds(seconds)) }
      guard let self, !Task.isCancelled else { return }
      self.waits[messageId] = nil
      self.deliver(messageId)
    }
  }

  /// A message inside its undo window, or a scheduled one, sent now.
  public func deliver(_ messageId: String) {
    waits[messageId]?.cancel()
    waits[messageId] = nil
    guard let index = conversations.firstIndex(where: { $0.messages.contains { $0.id == messageId } }),
      let at = conversations[index].messages.firstIndex(where: { $0.id == messageId })
    else { return }
    outbox[messageId] = nil
    conversations[index].messages[at].state = .sent
    conversations[index].messages[at].at = clock.later().now
    conversations[index].messages[at].sendAt = nil
    changed()
    let owner = conversations[index]
    let message = owner.messages[at]
    onHappening?(.sent(conversationId: owner.id))
    guard preferences.liveReplies, !replies.isEmpty,
      let answers = message.to.first(where: { party in contact(email: party.email) != nil })
    else { return }
    let line = replies[(owner.messages.count + owner.subject.count) % replies.count]
    let seconds = pace.replySeconds
    background.append(
      Task { [weak self] in
        if seconds > 0 { try? await Task.sleep(for: .seconds(seconds)) }
        guard let self, !Task.isCancelled, self.signedIn else { return }
        let arrival = Arrival(
          conversationId: owner.id, account: owner.account, subject: owner.subject,
          from: answers, body: RichText.document(line), attachments: [], labels: [])
        self.arrive(arrival)
        self.onHappening?(.arrived(conversationId: owner.id, from: answers.name))
      })
  }

  /// Takes back a message that has not left yet. Its draft returns, and is returned.
  @discardableResult
  public func unsend(_ messageId: String) -> Draft? {
    waits[messageId]?.cancel()
    waits[messageId] = nil
    guard let index = conversations.firstIndex(where: { $0.messages.contains { $0.id == messageId } }),
      let message = conversations[index].messages.first(where: { $0.id == messageId }),
      message.state != .sent
    else { return nil }
    let owner = conversations[index]
    let draft =
      outbox.removeValue(forKey: messageId)
      ?? Draft(
        id: String(messageId.dropFirst(2)), mode: owner.messages.count == 1 ? .new : .reply,
        conversationId: owner.messages.count == 1 ? nil : owner.id,
        messageId: nil, account: owner.account, to: message.to, cc: message.cc,
        subject: owner.subject, body: message.body, attachments: message.attachments,
        savedAt: clock.now)
    let rest = owner.messages.filter { $0.id != messageId }
    if rest.isEmpty {
      conversations.remove(at: index)
    } else {
      conversations[index].messages = rest
    }
    save(draft)
    return draft
  }

  // MARK: - Arrivals

  /// Brings the next waiting message in. Returns whether one came.
  @discardableResult
  public func fetchNext() -> Bool {
    guard signedIn, let arrival = arrivals.first else { return false }
    arrivals.removeFirst()
    let id = arrive(arrival)
    onHappening?(.arrived(conversationId: id, from: arrival.from.name))
    return true
  }

  /// A pull to refresh: a moment of checking, then the next message of the queue, if any.
  public func refresh() async -> Bool {
    refreshing = true
    if pace.loadSeconds > 0 { try? await Task.sleep(for: .seconds(pace.loadSeconds)) }
    tick()
    let came = fetchNext()
    refreshing = false
    return came
  }

  /// A message arrives now. Returns the conversation it is in.
  @discardableResult
  private func arrive(_ arrival: Arrival) -> String {
    let now = clock.later().now
    let id = newId("a")
    var next = Mailbox.arrive(
      conversations, arrival, at: now, id: id, me: me(arrival.account), filters: filters)
    let conversationId = arrival.conversationId ?? "c-\(id)"
    if isAway, let index = next.firstIndex(where: { $0.id == conversationId }) {
      next[index] = autoReply(next[index], at: now)
    }
    conversations = next
    changed()
    return conversationId
  }

  /// The out-of-office reply, added once to a conversation that has just received a message.
  private func autoReply(_ conversation: Conversation, at: Date) -> Conversation {
    guard let received = conversation.messages.last,
      !conversation.messages.contains(where: { $0.id.hasSuffix("-away") })
    else { return conversation }
    var conversation = conversation
    conversation.messages.append(
      Message(
        id: "\(received.id)-away", from: me(conversation.account), to: [received.from], cc: [],
        at: at, body: RichText.document(preferences.outOfOffice.message), quoted: nil,
        attachments: [], read: true, state: .sent, sendAt: nil))
    return conversation
  }

  // MARK: - Contacts

  public func save(_ contact: Contact) {
    if let index = contacts.firstIndex(where: { $0.id == contact.id }) {
      contacts[index] = contact
    } else {
      contacts.append(contact)
    }
    changed()
  }

  public func deleteContact(_ id: String) {
    guard let contact = contact(id) else { return }
    contacts.removeAll { $0.id == id }
    undoConversations = []
    undoContact = contact
    changed()
  }

  // MARK: - Labels and filters

  public func save(_ label: MailLabel) {
    if let index = labels.firstIndex(where: { $0.id == label.id }) {
      labels[index] = label
    } else {
      labels.append(label)
    }
    changed()
  }

  public func deleteLabel(_ id: String) {
    labels.removeAll { $0.id == id }
    conversations = conversations.map { conversation in
      var conversation = conversation
      conversation.labels.removeAll { $0 == id }
      return conversation
    }
    filters.removeAll { $0.labelId == id }
    changed()
  }

  public func save(_ filter: MailFilter) {
    if let index = filters.firstIndex(where: { $0.id == filter.id }) {
      filters[index] = filter
    } else {
      filters.append(filter)
    }
    changed()
  }

  public func deleteFilter(_ id: String) {
    filters.removeAll { $0.id == id }
    changed()
  }

  /// Every filter that is on, run over the inbox. Returns how many conversations it changed.
  @discardableResult
  public func runFilters() -> Int {
    var before: [Conversation] = []
    conversations = conversations.map { held in
      guard held.place == .inbox else { return held }
      let next = Mailbox.applyFilters(held, filters)
      if next != held { before.append(held) }
      return next
    }
    undoConversations = before
    undoContact = nil
    changed()
    return before.count
  }

  // MARK: - Preferences and searches

  public func update(_ change: (inout Preferences) -> Void) {
    change(&preferences)
    changed()
  }

  public func searched(_ query: String) {
    let query = query.trimmingCharacters(in: .whitespaces)
    guard !query.isEmpty else { return }
    recentSearches = Array(
      ([query] + recentSearches.filter { $0.lowercased() != query.lowercased() }).prefix(6))
    changed()
  }

  public func clearSearches() {
    recentSearches = []
    changed()
  }

  // MARK: - Storage

  private var snapshot: Stored {
    Stored(
      personaId: personaId, signedIn: signedIn, labels: labels, contacts: contacts,
      conversations: conversations, drafts: drafts, filters: filters, preferences: preferences,
      arrivals: arrivals, replies: replies, account: account, recentSearches: recentSearches,
      pairing: pairing, mode: mode)
  }

  /// Stores the mailbox a moment after the last change.
  private func changed() {
    guard let storage else { return }
    saving?.cancel()
    saving = Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(400))
      guard let self, !Task.isCancelled else { return }
      Self.write(self.snapshot, to: storage)
    }
  }

  /// Stores the mailbox now, as the app leaves the screen.
  public func flush() {
    saving?.cancel()
    if let storage { Self.write(snapshot, to: storage) }
  }

  private static func write(_ stored: Stored, to url: URL) {
    guard let data = try? JSONEncoder().encode(stored) else { return }
    try? FileManager.default.createDirectory(
      at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    try? data.write(to: url, options: .atomic)
  }

  private static func read(_ url: URL?) -> Stored? {
    guard let url, let data = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(Stored.self, from: data)
  }

  /// A stored mailbox as a sitting starts with it. A message that was inside its undo window
  /// when the app closed has left, because its Undo left with the app.
  private func revive(_ stored: Stored) {
    personaId = stored.personaId
    signedIn = stored.signedIn
    labels = stored.labels
    contacts = stored.contacts
    drafts = stored.drafts
    filters = stored.filters
    preferences = stored.preferences
    arrivals = stored.arrivals
    replies = stored.replies
    account = stored.account
    recentSearches = stored.recentSearches
    pairing = stored.pairing
    mode = stored.mode
    let sent = stored.conversations.map { conversation in
      var conversation = conversation
      for index in conversation.messages.indices where conversation.messages[index].state == .sending {
        conversation.messages[index].state = .sent
      }
      return conversation
    }
    conversations = Mailbox.settle(sent, now: clock.now)
  }

  /// Forgets the stored mailbox, the pairing and the mode, and starts signed out.
  public func forget() {
    cancelWaits()
    if let storage { try? FileManager.default.removeItem(at: storage) }
    signedIn = false
    conversations = []
    pairing = Self.firstPairing
    mode = .system
  }

  /// The pairing of a first launch, the web app's default.
  public static let firstPairing = "desktop_azure"

  private static func blankPreferences(_ clock: MailClock) -> Preferences {
    Preferences(
      name: "", undoSeconds: 10, markReadOnOpen: true, afterArchive: .next, liveReplies: true,
      density: .system, signatures: [:],
      outOfOffice: OutOfOffice(on: false, start: clock.today, end: clock.today, subject: "", message: ""))
  }
}
