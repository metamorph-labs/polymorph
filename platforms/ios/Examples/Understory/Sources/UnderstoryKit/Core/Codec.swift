// The workspace's JSON, read and written. The bundled seed (`Resources/data.json`,
// written by `seed.mjs`) gives each instant as whole minutes before the moment
// the app opens (`atAgo`); the stored state gives instants as ISO text (`at`), so
// a relaunch keeps every instant where the person left it. One reader takes both.

import Foundation

public enum Codec {
  public enum Failure: Error, Equatable, Sendable {
    /// The text is JSON, but not an object.
    case notAnObject
  }

  // MARK: Reading

  /// Instants: `keyAgo` in minutes before `now`, or `key` as ISO text.
  private struct Clock {
    let now: Date

    func instant(_ o: JSONValue, _ key: String) -> Date? {
      if let ago = o.whole("\(key)Ago") { return now.addingTimeInterval(-Double(ago) * 60) }
      return o.text(key).flatMap(Codec.instant)
    }

    func need(_ o: JSONValue, _ key: String) -> Date { instant(o, key) ?? now }
  }

  private static func cite(_ o: JSONValue) -> Cite {
    Cite(sourceId: o.need("sourceId"), paragraph: o.whole("paragraph") ?? 0)
  }

  private static func meta(_ o: JSONValue?) -> ArtifactMeta {
    ArtifactMeta(language: o?.text("language"), form: o?.text("form"), unit: o?.text("unit"))
  }

  private static func project(_ o: JSONValue, _ clock: Clock) -> Project {
    Project(
      id: o.need("id"), name: o.need("name"), summary: o.need("summary"),
      icon: o.text("icon") ?? "folder",
      createdAt: clock.need(o, "createdAt"))
  }

  private static func source(_ o: JSONValue, _ clock: Clock) -> Source {
    Source(
      id: o.need("id"),
      projectId: o.need("projectId"),
      title: o.need("title"),
      kind: SourceKind.of(o.text("kind")),
      author: o.need("author"),
      published: o.need("published"),
      origin: o.need("origin"),
      addedAt: clock.need(o, "addedAt"),
      paragraphs: o.strings("paragraphs"),
      fails: o.flag("fails") ?? false
    )
  }

  private static func version(_ o: JSONValue, _ clock: Clock) -> Version {
    Version(
      number: o.whole("number") ?? 1,
      at: clock.need(o, "at"),
      by: o.text("by") ?? "assistant",
      note: o.need("note"),
      text: o.need("text"),
      meta: meta(o.object("meta")),
      streaming: o.flag("streaming") ?? false,
      partial: o.flag("partial") ?? false
    )
  }

  private static func artifact(_ o: JSONValue, _ clock: Clock) -> Artifact {
    Artifact(
      id: o.need("id"),
      projectId: o.need("projectId"),
      conversationId: o.need("conversationId"),
      title: o.need("title"),
      kind: ArtifactKind.of(o.text("kind")),
      versions: o.objects("versions").map { version($0, clock) }
    )
  }

  private static func attachment(_ o: JSONValue) -> Attachment {
    Attachment(
      id: o.need("id"), name: o.need("name"), size: Int64(o.whole("size") ?? 0),
      sourceId: o.text("sourceId"))
  }

  private static func part(_ o: JSONValue) -> Part? {
    switch o.text("type") {
    case "reasoning":
      return .reasoning(Part.Reasoning(text: o.need("text"), seconds: o.whole("seconds")))
    case "plan":
      return .plan(
        Part.Plan(
          steps: o.objects("steps").map {
            PlanStep(
              id: $0.need("id"), title: $0.need("title"), status: StepStatus.of($0.text("status")),
              description: $0.text("description"))
          }))
    case "tool":
      return .tool(
        Part.Tool(
          id: o.need("id"),
          name: o.need("name"),
          summary: o.need("summary"),
          icon: o.text("icon") ?? "tool",
          status: ToolStatus.of(o.text("status")),
          input: o["input"],
          output: o.text("output"),
          duration: o.text("duration"),
          message: o.text("message")
        ))
    case "text":
      return .text(Part.Text(text: o.need("text")))
    case "artifact":
      return .artifactRef(
        Part.ArtifactRef(artifactId: o.need("artifactId"), version: o.whole("version") ?? 1))
    case "approval":
      return .approval(
        Part.Approval(
          id: o.need("id"),
          title: o.need("title"),
          description: o.need("description"),
          detail: o.need("detail"),
          tone: o.text("tone") ?? "neutral",
          approveLabel: o.need("approveLabel"),
          denyLabel: o.need("denyLabel"),
          decision: Decision.of(o.text("decision"))
        ))
    default:
      return nil
    }
  }

  private static func about(_ o: JSONValue?) -> PromptContext? {
    guard let o else { return nil }
    return PromptContext(
      artifactId: o.text("artifactId"), change: o.flag("change"),
      mentioned: o["mentioned"]?.elements != nil ? o.strings("mentioned") : nil)
  }

  private static func message(_ o: JSONValue, _ clock: Clock) -> Message {
    Message(
      id: o.need("id"),
      parentId: o.text("parentId"),
      role: o.text("role") ?? "user",
      at: clock.need(o, "at"),
      text: o.need("text"),
      attachments: o.objects("attachments").map(attachment),
      parts: o.objects("parts").compactMap(part),
      cites: o.objects("cites").map(cite),
      status: MessageStatus.of(o.text("status")),
      feedback: o.text("feedback"),
      about: about(o.object("about"))
    )
  }

  private static func conversation(_ o: JSONValue, _ clock: Clock) -> Conversation {
    Conversation(
      id: o.need("id"),
      projectId: o.need("projectId"),
      title: o.need("title"),
      createdAt: clock.need(o, "createdAt"),
      updatedAt: clock.need(o, "updatedAt"),
      pinned: o.flag("pinned") ?? false,
      archivedAt: clock.instant(o, "archivedAt"),
      messages: o.objects("messages").map { message($0, clock) },
      leafId: o.text("leafId")
    )
  }

  private static func preferences(_ o: JSONValue?) -> Preferences {
    Preferences(
      tone: Tone.of(o?.text("tone")),
      length: Length.of(o?.text("length")),
      showReasoning: o?.flag("showReasoning") ?? true,
      instructions: o?.text("instructions") ?? "",
      density: Density.of(o?.text("density"))
    )
  }

  private static func account(_ o: JSONValue) -> Account {
    Account(personId: o.need("personId"), preferences: preferences(o.object("preferences")))
  }

  private static func rows(_ o: JSONValue, _ key: String) -> [[String]] {
    (o[key]?.elements ?? []).map { row in (row.elements ?? []).map { $0.scalarText ?? "" } }
  }

  private static func playbook(_ o: JSONValue) -> Playbook {
    let none = JSONValue.object([])
    let summary = o.object("summary") ?? none
    let brief = o.object("brief") ?? none
    let table = o.object("table") ?? none
    let chart = o.object("chart") ?? none
    let code = o.object("code") ?? none
    let screen = o.object("screen") ?? none
    let send = o.object("send") ?? none
    return Playbook(
      projectId: o.need("projectId"),
      prompts: o.strings("prompts"),
      summary: SummaryPlay(
        lead: summary.need("lead"),
        points: summary.objects("points").map {
          Point(
            label: $0.need("label"), text: $0.need("text"), cite: cite($0.object("cite") ?? none))
        },
        close: summary.need("close")
      ),
      brief: BriefPlay(
        title: brief.need("title"), markdown: brief.need("markdown"),
        cites: brief.objects("cites").map(cite),
        reply: brief.need("reply"), questions: brief.strings("questions")),
      table: TablePlay(
        title: table.need("title"), columns: table.strings("columns"), rows: rows(table, "rows"),
        cites: table.objects("cites").map(cite), reply: table.need("reply")),
      chart: ChartPlay(
        title: chart.need("title"),
        form: chart.text("form") ?? "bar",
        unit: chart.need("unit"),
        columns: chart.strings("columns"),
        rows: rows(chart, "rows"),
        query: chart.need("query"),
        table: chart.need("table"),
        cites: chart.objects("cites").map(cite),
        reply: chart.need("reply")
      ),
      code: CodePlay(
        title: code.need("title"), language: code.need("language"), text: code.need("text"),
        test: code.need("test"),
        reply: code.need("reply")),
      screen: ScreenPlay(
        title: screen.need("title"), spec: screen.need("spec"), reply: screen.need("reply")),
      send: SendPlay(to: send.need("to"), subject: send.need("subject"), body: send.need("body"))
    )
  }

  private static func workspace(_ o: JSONValue, _ clock: Clock) -> Workspace {
    Workspace(
      projects: o.objects("projects").map { project($0, clock) },
      sources: o.objects("sources").map { source($0, clock) },
      artifacts: o.objects("artifacts").map { artifact($0, clock) },
      conversations: o.objects("conversations").map { conversation($0, clock) }
    )
  }

  /// The bundled seed, its instants resolved against `now`.
  public static func seed(_ data: Data, now: Date) throws -> Seed {
    let o = try JSONValue.parse(data)
    guard o.members != nil else { throw Failure.notAnObject }
    let clock = Clock(now: now)
    return Seed(
      workspace: workspace(o, clock),
      people: o.objects("people").map {
        Person(id: $0.need("id"), name: $0.need("name"), role: $0.need("role"))
      },
      accounts: o.objects("accounts").map(account),
      playbooks: o.objects("playbooks").map(playbook)
    )
  }

  /// What the state file keeps.
  public struct Stored: Hashable, Sendable {
    public var me: String?
    public var look: Look
    public var accounts: [Account]
    public var workspace: Workspace

    public init(me: String?, look: Look, accounts: [Account], workspace: Workspace) {
      self.me = me
      self.look = look
      self.accounts = accounts
      self.workspace = workspace
    }
  }

  /// The stored state, or nil when the data is not one.
  public static func stored(_ data: Data, now: Date) -> Stored? {
    guard let o = try? JSONValue.parse(data), o.members != nil, let held = o.object("workspace")
    else { return nil }
    let clock = Clock(now: now)
    let look = o.object("look")
    return Stored(
      me: o.text("me"),
      look: Look(
        pairing: look?.text("pairing") ?? Look().pairing, mode: ModeChoice.of(look?.text("mode"))),
      accounts: o.objects("accounts").map(account),
      workspace: workspace(held, clock)
    )
  }

  // MARK: Instants

  private static let wholeSeconds = Date.ISO8601FormatStyle()
  private static let fractionalSeconds = Date.ISO8601FormatStyle(includingFractionalSeconds: true)

  /// An instant as ISO text in UTC, with milliseconds when it is not a whole second.
  public static func instantText(_ date: Date) -> String {
    let seconds = date.timeIntervalSince1970
    return seconds == seconds.rounded(.down)
      ? date.formatted(wholeSeconds) : date.formatted(fractionalSeconds)
  }

  /// An instant read from ISO text, with or without a fraction of a second.
  public static func instant(_ text: String) -> Date? {
    (try? fractionalSeconds.parse(text)) ?? (try? wholeSeconds.parse(text))
  }

  // MARK: Writing

  private static func cite(_ cite: Cite) -> JSONValue {
    ["sourceId": .string(cite.sourceId), "paragraph": .number(Double(cite.paragraph))]
  }

  private static func meta(_ meta: ArtifactMeta) -> JSONValue {
    var o = Fields()
    o.text("language", meta.language)
    o.text("form", meta.form)
    o.text("unit", meta.unit)
    return o.value
  }

  private static func part(_ part: Part) -> JSONValue {
    var o = Fields()
    switch part {
    case .reasoning(let reasoning):
      o.put("type", "reasoning")
      o.put("text", .string(reasoning.text))
      if let seconds = reasoning.seconds { o.put("seconds", .number(Double(seconds))) }
    case .plan(let plan):
      o.put("type", "plan")
      o.put(
        "steps",
        .array(
          plan.steps.map { step in
            var s = Fields()
            s.put("id", .string(step.id))
            s.put("title", .string(step.title))
            s.put("status", .string(step.status.rawValue))
            s.text("description", step.description)
            return s.value
          }))
    case .tool(let tool):
      o.put("type", "tool")
      o.put("id", .string(tool.id))
      o.put("name", .string(tool.name))
      o.put("summary", .string(tool.summary))
      o.put("icon", .string(tool.icon))
      o.put("status", .string(tool.status.rawValue))
      if let input = tool.input { o.put("input", input) }
      o.text("output", tool.output)
      o.text("duration", tool.duration)
      o.text("message", tool.message)
    case .text(let text):
      o.put("type", "text")
      o.put("text", .string(text.text))
    case .artifactRef(let ref):
      o.put("type", "artifact")
      o.put("artifactId", .string(ref.artifactId))
      o.put("version", .number(Double(ref.version)))
    case .approval(let approval):
      o.put("type", "approval")
      o.put("id", .string(approval.id))
      o.put("title", .string(approval.title))
      o.put("description", .string(approval.description))
      o.put("detail", .string(approval.detail))
      o.put("tone", .string(approval.tone))
      o.put("approveLabel", .string(approval.approveLabel))
      o.put("denyLabel", .string(approval.denyLabel))
      o.text("decision", approval.decision?.rawValue)
    }
    return o.value
  }

  private static func message(_ message: Message) -> JSONValue {
    var o = Fields()
    o.put("id", .string(message.id))
    o.text("parentId", message.parentId)
    o.put("role", .string(message.role))
    o.put("at", .string(instantText(message.at)))
    o.put("text", .string(message.text))
    o.put(
      "attachments",
      .array(
        message.attachments.map { file in
          var a = Fields()
          a.put("id", .string(file.id))
          a.put("name", .string(file.name))
          a.put("size", .number(Double(file.size)))
          a.text("sourceId", file.sourceId)
          return a.value
        }))
    o.put("parts", .array(message.parts.map(part)))
    o.put("cites", .array(message.cites.map(cite)))
    o.put("status", .string(message.status.rawValue))
    o.text("feedback", message.feedback)
    if let about = message.about {
      var a = Fields()
      a.text("artifactId", about.artifactId)
      if let change = about.change { a.put("change", .bool(change)) }
      if let mentioned = about.mentioned {
        a.put("mentioned", .array(mentioned.map(JSONValue.string)))
      }
      o.put("about", a.value)
    }
    return o.value
  }

  private static func workspace(_ workspace: Workspace) -> JSONValue {
    var o = Fields()
    o.put(
      "projects",
      .array(
        workspace.projects.map {
          [
            "id": .string($0.id), "name": .string($0.name), "summary": .string($0.summary),
            "icon": .string($0.icon),
            "createdAt": .string(instantText($0.createdAt)),
          ]
        }))
    o.put(
      "sources",
      .array(
        workspace.sources.map { source in
          var s = Fields()
          s.put("id", .string(source.id))
          s.put("projectId", .string(source.projectId))
          s.put("title", .string(source.title))
          s.put("kind", .string(source.kind.rawValue))
          s.put("author", .string(source.author))
          s.put("published", .string(source.published))
          s.put("origin", .string(source.origin))
          s.put("addedAt", .string(instantText(source.addedAt)))
          s.put("paragraphs", .array(source.paragraphs.map(JSONValue.string)))
          if source.fails { s.put("fails", true) }
          return s.value
        }))
    o.put(
      "artifacts",
      .array(
        workspace.artifacts.map { artifact in
          var a = Fields()
          a.put("id", .string(artifact.id))
          a.put("projectId", .string(artifact.projectId))
          a.put("conversationId", .string(artifact.conversationId))
          a.put("title", .string(artifact.title))
          a.put("kind", .string(artifact.kind.rawValue))
          a.put(
            "versions",
            .array(
              artifact.versions.map { version in
                var v = Fields()
                v.put("number", .number(Double(version.number)))
                v.put("at", .string(instantText(version.at)))
                v.put("by", .string(version.by))
                v.put("note", .string(version.note))
                v.put("text", .string(version.text))
                v.put("meta", meta(version.meta))
                if version.streaming { v.put("streaming", true) }
                if version.partial { v.put("partial", true) }
                return v.value
              }))
          return a.value
        }))
    o.put(
      "conversations",
      .array(
        workspace.conversations.map { conversation in
          var c = Fields()
          c.put("id", .string(conversation.id))
          c.put("projectId", .string(conversation.projectId))
          c.put("title", .string(conversation.title))
          c.put("createdAt", .string(instantText(conversation.createdAt)))
          c.put("updatedAt", .string(instantText(conversation.updatedAt)))
          c.put("pinned", .bool(conversation.pinned))
          if let archivedAt = conversation.archivedAt {
            c.put("archivedAt", .string(instantText(archivedAt)))
          }
          c.put("messages", .array(conversation.messages.map(message)))
          c.text("leafId", conversation.leafId)
          return c.value
        }))
    return o.value
  }

  private static func account(_ account: Account) -> JSONValue {
    let prefs = account.preferences
    return [
      "personId": .string(account.personId),
      "preferences": [
        "tone": .string(prefs.tone.rawValue),
        "length": .string(prefs.length.rawValue),
        "showReasoning": .bool(prefs.showReasoning),
        "instructions": .string(prefs.instructions),
        "density": .string(prefs.density.rawValue),
      ],
    ]
  }

  /// The state file's text, as UTF-8.
  public static func write(_ stored: Stored) -> Data {
    var o = Fields()
    o.text("me", stored.me)
    o.put(
      "look", ["pairing": .string(stored.look.pairing), "mode": .string(stored.look.mode.rawValue)])
    o.put("accounts", .array(stored.accounts.map(account)))
    o.put("workspace", workspace(stored.workspace))
    return Data(o.value.compact.utf8)
  }
}

/// An object's members, written in order.
private struct Fields {
  var members: [JSONValue.Member] = []

  mutating func put(_ key: String, _ value: JSONValue) {
    members.append(JSONValue.Member(key, value))
  }

  /// A text member, left out when there is no text.
  mutating func text(_ key: String, _ value: String?) {
    if let value { put(key, .string(value)) }
  }

  var value: JSONValue { .object(members) }
}

extension JSONValue {
  /// A string, a number or a flag as text, as a JSON primitive's content reads.
  fileprivate var scalarText: String? {
    switch self {
    case .string(let text): return text
    case .number(let value): return TextKit.number(value)
    case .bool(let value): return value ? "true" : "false"
    case .null: return "null"
    default: return nil
    }
  }

  /// A member's text: a string, or a number or a flag as text. Nil for null, a list or an object.
  fileprivate func text(_ key: String) -> String? {
    guard let value = self[key], value != .null else { return nil }
    return value.scalarText
  }

  fileprivate func need(_ key: String) -> String { text(key) ?? "" }

  fileprivate func object(_ key: String) -> JSONValue? {
    guard let value = self[key], value.members != nil else { return nil }
    return value
  }

  fileprivate func objects(_ key: String) -> [JSONValue] {
    (self[key]?.elements ?? []).filter { $0.members != nil }
  }

  fileprivate func strings(_ key: String) -> [String] {
    (self[key]?.elements ?? []).compactMap { $0 == .null ? nil : $0.scalarText }
  }

  fileprivate func flag(_ key: String) -> Bool? {
    switch self[key] {
    case .bool(let value): return value
    case .string("true"): return true
    case .string("false"): return false
    default: return nil
    }
  }

  /// A member that is a whole number, or text that is one.
  fileprivate func whole(_ key: String) -> Int? {
    switch self[key] {
    case .number(let value):
      guard value == value.rounded(.down), abs(value) < 9e15 else { return nil }
      return Int(value)
    case .string(let text): return Int(text)
    default: return nil
    }
  }
}
