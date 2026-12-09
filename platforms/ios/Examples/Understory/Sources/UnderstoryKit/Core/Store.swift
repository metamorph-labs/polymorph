// Everything a person changes in Understory: the projects, their sources, the
// conversations and the artifacts, what belongs to each account and how the app
// looks. It starts from the seed, is kept in a file and survives a relaunch. The
// store also plays Fern's replies: each is a task that applies a script's events
// in time, waits on an approval, and stops when asked. The web app's are
// `apps/research/src/state/store.tsx` and `apps/research/src/logic/engine/runner.ts`.

import Foundation
import Observation

public enum ModeChoice: String, CaseIterable, Hashable, Sendable {
  case system, light, dark

  /// The mode a stored name gives, in any case, or `system`.
  public static func of(_ value: String?) -> ModeChoice {
    guard let value else { return .system }
    return allCases.first { $0.rawValue.caseInsensitiveCompare(value) == .orderedSame } ?? .system
  }
}

/// How the app looks on this phone, whoever is signed in: the pairing and the mode.
public struct Look: Hashable, Sendable {
  /// The pairing as a theme key, `system_palette`.
  public var pairing: String
  public var mode: ModeChoice

  public init(pairing: String = "desktop_azure", mode: ModeChoice = .system) {
    self.pairing = pairing
    self.mode = mode
  }
}

public struct AppState: Hashable, Sendable {
  /// The person signed in, or nil.
  public var me: String?
  public var people: [Person]
  public var accounts: [Account]
  public var workspace: Workspace
  public var look: Look

  public init(me: String?, people: [Person], accounts: [Account], workspace: Workspace, look: Look)
  {
    self.me = me
    self.people = people
    self.accounts = accounts
    self.workspace = workspace
    self.look = look
  }

  public func person(_ id: String?) -> Person? { people.first { $0.id == id } }

  /// The signed-in account's preferences.
  public var preferences: Preferences {
    accounts.first { $0.personId == me }?.preferences ?? Preferences()
  }
}

/// Where the state is kept between launches.
public protocol Storage {
  func read() -> Data?
  func write(_ data: Data)
}

/// The state in a file, replaced whole on each write so a write cut short leaves the last one.
public struct FileStorage: Storage, Sendable {
  public let url: URL

  public init(url: URL) {
    self.url = url
  }

  public func read() -> Data? { try? Data(contentsOf: url) }

  public func write(_ data: Data) {
    try? FileManager.default.createDirectory(
      at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    try? data.write(to: url, options: .atomic)
  }
}

public enum Seeds {
  /// The seed in a file, its instants resolved against `now`.
  public static func read(from url: URL, now: Date) throws -> Seed {
    try Codec.seed(Data(contentsOf: url), now: now)
  }
}

/// What a prompt carries besides its words.
public struct Prompt: Hashable, Sendable {
  public var projectId: String
  /// The conversation it joins, which the first prompt creates.
  public var conversationId: String
  public var text: String
  public var attachments: [Attachment]
  /// Sources the prompt's files became, added before the reply reads the library.
  public var sources: [Source]
  /// The message it follows, when it is not the end of the branch being read. Nil starts a first branch.
  public var parentId: String?
  public var branch: Bool
  public var about: PromptContext?

  public init(
    projectId: String, conversationId: String, text: String, attachments: [Attachment] = [],
    sources: [Source] = [],
    parentId: String? = nil, branch: Bool = false, about: PromptContext? = nil
  ) {
    self.projectId = projectId
    self.conversationId = conversationId
    self.text = text
    self.attachments = attachments
    self.sources = sources
    self.parentId = parentId
    self.branch = branch
    self.about = about
  }
}

/// A reply being played: its task, and the person's answer to an approval it waits on.
@MainActor
private final class Run {
  let ref: Ref
  var task: Task<Void, Never>?
  private var decision: Decision?
  private var waiter: CheckedContinuation<Decision?, Never>?
  private var abandoned = false
  /// The run waits on the person's answer.
  private(set) var waiting = false

  init(ref: Ref) {
    self.ref = ref
  }

  /// The person's answer once there is one, or nil when the run is stopped first. `began` is
  /// called when the run starts to wait.
  func answer(began: () -> Void) async -> Decision? {
    if let decision { return decision }
    if abandoned { return nil }
    return await withCheckedContinuation { continuation in
      waiter = continuation
      waiting = true
      began()
    }
  }

  func decide(_ decision: Decision) {
    guard self.decision == nil else { return }
    self.decision = decision
    resume(decision)
  }

  /// Ends a wait with no answer, as stopping the reply does.
  func abandon() {
    abandoned = true
    resume(nil)
  }

  private func resume(_ value: Decision?) {
    waiting = false
    waiter?.resume(returning: value)
    waiter = nil
  }
}

@MainActor
@Observable
public final class Store {
  public let seed: Seed
  public private(set) var state: AppState

  private let storage: (any Storage)?
  private let clock: () -> Date
  /// Multiplies every wait of a reply. With 0 a reply plays at once, one event a turn of the main actor.
  private let pace: Double

  /// The replies being written, by conversation.
  @ObservationIgnored private var runs: [String: Run] = [:]
  @ObservationIgnored private var persisting: Task<Void, Never>?
  @ObservationIgnored private var persistSerial = 0
  @ObservationIgnored private var serial = 0
  @ObservationIgnored private var idleWaiters: [CheckedContinuation<Void, Never>] = []

  /// How long the state stays still before it is written, in milliseconds.
  public static let storeMillis = 400

  public init(
    seed: Seed, storage: (any Storage)?, clock: @escaping () -> Date = Date.init, pace: Double = 1.0
  ) {
    self.seed = seed
    self.storage = storage
    self.clock = clock
    self.pace = pace
    state = Store.initial(seed: seed, storage: storage, now: clock())
  }

  private static func initial(seed: Seed, storage: (any Storage)?, now: Date) -> AppState {
    guard let stored = storage?.read().flatMap({ Codec.stored($0, now: now) }) else {
      return AppState(
        me: nil, people: seed.people, accounts: seed.accounts, workspace: seed.workspace,
        look: Look())
    }
    // A reply that was arriving when the app closed cannot go on, because its run is gone.
    var workspace = stored.workspace
    for conversation in workspace.conversations {
      for message in conversation.messages where message.status.running {
        workspace = Events.settle(
          workspace, Ref(conversationId: conversation.id, messageId: message.id), .stopped)
      }
    }
    return AppState(
      me: stored.me, people: seed.people,
      accounts: stored.accounts.isEmpty ? seed.accounts : stored.accounts,
      workspace: workspace, look: stored.look)
  }

  private func update(_ change: (inout AppState) -> Void) {
    var next = state
    change(&next)
    if next == state { return }
    state = next
    persist()
  }

  private func onWorkspace(_ change: (Workspace) -> Workspace) {
    update { $0.workspace = change($0.workspace) }
  }

  /// The state is written once it has been still for a moment, so a streaming reply is written at its end.
  private func persist() {
    guard storage != nil else { return }
    persisting?.cancel()
    persistSerial += 1
    let serial = persistSerial
    persisting = Task { [weak self] in
      do {
        try await Task.sleep(nanoseconds: UInt64(Store.storeMillis) * 1_000_000)
      } catch {
        return
      }
      self?.persisted(serial)
    }
  }

  private func persisted(_ serial: Int) {
    guard serial == persistSerial else { return }
    persisting = nil
    write()
  }

  private func write() {
    storage?.write(
      Codec.write(
        Codec.Stored(
          me: state.me, look: state.look, accounts: state.accounts, workspace: state.workspace)))
  }

  /// Writes a change that is still waiting, as when the app leaves the screen.
  public func flush() {
    guard storage != nil, let pending = persisting else { return }
    pending.cancel()
    persisting = nil
    persistSerial += 1
    write()
  }

  /// Returns once nothing is in motion: every reply has ended or waits on the person's answer,
  /// and no write of the state is pending. A test that builds the store with `pace: 0` awaits it
  /// after a send or an answer, where the reply's events are still to be played.
  public func settled() async {
    while true {
      if !idle {
        await withCheckedContinuation { idleWaiters.append($0) }
        continue
      }
      if let pending = persisting {
        await pending.value
        continue
      }
      return
    }
  }

  private var idle: Bool { runs.values.allSatisfy(\.waiting) }

  private func noteIdle() {
    guard idle, !idleWaiters.isEmpty else { return }
    let waiting = idleWaiters
    idleWaiters = []
    for waiter in waiting { waiter.resume() }
  }

  /// An id nothing else in the launch has.
  public func newId(_ prefix: String) -> String {
    serial += 1
    let millis = Int64((clock().timeIntervalSince1970 * 1000).rounded(.down))
    return "\(prefix)-\(String(millis, radix: 36))\(String(serial, radix: 36))"
  }

  public func playbookOf(_ projectId: String) -> Playbook? {
    seed.playbooks.first { $0.projectId == projectId }
  }

  // MARK: The session and the look

  public func signIn(_ personId: String) {
    update { $0.me = personId }
  }

  public func signOut() {
    stopAll()
    update { $0.me = nil }
  }

  public func setLook(_ change: (inout Look) -> Void) {
    update { change(&$0.look) }
  }

  public func setPreferences(_ change: (inout Preferences) -> Void) {
    update { state in
      guard let me = state.me else { return }
      let held = state.accounts.first { $0.personId == me }
      var preferences = held?.preferences ?? Preferences()
      change(&preferences)
      let next = Account(personId: me, preferences: preferences)
      state.accounts =
        held == nil ? state.accounts + [next] : state.accounts.map { $0.personId == me ? next : $0 }
    }
  }

  /// Puts back the seeded workspace and the seeded preferences. The look stays.
  public func reset() {
    stopAll()
    update {
      $0.workspace = seed.workspace
      $0.accounts = seed.accounts
    }
  }

  /// Puts back what an act removed. Something that is there already is left as it is.
  public func restore(_ removed: Workspace) {
    func merge<T: Identifiable>(_ list: [T], _ back: [T]) -> [T] where T.ID == String {
      list + back.filter { item in !list.contains { $0.id == item.id } }
    }
    onWorkspace { held in
      Workspace(
        projects: merge(held.projects, removed.projects),
        sources: merge(held.sources, removed.sources),
        artifacts: merge(held.artifacts, removed.artifacts),
        conversations: merge(held.conversations, removed.conversations)
      )
    }
  }

  // MARK: Fern

  private func begin(_ ref: Ref) {
    guard let ask = askFor(state, ref) else { return }
    let script = Library.scriptFor(ask)
    let run = Run(ref: ref)
    runs[ref.conversationId] = run
    run.task = Task { [weak self] in
      await self?.play(script, on: run)
      self?.finish(run)
    }
  }

  private func play(_ script: Script, on run: Run) async {
    for timed in script.steps {
      guard await pause(timed.wait) else { return }
      emit(run.ref, timed.event)
    }
    guard let after = script.after, !Task.isCancelled else { return }
    let answer = await run.answer { [weak self] in self?.noteIdle() }
    guard let answer, !Task.isCancelled else { return }
    for timed in after[answer] ?? [] {
      guard await pause(timed.wait) else { return }
      emit(run.ref, timed.event)
    }
  }

  /// Waits a scripted wait at the store's pace. False when the reply was stopped meanwhile.
  private func pause(_ wait: Int) async -> Bool {
    let millis = Int64(Double(wait) * pace)
    if millis > 0 {
      do {
        try await Task.sleep(nanoseconds: UInt64(millis) * 1_000_000)
      } catch {
        return false
      }
    } else {
      await Task.yield()
    }
    return !Task.isCancelled
  }

  private func finish(_ run: Run) {
    if runs[run.ref.conversationId] === run { runs[run.ref.conversationId] = nil }
    noteIdle()
  }

  private func emit(_ ref: Ref, _ event: TurnEvent) {
    let at = clock()
    onWorkspace { Events.apply($0, ref, event, at: at) }
  }

  /// What the library needs to answer a reply's prompt, or nil when the reply or its prompt is gone.
  public func askFor(_ state: AppState, _ ref: Ref) -> Ask? {
    let workspace = state.workspace
    guard let conversation = workspace.conversation(ref.conversationId),
      let reply = conversation.messages.first(where: { $0.id == ref.messageId }),
      let prompt = conversation.messages.first(where: { $0.id == reply.parentId }),
      let project = workspace.project(conversation.projectId)
    else { return nil }
    let about = prompt.about
    return Ask(
      prompt: prompt.text,
      project: project,
      sources: workspace.sourcesOf(project.id),
      playbook: playbookOf(project.id),
      preferences: state.preferences,
      attachments: prompt.attachments,
      open: about?.artifactId.flatMap { workspace.artifact($0) },
      change: about?.change == true,
      mentioned: about?.mentioned ?? [],
      attempt: Tree.siblings(conversation, reply).firstIndex { $0.id == reply.id } ?? -1
    )
  }

  private func emptyReply(_ id: String, _ parentId: String, _ at: Date) -> Message {
    Message(id: id, parentId: parentId, role: "assistant", at: at, text: "", status: .streaming)
  }

  /// Sends a prompt and starts its reply. A conversation writes one reply at a time, so a new prompt ends the one before.
  public func send(_ prompt: Prompt) {
    stop(prompt.conversationId)
    let at = clock()
    let userId = newId("u")
    let replyId = newId("r")
    onWorkspace { held in
      var workspace = held
      if workspace.conversation(prompt.conversationId) == nil {
        workspace.conversations.append(
          Conversation(
            id: prompt.conversationId, projectId: prompt.projectId, title: "", createdAt: at,
            updatedAt: at,
            pinned: false, archivedAt: nil, messages: [], leafId: nil))
      }
      if !prompt.sources.isEmpty { workspace.sources += prompt.sources }
      workspace.conversations = workspace.conversations.map { conversation in
        guard conversation.id == prompt.conversationId else { return conversation }
        let parentId = prompt.branch ? prompt.parentId : conversation.leafId
        let message = Message(
          id: userId, parentId: parentId, role: "user", at: at, text: prompt.text,
          attachments: prompt.attachments,
          about: prompt.about)
        var next = Tree.append(Tree.append(conversation, message), emptyReply(replyId, userId, at))
        if conversation.messages.isEmpty && conversation.title.isEmpty {
          let words = prompt.text.trimmed
          next.title = Tree.titleFrom(
            words.isEmpty ? (prompt.attachments.first?.name ?? "") : words)
        }
        return next
      }
      return workspace
    }
    begin(Ref(conversationId: prompt.conversationId, messageId: replyId))
  }

  /// Starts another reply to a prompt, beside the ones it has.
  public func regenerate(conversationId: String, promptId: String) {
    stop(conversationId)
    let replyId = newId("r")
    let at = clock()
    onWorkspace { workspace in
      var next = workspace
      next.conversations = workspace.conversations.map {
        $0.id == conversationId ? Tree.append($0, emptyReply(replyId, promptId, at)) : $0
      }
      return next
    }
    begin(Ref(conversationId: conversationId, messageId: replyId))
  }

  /// Sends an earlier message again with new words, as a branch beside it.
  public func edit(conversationId: String, messageId: String, text: String) {
    guard let conversation = state.workspace.conversation(conversationId),
      let original = conversation.messages.first(where: { $0.id == messageId })
    else { return }
    send(
      Prompt(
        projectId: conversation.projectId,
        conversationId: conversationId,
        text: text,
        attachments: original.attachments,
        parentId: original.parentId,
        branch: true,
        about: original.about
      ))
  }

  /// Stops the reply a conversation is writing or waiting on.
  public func stop(_ conversationId: String) {
    if let held = runs.removeValue(forKey: conversationId) {
      held.task?.cancel()
      held.abandon()
    }
    noteIdle()
    guard let conversation = state.workspace.conversation(conversationId) else { return }
    for message in conversation.messages where message.status.running {
      onWorkspace {
        Events.settle($0, Ref(conversationId: conversationId, messageId: message.id), .stopped)
      }
    }
  }

  private func stopAll() {
    for run in runs.values {
      run.task?.cancel()
      run.abandon()
    }
    runs.removeAll()
    noteIdle()
  }

  /// Answers the approval a reply waits on. A reply with no run, as after a relaunch, ends there.
  public func answer(_ ref: Ref, _ decision: Decision) {
    onWorkspace { Events.decide($0, ref, decision) }
    if let held = runs[ref.conversationId], held.ref == ref {
      held.decide(decision)
    } else {
      emit(ref, .done)
    }
  }

  /// Reads the branch that holds a message.
  public func showBranch(conversationId: String, messageId: String) {
    onConversation(conversationId) { Tree.showBranch($0, messageId) }
  }

  public func feedback(_ ref: Ref, _ value: String?) {
    onConversation(ref.conversationId) { conversation in
      Tree.amend(conversation, ref.messageId) { message in
        var next = message
        next.feedback = message.feedback == value ? nil : value
        return next
      }
    }
  }

  // MARK: Conversations

  private func onConversation(_ id: String, _ change: (Conversation) -> Conversation) {
    onWorkspace { workspace in
      var next = workspace
      next.conversations = workspace.conversations.map { $0.id == id ? change($0) : $0 }
      return next
    }
  }

  public func renameConversation(_ id: String, title: String) {
    onConversation(id) { conversation in
      var next = conversation
      next.title = title
      return next
    }
  }

  public func pinConversation(_ id: String, pinned: Bool) {
    onConversation(id) { conversation in
      var next = conversation
      next.pinned = pinned
      return next
    }
  }

  public func archiveConversation(_ id: String, archived: Bool) {
    if archived { stop(id) }
    let at = clock()
    onConversation(id) { conversation in
      var next = conversation
      next.archivedAt = archived ? at : nil
      next.pinned = archived ? false : conversation.pinned
      return next
    }
  }

  /// Deletes a conversation and what Fern wrote in it, and returns what was removed.
  @discardableResult
  public func deleteConversation(_ id: String) -> Workspace {
    stop(id)
    let held = state.workspace
    let removed = Workspace(
      projects: [], sources: [], artifacts: held.artifacts.filter { $0.conversationId == id },
      conversations: held.conversations.filter { $0.id == id })
    onWorkspace { workspace in
      var next = workspace
      next.conversations = workspace.conversations.filter { $0.id != id }
      next.artifacts = workspace.artifacts.filter { $0.conversationId != id }
      return next
    }
    return removed
  }

  // MARK: Projects

  @discardableResult
  public func newProject(name: String, summary: String) -> Project {
    let project = Project(
      id: newId("p"), name: name, summary: summary, icon: "folder", createdAt: clock())
    onWorkspace { workspace in
      var next = workspace
      next.projects.append(project)
      return next
    }
    return project
  }

  public func editProject(_ id: String, name: String, summary: String) {
    onWorkspace { workspace in
      var next = workspace
      next.projects = workspace.projects.map { project in
        guard project.id == id else { return project }
        var edited = project
        edited.name = name
        edited.summary = summary
        return edited
      }
      return next
    }
  }

  /// Deletes a project with everything in it, and returns what was removed.
  @discardableResult
  public func deleteProject(_ id: String) -> Workspace {
    let held = state.workspace
    for conversation in held.conversations where conversation.projectId == id {
      stop(conversation.id)
    }
    let removed = Workspace(
      projects: held.projects.filter { $0.id == id },
      sources: held.sources.filter { $0.projectId == id },
      artifacts: held.artifacts.filter { $0.projectId == id },
      conversations: held.conversations.filter { $0.projectId == id }
    )
    onWorkspace { workspace in
      Workspace(
        projects: workspace.projects.filter { $0.id != id },
        sources: workspace.sources.filter { $0.projectId != id },
        artifacts: workspace.artifacts.filter { $0.projectId != id },
        conversations: workspace.conversations.filter { $0.projectId != id }
      )
    }
    return removed
  }

  // MARK: Sources

  public func addSources(_ sources: [Source]) {
    onWorkspace { workspace in
      var next = workspace
      next.sources += sources
      return next
    }
  }

  /// Removes a source from its library, and returns what was removed.
  @discardableResult
  public func deleteSource(_ id: String) -> Workspace {
    let removed = Workspace(
      projects: [], sources: state.workspace.sources.filter { $0.id == id }, artifacts: [],
      conversations: [])
    onWorkspace { workspace in
      var next = workspace
      next.sources = workspace.sources.filter { $0.id != id }
      return next
    }
    return removed
  }

  // MARK: Artifacts

  /// Saves a person's text as a new version. A restore keeps the form of the version it restores.
  public func saveVersion(
    _ artifactId: String, text: String, note: String, meta: ArtifactMeta? = nil
  ) {
    let at = clock()
    onWorkspace { workspace in
      var next = workspace
      next.artifacts = workspace.artifacts.map { artifact in
        guard artifact.id == artifactId else { return artifact }
        let last = artifact.latest
        var saved = artifact
        saved.versions.append(
          Version(
            number: (last?.number ?? 0) + 1,
            at: at,
            by: "person",
            note: note,
            text: text,
            meta: meta ?? last?.meta ?? ArtifactMeta()
          ))
        return saved
      }
      return next
    }
  }

  public func renameArtifact(_ id: String, title: String) {
    onWorkspace { workspace in
      var next = workspace
      next.artifacts = workspace.artifacts.map { artifact in
        guard artifact.id == id else { return artifact }
        var renamed = artifact
        renamed.title = title
        return renamed
      }
      return next
    }
  }

  /// Deletes an artifact with every version, and returns what was removed.
  @discardableResult
  public func deleteArtifact(_ id: String) -> Workspace {
    let removed = Workspace(
      projects: [], sources: [], artifacts: state.workspace.artifacts.filter { $0.id == id },
      conversations: [])
    onWorkspace { workspace in
      var next = workspace
      next.artifacts = workspace.artifacts.filter { $0.id != id }
      return next
    }
    return removed
  }
}
