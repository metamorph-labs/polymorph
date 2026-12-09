// What Understory holds. A workspace is projects, and each project has sources,
// conversations and the artifacts Fern or the person wrote. The types follow the
// web app's (`apps/research/src/data/types.ts`) field for field, so the bundled
// seed reads straight into them.

import Foundation

public struct Person: Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var role: String

  public init(id: String, name: String, role: String) {
    self.id = id
    self.name = name
    self.role = role
  }
}

public struct Project: Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  /// One or two sentences: what the project is trying to find out.
  public var summary: String
  /// An icon role's name, as the web writes it.
  public var icon: String
  public var createdAt: Date

  public init(id: String, name: String, summary: String, icon: String, createdAt: Date) {
    self.id = id
    self.name = name
    self.summary = summary
    self.icon = icon
    self.createdAt = createdAt
  }
}

public enum SourceKind: String, CaseIterable, Hashable, Sendable {
  case report, interview, dataset, paper, memo, upload

  public static func of(_ value: String?) -> SourceKind {
    value.flatMap(SourceKind.init(rawValue:)) ?? .upload
  }
}

public struct Source: Hashable, Sendable, Identifiable {
  public var id: String
  public var projectId: String
  public var title: String
  public var kind: SourceKind
  public var author: String
  /// When the source was written, as a person reads it: "March 2025".
  public var published: String
  /// Where it came from, shortened: a host or a file name.
  public var origin: String
  public var addedAt: Date
  /// The text, a paragraph each. A citation names one by its position.
  public var paragraphs: [String]
  /// A seeded source whose first read in a launch fails, so the reader's failed state can be seen.
  public var fails: Bool

  public init(
    id: String, projectId: String, title: String, kind: SourceKind, author: String,
    published: String,
    origin: String, addedAt: Date, paragraphs: [String], fails: Bool = false
  ) {
    self.id = id
    self.projectId = projectId
    self.title = title
    self.kind = kind
    self.author = author
    self.published = published
    self.origin = origin
    self.addedAt = addedAt
    self.paragraphs = paragraphs
    self.fails = fails
  }
}

/// One passage a reply rests on: a paragraph of a source, counted from 0.
public struct Cite: Hashable, Sendable {
  public var sourceId: String
  public var paragraph: Int

  public init(sourceId: String, paragraph: Int) {
    self.sourceId = sourceId
    self.paragraph = paragraph
  }
}

public enum ArtifactKind: String, CaseIterable, Hashable, Sendable {
  case document, code, table, chart, screen

  public static func of(_ value: String?) -> ArtifactKind {
    value.flatMap(ArtifactKind.init(rawValue:)) ?? .document
  }
}

/// A code artifact's language, a chart's form (`bar` or `line`) and its unit.
public struct ArtifactMeta: Hashable, Sendable {
  public var language: String?
  public var form: String?
  public var unit: String?

  public init(language: String? = nil, form: String? = nil, unit: String? = nil) {
    self.language = language
    self.form = form
    self.unit = unit
  }

  /// This meta with every field `other` sets taken from it.
  public func with(_ other: ArtifactMeta?) -> ArtifactMeta {
    guard let other else { return self }
    return ArtifactMeta(
      language: other.language ?? language, form: other.form ?? form, unit: other.unit ?? unit)
  }
}

/// One version of an artifact. Every kind is held as text: markdown for a document, the code
/// itself, comma-separated rows for a table and a chart, and the screen spec for a screen.
public struct Version: Hashable, Sendable {
  public var number: Int
  public var at: Date
  /// `assistant` or `person`.
  public var by: String
  /// What changed, in a line.
  public var note: String
  public var text: String
  public var meta: ArtifactMeta
  /// The version is still being written.
  public var streaming: Bool
  /// The reply that wrote it was stopped before the version was whole.
  public var partial: Bool

  public init(
    number: Int, at: Date, by: String, note: String, text: String, meta: ArtifactMeta,
    streaming: Bool = false,
    partial: Bool = false
  ) {
    self.number = number
    self.at = at
    self.by = by
    self.note = note
    self.text = text
    self.meta = meta
    self.streaming = streaming
    self.partial = partial
  }
}

public struct Artifact: Hashable, Sendable, Identifiable {
  public var id: String
  public var projectId: String
  /// The conversation it was written in.
  public var conversationId: String
  public var title: String
  public var kind: ArtifactKind
  public var versions: [Version]

  public init(
    id: String, projectId: String, conversationId: String, title: String, kind: ArtifactKind,
    versions: [Version]
  ) {
    self.id = id
    self.projectId = projectId
    self.conversationId = conversationId
    self.title = title
    self.kind = kind
    self.versions = versions
  }

  public var latest: Version? { versions.last }
}

public struct Attachment: Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var size: Int64
  /// The source the file became, when its text could be read.
  public var sourceId: String?

  public init(id: String, name: String, size: Int64, sourceId: String? = nil) {
    self.id = id
    self.name = name
    self.size = size
    self.sourceId = sourceId
  }
}

public enum StepStatus: String, CaseIterable, Hashable, Sendable {
  case pending, running, done, error, skipped, stopped

  public static func of(_ value: String?) -> StepStatus {
    value.flatMap(StepStatus.init(rawValue:)) ?? .pending
  }
}

public enum ToolStatus: String, CaseIterable, Hashable, Sendable {
  case running, done, error, denied, approval, stopped

  public static func of(_ value: String?) -> ToolStatus {
    value.flatMap(ToolStatus.init(rawValue:)) ?? .done
  }
}

public enum Decision: String, CaseIterable, Hashable, Sendable {
  case approved, denied

  public static func of(_ value: String?) -> Decision? {
    value.flatMap(Decision.init(rawValue:))
  }
}

public struct PlanStep: Hashable, Sendable, Identifiable {
  public var id: String
  public var title: String
  public var status: StepStatus
  public var description: String?

  public init(id: String, title: String, status: StepStatus, description: String? = nil) {
    self.id = id
    self.title = title
    self.status = status
    self.description = description
  }
}

/// A part of a reply, in the order the reply wrote it.
public enum Part: Hashable, Sendable {
  case reasoning(Reasoning)
  case plan(Plan)
  case tool(Tool)
  case text(Text)
  case artifactRef(ArtifactRef)
  case approval(Approval)

  /// Reasoning; `seconds` is nil while it arrives.
  public struct Reasoning: Hashable, Sendable {
    public var text: String
    public var seconds: Int?

    public init(text: String, seconds: Int?) {
      self.text = text
      self.seconds = seconds
    }
  }

  public struct Plan: Hashable, Sendable {
    public var steps: [PlanStep]

    public init(steps: [PlanStep]) {
      self.steps = steps
    }
  }

  public struct Tool: Hashable, Sendable, Identifiable {
    public var id: String
    public var name: String
    public var summary: String
    public var icon: String
    public var status: ToolStatus
    public var input: JSONValue?
    public var output: String?
    public var duration: String?
    public var message: String?

    public init(
      id: String, name: String, summary: String, icon: String, status: ToolStatus,
      input: JSONValue? = nil,
      output: String? = nil, duration: String? = nil, message: String? = nil
    ) {
      self.id = id
      self.name = name
      self.summary = summary
      self.icon = icon
      self.status = status
      self.input = input
      self.output = output
      self.duration = duration
      self.message = message
    }
  }

  public struct Text: Hashable, Sendable {
    public var text: String

    public init(text: String) {
      self.text = text
    }
  }

  public struct ArtifactRef: Hashable, Sendable {
    public var artifactId: String
    public var version: Int

    public init(artifactId: String, version: Int) {
      self.artifactId = artifactId
      self.version = version
    }
  }

  public struct Approval: Hashable, Sendable, Identifiable {
    public var id: String
    public var title: String
    public var description: String
    /// What will run or be sent, verbatim.
    public var detail: String
    /// `neutral` or `warning`.
    public var tone: String
    public var approveLabel: String
    public var denyLabel: String
    public var decision: Decision?

    public init(
      id: String, title: String, description: String, detail: String, tone: String,
      approveLabel: String,
      denyLabel: String, decision: Decision? = nil
    ) {
      self.id = id
      self.title = title
      self.description = description
      self.detail = detail
      self.tone = tone
      self.approveLabel = approveLabel
      self.denyLabel = denyLabel
      self.decision = decision
    }
  }

  public var asReasoning: Reasoning? {
    if case .reasoning(let part) = self { return part }
    return nil
  }

  public var asPlan: Plan? {
    if case .plan(let part) = self { return part }
    return nil
  }

  public var asTool: Tool? {
    if case .tool(let part) = self { return part }
    return nil
  }

  public var asText: Text? {
    if case .text(let part) = self { return part }
    return nil
  }

  public var asArtifactRef: ArtifactRef? {
    if case .artifactRef(let part) = self { return part }
    return nil
  }

  public var asApproval: Approval? {
    if case .approval(let part) = self { return part }
    return nil
  }
}

public enum MessageStatus: String, CaseIterable, Hashable, Sendable {
  case streaming, waiting, complete, stopped, error

  public var running: Bool { self == .streaming || self == .waiting }

  public static func of(_ value: String?) -> MessageStatus {
    value.flatMap(MessageStatus.init(rawValue:)) ?? .complete
  }
}

/// What a prompt was asked about, kept so another answer to it is asked the same way.
public struct PromptContext: Hashable, Sendable {
  /// The artifact that was open beside the conversation.
  public var artifactId: String?
  /// The prompt came from the artifact's own field, so it is a change whatever its words.
  public var change: Bool?
  /// The sources the prompt names.
  public var mentioned: [String]?

  public init(artifactId: String? = nil, change: Bool? = nil, mentioned: [String]? = nil) {
    self.artifactId = artifactId
    self.change = change
    self.mentioned = mentioned
  }
}

public struct Message: Hashable, Sendable, Identifiable {
  public var id: String
  /// The message this one answers or follows. Nil for a conversation's first.
  public var parentId: String?
  /// `user` or `assistant`.
  public var role: String
  public var at: Date
  /// A person's words. An assistant's are in its parts.
  public var text: String
  public var attachments: [Attachment]
  public var parts: [Part]
  /// The passages the reply cites, in the order `[n]` numbers them.
  public var cites: [Cite]
  public var status: MessageStatus
  /// `helpful`, `unhelpful` or nil.
  public var feedback: String?
  public var about: PromptContext?

  public init(
    id: String, parentId: String?, role: String, at: Date, text: String,
    attachments: [Attachment] = [],
    parts: [Part] = [], cites: [Cite] = [], status: MessageStatus = .complete,
    feedback: String? = nil,
    about: PromptContext? = nil
  ) {
    self.id = id
    self.parentId = parentId
    self.role = role
    self.at = at
    self.text = text
    self.attachments = attachments
    self.parts = parts
    self.cites = cites
    self.status = status
    self.feedback = feedback
    self.about = about
  }

  public var fromPerson: Bool { role == "user" }

  /// Everything the message says, as one text: a person's words, or a reply's prose.
  public var spoken: String {
    fromPerson ? text : parts.compactMap(\.asText).map(\.text).joined(separator: "\n\n")
  }
}

public struct Conversation: Hashable, Sendable, Identifiable {
  public var id: String
  public var projectId: String
  public var title: String
  public var createdAt: Date
  public var updatedAt: Date
  public var pinned: Bool
  public var archivedAt: Date?
  /// Every message of every branch.
  public var messages: [Message]
  /// The last message of the branch being read.
  public var leafId: String?

  public init(
    id: String, projectId: String, title: String, createdAt: Date, updatedAt: Date, pinned: Bool,
    archivedAt: Date?,
    messages: [Message], leafId: String?
  ) {
    self.id = id
    self.projectId = projectId
    self.title = title
    self.createdAt = createdAt
    self.updatedAt = updatedAt
    self.pinned = pinned
    self.archivedAt = archivedAt
    self.messages = messages
    self.leafId = leafId
  }
}

public enum Tone: String, CaseIterable, Hashable, Sendable {
  case plain, warm, formal

  public static func of(_ value: String?) -> Tone {
    value.flatMap(Tone.init(rawValue:)) ?? .plain
  }
}

public enum Length: String, CaseIterable, Hashable, Sendable {
  case brief, standard, thorough

  public static func of(_ value: String?) -> Length {
    value.flatMap(Length.init(rawValue:)) ?? .standard
  }
}

/// How closely rows and controls sit. `system` follows the pairing.
public enum Density: String, CaseIterable, Hashable, Sendable {
  case system, compact, standard, comfortable

  public static func of(_ value: String?) -> Density {
    value.flatMap(Density.init(rawValue:)) ?? .system
  }
}

public struct Preferences: Hashable, Sendable {
  public var tone: Tone
  public var length: Length
  public var showReasoning: Bool
  /// What the person asks Fern to keep in mind, in their words.
  public var instructions: String
  public var density: Density

  public init(
    tone: Tone = .plain, length: Length = .standard, showReasoning: Bool = true,
    instructions: String = "",
    density: Density = .system
  ) {
    self.tone = tone
    self.length = length
    self.showReasoning = showReasoning
    self.instructions = instructions
    self.density = density
  }
}

public struct Account: Hashable, Sendable {
  public var personId: String
  public var preferences: Preferences

  public init(personId: String, preferences: Preferences) {
    self.personId = personId
    self.preferences = preferences
  }
}

/// What the store and the assistant change together.
public struct Workspace: Hashable, Sendable {
  public var projects: [Project]
  public var sources: [Source]
  public var artifacts: [Artifact]
  public var conversations: [Conversation]

  public init(
    projects: [Project], sources: [Source], artifacts: [Artifact], conversations: [Conversation]
  ) {
    self.projects = projects
    self.sources = sources
    self.artifacts = artifacts
    self.conversations = conversations
  }

  public func project(_ id: String?) -> Project? { projects.first { $0.id == id } }
  public func source(_ id: String?) -> Source? { sources.first { $0.id == id } }
  public func artifact(_ id: String?) -> Artifact? { artifacts.first { $0.id == id } }
  public func conversation(_ id: String?) -> Conversation? { conversations.first { $0.id == id } }
  public func sourcesOf(_ projectId: String) -> [Source] {
    sources.filter { $0.projectId == projectId }
  }

  public static let empty = Workspace(projects: [], sources: [], artifacts: [], conversations: [])
}

// MARK: - The playbooks: what Fern knows how to write for each seeded project

public struct Point: Hashable, Sendable {
  public var label: String
  public var text: String
  public var cite: Cite

  public init(label: String, text: String, cite: Cite) {
    self.label = label
    self.text = text
    self.cite = cite
  }
}

public struct SummaryPlay: Hashable, Sendable {
  public var lead: String
  public var points: [Point]
  public var close: String

  public init(lead: String, points: [Point], close: String) {
    self.lead = lead
    self.points = points
    self.close = close
  }
}

public struct BriefPlay: Hashable, Sendable {
  public var title: String
  public var markdown: String
  public var cites: [Cite]
  public var reply: String
  public var questions: [String]

  public init(title: String, markdown: String, cites: [Cite], reply: String, questions: [String]) {
    self.title = title
    self.markdown = markdown
    self.cites = cites
    self.reply = reply
    self.questions = questions
  }
}

public struct TablePlay: Hashable, Sendable {
  public var title: String
  public var columns: [String]
  public var rows: [[String]]
  public var cites: [Cite]
  public var reply: String

  public init(title: String, columns: [String], rows: [[String]], cites: [Cite], reply: String) {
    self.title = title
    self.columns = columns
    self.rows = rows
    self.cites = cites
    self.reply = reply
  }
}

public struct ChartPlay: Hashable, Sendable {
  public var title: String
  public var form: String
  public var unit: String
  public var columns: [String]
  public var rows: [[String]]
  /// The query Fern asks to run before it draws the chart.
  public var query: String
  public var table: String
  public var cites: [Cite]
  public var reply: String

  public init(
    title: String, form: String, unit: String, columns: [String], rows: [[String]], query: String,
    table: String,
    cites: [Cite], reply: String
  ) {
    self.title = title
    self.form = form
    self.unit = unit
    self.columns = columns
    self.rows = rows
    self.query = query
    self.table = table
    self.cites = cites
    self.reply = reply
  }
}

public struct CodePlay: Hashable, Sendable {
  public var title: String
  public var language: String
  public var text: String
  public var test: String
  public var reply: String

  public init(title: String, language: String, text: String, test: String, reply: String) {
    self.title = title
    self.language = language
    self.text = text
    self.test = test
    self.reply = reply
  }
}

/// A form Fern draws, its spec held as the text a screen artifact keeps.
public struct ScreenPlay: Hashable, Sendable {
  public var title: String
  public var spec: String
  public var reply: String

  public init(title: String, spec: String, reply: String) {
    self.title = title
    self.spec = spec
    self.reply = reply
  }
}

public struct SendPlay: Hashable, Sendable {
  public var to: String
  public var subject: String
  public var body: String

  public init(to: String, subject: String, body: String) {
    self.to = to
    self.subject = subject
    self.body = body
  }
}

public struct Playbook: Hashable, Sendable {
  public var projectId: String
  /// The prompts an empty conversation offers.
  public var prompts: [String]
  public var summary: SummaryPlay
  public var brief: BriefPlay
  public var table: TablePlay
  public var chart: ChartPlay
  public var code: CodePlay
  public var screen: ScreenPlay
  public var send: SendPlay

  public init(
    projectId: String, prompts: [String], summary: SummaryPlay, brief: BriefPlay, table: TablePlay,
    chart: ChartPlay, code: CodePlay, screen: ScreenPlay, send: SendPlay
  ) {
    self.projectId = projectId
    self.prompts = prompts
    self.summary = summary
    self.brief = brief
    self.table = table
    self.chart = chart
    self.code = code
    self.screen = screen
    self.send = send
  }
}

/// The bundled seed: the workspace, the stand-in people and their accounts, and the playbooks.
public struct Seed: Hashable, Sendable {
  public var workspace: Workspace
  public var people: [Person]
  public var accounts: [Account]
  public var playbooks: [Playbook]

  public init(workspace: Workspace, people: [Person], accounts: [Account], playbooks: [Playbook]) {
    self.workspace = workspace
    self.people = people
    self.accounts = accounts
    self.playbooks = playbooks
  }
}
