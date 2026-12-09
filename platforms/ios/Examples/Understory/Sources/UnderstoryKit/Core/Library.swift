// Fern's library. `scriptFor` reads what a person asked, picks the turn that fits
// by its words, and writes that turn as timed events from the project's playbook
// and sources. It calls nothing: every answer is made of text that is already in
// the workspace. The turns and their words are the web app's
// (`apps/research/src/logic/engine/library.ts`), written for a phone.

import Foundation

public enum Intent: String, CaseIterable, Hashable, Sendable {
  case answers, change, attachment, mentioned, send, fetch, screen, chart, table, code, brief,
    summary, help, search
}

/// Everything a turn is written from.
public struct Ask: Hashable, Sendable {
  public var prompt: String
  public var project: Project
  /// The project's sources.
  public var sources: [Source]
  public var playbook: Playbook?
  public var preferences: Preferences
  /// What the person attached to the prompt.
  public var attachments: [Attachment]
  /// The artifact a change is asked of: the one open beside the conversation.
  public var open: Artifact?
  /// The prompt came from the artifact's own field, so it is a change whatever its words.
  public var change: Bool
  /// The sources the prompt names.
  public var mentioned: [String]
  /// How many answers this prompt has had before. A later one is worded differently.
  public var attempt: Int

  public init(
    prompt: String, project: Project, sources: [Source], playbook: Playbook?,
    preferences: Preferences,
    attachments: [Attachment] = [], open: Artifact? = nil, change: Bool = false,
    mentioned: [String] = [],
    attempt: Int = 0
  ) {
    self.prompt = prompt
    self.project = project
    self.sources = sources
    self.playbook = playbook
    self.preferences = preferences
    self.attachments = attachments
    self.open = open
    self.change = change
    self.mentioned = mentioned
    self.attempt = attempt
  }

  fileprivate func sourceOf(_ id: String) -> Source? { sources.first { $0.id == id } }
}

public enum Library {
  private static func rx(_ pattern: String) -> Pattern { Pattern(pattern, ignoringCase: true) }

  private static let changeVerb = rx(
    #"^(please\s+)?(make|add|remove|drop|change|switch|rewrite|shorten|tighten|trim|sort|order|rank|rename|turn|convert|draw|cut)\b"#
  )
  private static let answersPattern = rx(#"^Form answers\b"#)
  private static let sendPattern = rx(
    #"\b(send|email|e-mail|post|share)\b.*\b(summary|update|digest|team|council|committee|leads|them|it)\b"#
  )
  private static let fetchPattern = rx(
    #"(https?://|\bwww\.)|\b(fetch|browse|online|internet|the web|latest news|look up|google)\b"#)
  private static let screenPattern = rx(
    #"\b(form|survey|screen|prototype|mock-?up|questionnaire|screener|checklist)\b"#)
  private static let chartPattern = rx(#"\b(chart|plot|graph|visuali[sz]e|funnel chart)\b"#)
  private static let tablePattern = rx(#"\b(table|compare|comparison|side by side|versus|vs\.?)\b"#)
  private static let codePattern = rx(#"\b(code|script|python|sql|query|function|program)\b"#)
  private static let briefPattern = rx(
    #"\b(draft|write|brief|memo|report|plan|one-pager|document)\b"#)
  private static let summaryPattern = rx(
    #"\b(summari[sz]e|summary|overview|key (points|findings)|takeaways?|main (points|findings)|tl;?dr|what do the sources say|what did we (learn|find)|drop off|which liner)\b"#
  )
  private static let helpPattern = rx(
    #"^(hi|hello|hey|thanks|thank you|help)\b|\b(what can you do|who are you|are you (real|an ai|a model|a bot)|how do you work)\b"#
  )

  /// The turn a prompt asks for. The first rule that fits wins, so the order is the precedence.
  public static func intentOf(_ ask: Ask) -> Intent {
    let prompt = ask.prompt.trimmed
    if answersPattern.found(in: prompt) { return .answers }
    if ask.open != nil && (ask.change || changeVerb.found(in: prompt)) { return .change }
    if ask.attachments.contains(where: { $0.sourceId != nil }) { return .attachment }
    if !ask.attachments.isEmpty && prompt.isEmpty { return .attachment }
    if sendPattern.found(in: prompt) { return .send }
    if fetchPattern.found(in: prompt) { return .fetch }
    if screenPattern.found(in: prompt) { return .screen }
    if chartPattern.found(in: prompt) { return .chart }
    if tablePattern.found(in: prompt) { return .table }
    if codePattern.found(in: prompt) { return .code }
    if briefPattern.found(in: prompt) { return .brief }
    if !ask.mentioned.isEmpty { return .mentioned }
    if summaryPattern.found(in: prompt) { return .summary }
    if helpPattern.found(in: prompt) { return .help }
    return .search
  }

  // MARK: Writing a script

  private enum Pace {
    static let thought = 18
    static let word = 26
    static let piece = 16
    static let beat = 260
    static let tool = 820
  }

  private final class Writer {
    var steps: [Timed] = []

    func at(_ wait: Int, _ event: TurnEvent) {
      steps.append(Timed(wait: wait, event: event))
    }

    func reason(_ text: String, _ seconds: Int) {
      for (index, token) in TextKit.tokens(text).enumerated() {
        at(index == 0 ? 320 : Pace.thought, .reasoning(token))
      }
      at(180, .reasoned(seconds: seconds))
    }

    func say(_ text: String) {
      for (index, token) in TextKit.tokens(text).enumerated() {
        at(index == 0 ? Pace.beat : Pace.word, .text(token))
      }
    }

    func tool(
      id: String, name: String, summary: String, icon: String, input: JSONValue?, duration: String,
      output: String? = nil, status: ToolStatus = .done, message: String? = nil
    ) {
      at(Pace.beat, .tool(id: id, name: name, summary: summary, icon: icon, input: input))
      at(
        Pace.tool,
        .tooled(id: id, status: status, output: output, duration: duration, message: message))
    }

    func artifact(_ open: TurnEvent, _ text: String, _ pieces: [String]? = nil) {
      at(Pace.beat, open)
      for piece in pieces ?? TextKit.tokens(text) {
        at(pieces == nil ? Pace.piece : Pace.beat / 2, .artifactText(piece))
      }
      at(120, .artifactDone)
    }
  }

  private static func done(_ write: Writer, _ intent: Intent, after: [Decision: [Timed]]? = nil)
    -> Script
  {
    if after == nil { write.at(140, .done) }
    return Script(intent: intent, steps: write.steps, after: after)
  }

  // MARK: The reply's voice

  private static let openers: [Tone: [String]] = [
    .plain: ["", "", ""],
    .warm: ["Happy to. ", "Good question. ", "Here is another way to put it. "],
    .formal: ["", "Further to your question: ", "Restated: "],
  ]

  private static let closers: [Tone: String] = [
    .plain: "",
    .warm: "\n\nTell me if you want me to go deeper on any of it.",
    .formal: "\n\nPlease say if further detail is required.",
  ]

  private static func opener(_ ask: Ask) -> String {
    openers[ask.preferences.tone, default: ["", "", ""]][min(max(ask.attempt, 0), 2)]
  }

  private static func closer(_ ask: Ask) -> String { closers[ask.preferences.tone, default: ""] }

  private static let listStart = Pattern(#"(?m)^[-\d]"#)

  /// A reply in the person's chosen tone and length. `more` is what a thorough reply adds.
  private static func voiced(_ ask: Ask, _ text: String, _ more: String? = nil) -> String {
    var body = text
    switch ask.preferences.length {
    case .brief:
      let first = text.pieces("\n\n").first ?? ""
      body = TextKit.sentences(first).prefix(2).joined(separator: " ")
      // A list has no sentences to cut. Its first lines are kept.
      if listStart.found(in: first) && first.contains("\n") {
        body = first.pieces("\n").prefix(4).joined(separator: "\n")
      }
    case .thorough:
      if let more { body = "\(text)\n\n\(more)" }
    case .standard:
      break
    }
    return opener(ask) + body + closer(ask)
  }

  private static func reasoning(_ ask: Ask, _ intent: Intent, _ thought: String) -> String {
    let instructions = ask.preferences.instructions.trimmed
    let note =
      instructions.isEmpty
      ? ""
      : " The workspace's instructions say: \"\(TextKit.clip(instructions, 140))\" I will keep to them."
    let again =
      ask.attempt > 0
      ? " This is another answer to the same prompt, so I will word it differently." : ""
    return
      "\(thought)\(note)\(again) This is the scripted \"\(intent.rawValue)\" turn: no model is called."
  }

  private static func more(_ playbook: Playbook?) -> String? {
    playbook.map {
      "**What I would check next**\n\n"
        + $0.brief.questions.map { "- \($0)" }.joined(separator: "\n")
    }
  }

  // MARK: Sources as a reply reads them

  private static func readTool(_ write: Writer, _ ask: Ask, _ id: String, _ cite: Cite) {
    guard let source = ask.sourceOf(cite.sourceId) else { return }
    write.tool(
      id: id,
      name: "read_source",
      summary: source.title,
      icon: "document",
      input: ["source": .string(source.id), "paragraph": .number(Double(cite.paragraph + 1))],
      duration: "0.4s",
      output: source.paragraphs.indices.contains(cite.paragraph)
        ? source.paragraphs[cite.paragraph] : ""
    )
  }

  private static func searchTool(
    _ write: Writer, _ ask: Ask, _ id: String, _ query: String, _ hits: [Cite]
  ) {
    write.tool(
      id: id,
      name: "search_sources",
      summary: TextKit.clip(query, 60),
      icon: "search",
      input: [
        "query": .string(query), "project": .string(ask.project.name),
        "sources": .number(Double(ask.sources.count)),
      ],
      duration: "0.6s",
      output: hits.isEmpty
        ? "No passage matched."
        : hits.enumerated().map { index, hit in
          "\(index + 1). \(ask.sourceOf(hit.sourceId)?.title ?? hit.sourceId), paragraph \(hit.paragraph + 1)"
        }.joined(separator: "\n")
    )
  }

  // MARK: The turns

  private static func noSources(_ ask: Ask, _ intent: Intent) -> Script {
    let write = Writer()
    write.reason(
      reasoning(
        ask, intent, "\"\(ask.project.name)\" has no sources, so there is nothing to read."), 1)
    write.say(
      "This project has no sources yet, so I have nothing to read. Add a file to the project's sources, or attach one to your next message, and ask again. I only work from what is in the library: I follow a script and no model is called."
    )
    return done(write, intent)
  }

  private static func summary(_ ask: Ask, _ playbook: Playbook) -> Script {
    let write = Writer()
    let count: Int
    switch ask.preferences.length {
    case .brief: count = 3
    case .thorough: count = 5
    case .standard: count = 4
    }
    let points = playbook.summary.points
    // A later answer leads with a different point.
    let shift = min(ask.attempt % 2, points.count)
    let rotated = Array(points.dropFirst(shift)) + Array(points.prefix(shift))
    let chosen = Array(rotated.prefix(count))
    let cites = chosen.map(\.cite)
    write.reason(
      reasoning(
        ask, .summary,
        "The question is about what the sources say as a whole. I should search them, read the passages that carry numbers, and lead with the point most sources agree on."
      ),
      4
    )
    write.at(
      Pace.beat,
      .plan(steps: [
        ("search", "Search the project's sources"), ("read", "Read the strongest passages"),
        ("write", "Write the answer with its citations"),
      ]))
    write.at(120, .step(id: "search", status: .running))
    searchTool(write, ask, "t1", ask.prompt, cites)
    write.at(
      80,
      .step(
        id: "search", status: .done,
        description: "\(cites.count) passages in \(Set(cites.map(\.sourceId)).count) sources"
      ))
    write.at(120, .step(id: "read", status: .running))
    for (index, cite) in cites.prefix(2).enumerated() {
      readTool(write, ask, "t\(index + 2)", cite)
    }
    write.at(80, .step(id: "read", status: .done))
    write.at(120, .step(id: "write", status: .running))
    write.at(60, .sources(cites))
    let list = chosen.enumerated().map { index, point in
      "- **\(point.label)** \(point.text) [\(index + 1)]"
    }
    .joined(separator: "\n")
    let body =
      "\(playbook.summary.lead)\n\n\(list)"
      + (ask.preferences.length == .brief ? "" : "\n\n\(playbook.summary.close)")
    let thorough = ask.preferences.length == .thorough ? "\n\n\(more(playbook) ?? "")" : ""
    write.say(opener(ask) + body + thorough + closer(ask))
    write.at(80, .step(id: "write", status: .done))
    return done(write, .summary)
  }

  private struct Made {
    var title: String
    var kind: ArtifactKind
    var meta: ArtifactMeta? = nil
    var text: String
    var pieces: [String]? = nil
    var cites: [Cite]
    var reply: String
    var thought: String
    var outline: [String]
  }

  private static func make(_ ask: Ask, _ intent: Intent, _ made: Made) -> Script {
    let write = Writer()
    write.reason(reasoning(ask, intent, made.thought), 5)
    write.at(
      Pace.beat,
      .plan(steps: made.outline.enumerated().map { index, title in ("s\(index)", title) }))
    write.at(120, .step(id: "s0", status: .running))
    for (index, cite) in made.cites.prefix(2).enumerated() {
      readTool(write, ask, "t\(index + 1)", cite)
    }
    let read = Set(made.cites.map(\.sourceId)).count
    write.at(
      made.cites.isEmpty ? 500 : 80,
      .step(
        id: "s0", status: .done,
        description: read == 0 ? nil : "\(read) \(read == 1 ? "source" : "sources") read")
    )
    write.at(120, .step(id: "s1", status: .running))
    write.artifact(
      .openArtifact(title: made.title, kind: made.kind, meta: made.meta, note: "First version"),
      made.text, made.pieces)
    write.at(80, .step(id: "s1", status: .done))
    if made.outline.count > 2 { write.at(120, .step(id: "s2", status: .running)) }
    write.at(60, .sources(made.cites))
    write.say(voiced(ask, made.reply, more(ask.playbook)))
    if made.outline.count > 2 { write.at(80, .step(id: "s2", status: .done)) }
    return done(write, intent)
  }

  private static func firstSentence(_ source: Source?, _ index: Int) -> String {
    guard let source, source.paragraphs.indices.contains(index) else { return "" }
    return TextKit.sentences(source.paragraphs[index]).first ?? ""
  }

  /// A document, a table, a chart, a script and a form for a project that has no playbook.
  public static func improvised(_ project: Project, _ sources: [Source]) -> Playbook {
    let cites = sources.prefix(4).map { Cite(sourceId: $0.id, paragraph: 0) }
    let marks = cites.indices.map { "[\($0 + 1)]" }.joined()
    let words = { (source: Source) in
      String(TextKit.wordCount(source.paragraphs.joined(separator: " ")))
    }
    let spec = """
      {
        "spec": "polymorph-screen/1",
        "name": "SourceIntake",
        "purpose": "Records a source someone wants added to the project.",
        "inputs": [
          {
            "name": "onSubmit",
            "type": "() => void"
          }
        ],
        "root": {
          "component": "Card",
          "props": {
            "title": "Suggest a source"
          },
          "children": [
            {
              "component": "Stack",
              "props": {
                "gap": 4
              },
              "children": [
                {
                  "component": "FormField",
                  "props": {
                    "label": "Title"
                  },
                  "children": [
                    {
                      "component": "Input",
                      "props": {
                        "name": "title"
                      }
                    }
                  ]
                },
                {
                  "component": "FormField",
                  "props": {
                    "label": "Why it matters"
                  },
                  "children": [
                    {
                      "component": "Textarea",
                      "props": {
                        "name": "why",
                        "rows": 3
                      }
                    }
                  ]
                },
                {
                  "component": "Button",
                  "props": {
                    "label": "Suggest it",
                    "icon": "confirm",
                    "onClick": {
                      "$": "onSubmit"
                    }
                  }
                }
              ]
            }
          ]
        }
      }

      """
    let count = sources.count == 1 ? "one source" : "\(sources.count) sources"
    return Playbook(
      projectId: project.id,
      prompts: [],
      summary: SummaryPlay(
        lead: "Here is what the \(count) in \"\(project.name)\" open with.",
        points: sources.prefix(5).map {
          Point(
            label: "\($0.title).", text: firstSentence($0, 0),
            cite: Cite(sourceId: $0.id, paragraph: 0))
        },
        close:
          "I have no prepared reading of this project, so this is the first line of each source and not a judgement."
      ),
      brief: BriefPlay(
        title: "Notes on \(project.name)",
        markdown: "# Notes on \(project.name)\n\n\(project.summary)\n\n"
          + sources.prefix(6).map { source in
            "## \(source.title)\n\n"
              + [firstSentence(source, 0), firstSentence(source, 1)].filter { !$0.isEmpty }.joined(
                separator: " ")
          }.joined(separator: "\n\n") + "\n",
        cites: cites,
        reply:
          "I wrote a set of notes from the project's sources and opened it in the conversation \(marks). It has a section for each source with its opening lines. I have no prepared reading of this project, so the notes are an outline to edit and not an argument.",
        questions: [
          "Which of these sources would you trust most, and why?",
          "What is missing from the library?",
          "Who is the reader of these notes?",
        ]
      ),
      table: TablePlay(
        title: "Sources in \(project.name)",
        columns: ["Source", "Kind", "Author", "Paragraphs", "Words"],
        rows: sources.map {
          [$0.title, $0.kind.rawValue, $0.author, String($0.paragraphs.count), words($0)]
        },
        cites: cites,
        reply:
          "The table lists every source in the project with its size \(marks). Ask me to sort it by words to see where most of the reading is."
      ),
      chart: ChartPlay(
        title: "Words per source in \(project.name)",
        form: "bar",
        unit: "words",
        columns: ["Source", "Words"],
        rows: sources.map { [TextKit.clip($0.title, 24), words($0)] },
        query:
          "SELECT title, word_count\nFROM library\nWHERE project = '\(project.id)'\nORDER BY added_at;",
        table: "library",
        cites: cites,
        reply:
          "The chart shows how long each source is \(marks). It is the only number I can count in a project I have no prepared reading of."
      ),
      code: CodePlay(
        title: "word_counts.py",
        language: "python",
        text:
          "import pathlib\nimport sys\n\n\ndef count_words(path):\n    return len(path.read_text(encoding=\"utf-8\").split())\n\n\ndef main(folder):\n    for path in sorted(pathlib.Path(folder).glob(\"*.txt\")):\n        print(f\"{count_words(path):>8}  {path.name}\")\n\n\nif __name__ == \"__main__\":\n    main(sys.argv[1] if len(sys.argv) > 1 else \".\")\n",
        test:
          "\n\ndef test_count_words(tmp_path):\n    file = tmp_path / \"a.txt\"\n    file.write_text(\"one two three\")\n    assert count_words(file) == 3\n",
        reply:
          "Here is a short script that counts the words in each text file in a folder. It reads local files and prints a table."
      ),
      screen: ScreenPlay(
        title: "Source intake form",
        spec: spec,
        reply:
          "I drew a short form for logging a new source. It is live: fill it in and press the button, and the values come back here."
      ),
      send: SendPlay(
        to: "team@understory.example",
        subject: "\(project.name): where we are",
        body: "The project has \(sources.count) sources so far. \(firstSentence(sources.first, 0))"
      )
    )
  }

  private static func chart(_ ask: Ask, _ playbook: Playbook) -> Script {
    let write = Writer()
    let held = playbook.chart
    write.reason(
      reasoning(
        ask, .chart,
        "A chart needs numbers by category, and the notes on the data describe a file I can query. Running a query is an action, so I should show it and ask first."
      ),
      4
    )
    write.say(
      "To draw this I need to run one query against `\(held.table)`. It only reads. Here it is before I run it."
    )
    write.at(
      Pace.beat,
      .tool(
        id: "t1", name: "run_query", summary: held.table, icon: "terminal",
        input: .string(held.query), approval: true))
    write.at(
      200,
      .approval(
        id: "a1",
        title: "Run this query on \(held.table)?",
        description:
          "Fern will run one read-only query against the file in this project's library. Nothing is written, and nothing leaves this phone.",
        detail: held.query,
        tone: "neutral",
        approveLabel: "Run the query",
        denyLabel: "Don't run it"
      )
    )
    let sheet = TextKit.writeSheet(held.columns, held.rows)
    let yes = Writer()
    yes.at(120, .tooled(id: "t1", status: .running))
    yes.at(1400, .tooled(id: "t1", status: .done, output: sheet, duration: "1.4s"))
    yes.artifact(
      .openArtifact(
        title: held.title, kind: .chart, meta: ArtifactMeta(form: held.form, unit: held.unit),
        note: "First version"),
      "",
      TextKit.lines(sheet)
    )
    yes.at(60, .sources(held.cites))
    yes.say(voiced(ask, held.reply, more(ask.playbook)))
    yes.at(140, .done)

    let no = Writer()
    no.at(120, .tooled(id: "t1", status: .denied, message: "You chose not to run this query."))
    no.at(60, .sources(Array(held.cites.prefix(1))))
    no.say(
      "I did not run the query, so there is no chart. The notes on the data already give the headline numbers [1], and I can answer from those. If you change your mind, ask for the chart again and I will show you the query once more."
    )
    no.at(140, .done)
    return done(write, .chart, after: [.approved: yes.steps, .denied: no.steps])
  }

  private static func send(_ ask: Ask, _ playbook: Playbook) -> Script {
    let write = Writer()
    let to = playbook.send.to
    let subject = playbook.send.subject
    let body = playbook.send.body
    write.reason(
      reasoning(
        ask, .send,
        "Sending anything on the person's behalf needs their yes. I should write the message, show exactly who gets it and what it says, and wait."
      ),
      3
    )
    write.say(
      "Here is the summary I would send. It goes nowhere until you allow it.\n\n> **\(subject)**\n>\n> \(body)"
    )
    write.at(
      Pace.beat,
      .tool(
        id: "t1", name: "send_summary", summary: to, icon: "mail",
        input: ["to": .string(to), "subject": .string(subject)], approval: true)
    )
    write.at(
      200,
      .approval(
        id: "a1",
        title: "Send this summary?",
        description:
          "One message goes to the address below, from your account. This demo has no mail server: allowing it records the summary as sent and sends nothing.",
        detail: "To: \(to)\nSubject: \(subject)\n\n\(body)",
        tone: "warning",
        approveLabel: "Send it",
        denyLabel: "Don't send"
      )
    )
    let yes = Writer()
    yes.at(120, .tooled(id: "t1", status: .running))
    yes.at(
      1100,
      .tooled(
        id: "t1", status: .done, output: "Recorded as sent to \(to).\nNothing left this phone.",
        duration: "1.1s"))
    yes.say(
      "Done. The summary is recorded as sent to \(to). The record stays on this turn, with what was sent and when."
    )
    yes.at(140, .done)

    let no = Writer()
    no.at(120, .tooled(id: "t1", status: .denied, message: "You chose not to send it."))
    no.say(
      "Not sent. The draft stays above if you want to copy it, and you can ask me to change the wording and try again."
    )
    no.at(140, .done)
    return done(write, .send, after: [.approved: yes.steps, .denied: no.steps])
  }

  /// What Fern can change in each kind of artifact, in words.
  public static let known: [ArtifactKind: String] = [
    .document: "shorten it, add a summary, add open questions or add next steps",
    .code: "add a test or add a header",
    .table: "sort it by a column or add a total row",
    .chart: "switch between bars and lines, sort it or add a total",
    .screen: "add a notes field, a consent checkbox, a rating or a field for who filled it in",
  ]

  private static func change(_ ask: Ask, _ artifact: Artifact) -> Script {
    let write = Writer()
    let from = artifact.latest
    let revision = from.flatMap {
      Revise.revise(artifact, from: $0, prompt: ask.prompt, playbook: ask.playbook)
    }
    write.reason(
      reasoning(
        ask, .change,
        "The request is a change to \"\(artifact.title)\", which is open beside the conversation. I should write a new version and leave the old ones as they are."
      ),
      2
    )
    guard let from, let revision else {
      write.say(
        "I do not know a change that would alter \"\(artifact.title)\" from here. I follow a script, and for this kind of artifact I can \(known[artifact.kind] ?? "")."
      )
      return done(write, .change)
    }
    let text = revision.text
    let pieces: [String]?
    switch artifact.kind {
    case .table, .chart: pieces = TextKit.lines(text)
    case .screen: pieces = TextKit.chunks(text, 48)
    default: pieces = nil
    }
    write.artifact(
      .openArtifact(
        artifactId: artifact.id, title: artifact.title, kind: artifact.kind, meta: revision.meta,
        note: revision.note),
      text,
      pieces
    )
    write.say(
      voiced(
        ask,
        "Version \(from.number + 1) of \"\(artifact.title)\" is ready. \(revision.note). The earlier versions are still there, and Compare shows what changed."
      )
    )
    return done(write, .change)
  }

  private static func attachment(_ ask: Ask) -> Script {
    let write = Writer()
    let read = ask.attachments.filter { $0.sourceId != nil }
    let unread = ask.attachments.filter { $0.sourceId == nil }
    write.reason(
      reasoning(
        ask, .attachment,
        "The person attached \(ask.attachments.count == 1 ? "a file" : "\(ask.attachments.count) files"). I should read what can be read and say plainly what cannot."
      ),
      2
    )
    var cites: [Cite] = []
    for (index, file) in read.enumerated() {
      guard let source = ask.sourceOf(file.sourceId ?? "") else { continue }
      cites.append(Cite(sourceId: source.id, paragraph: 0))
      write.tool(
        id: "t\(index + 1)",
        name: "read_attachment",
        summary: file.name,
        icon: "attach",
        input: ["file": .string(file.name), "bytes": .number(Double(file.size))],
        duration: "0.3s",
        output: TextKit.clip(source.paragraphs.first ?? "", 320)
      )
    }
    var told: [String] = []
    for (index, file) in read.enumerated() {
      guard let source = ask.sourceOf(file.sourceId ?? "") else { continue }
      let all = source.paragraphs.joined(separator: " ")
      let count = source.paragraphs.count
      told.append(
        "I read **\(file.name)**: \(TextKit.wordCount(all)) words in \(count) \(count == 1 ? "paragraph" : "paragraphs"). It opens: \"\(TextKit.clip(firstSentence(source, 0), 160))\" [\(index + 1)]"
      )
    }
    if !read.isEmpty {
      told.append(
        "\(read.count == 1 ? "It is" : "They are") in this project's library now, so I can cite \(read.count == 1 ? "it" : "them") in later answers."
      )
    }
    for file in unread {
      told.append(
        "I could not read **\(file.name)**. This demo reads text files on this phone and nothing else."
      )
    }
    // A question beside the files is answered from the files first.
    let asked = ask.prompt.trimmed
    if !asked.isEmpty && !read.isEmpty {
      let mine = ask.sources.filter { source in read.contains { $0.sourceId == source.id } }
      // A file's first paragraph is quoted above already, so it is not quoted again as an answer.
      let hits = Search.passages(mine, asked, limit: 3).filter { $0.paragraph != 0 }.prefix(2)
      for hit in hits {
        cites.append(hit.cite)
        let paragraphs = ask.sourceOf(hit.sourceId)?.paragraphs ?? []
        let paragraph = paragraphs.indices.contains(hit.paragraph) ? paragraphs[hit.paragraph] : ""
        told.append("On your question: \"\(TextKit.clip(paragraph, 220))\" [\(cites.count)]")
      }
      if hits.isEmpty {
        told.append(
          "I searched the \(read.count == 1 ? "file" : "files") for your question and found no passage that matches its words."
        )
      }
    }
    write.at(60, .sources(cites))
    write.say(told.joined(separator: "\n\n"))
    return done(write, .attachment)
  }

  private static func search(_ ask: Ask, _ intent: Intent, _ within: [Source]) -> Script {
    let write = Writer()
    let length = ask.preferences.length
    let wanted: Int
    switch length {
    case .brief: wanted = 2
    case .thorough: wanted = 4
    case .standard: wanted = 3
    }
    let found = Search.passages(within, ask.prompt, limit: wanted + ask.attempt)
    let hits = found.count > wanted ? Array(found.dropFirst(ask.attempt).prefix(wanted)) : found
    write.reason(
      reasoning(
        ask, intent,
        "I have no prepared answer for this, so I should search the project's sources for passages that share its words and quote what I find."
      ),
      3
    )
    searchTool(write, ask, "t1", ask.prompt, hits.map(\.cite))
    guard let first = hits.first else {
      let count = within.count == 1 ? "the one source" : "the \(within.count) sources"
      write.say(
        "I could not find that in \(count) of \"\(ask.project.name)\". I follow a script and search only what is in the library, so I cannot answer from general knowledge.\n\nHere is what I can do in this project:\n\n- summarise what the sources say\n- draft a brief or a memo\n- compare options in a table\n- chart the data, after asking to run a query\n- write a script\n- draw a form as a live screen\n\nTry one of those, or add a source that covers your question."
      )
      return done(write, intent)
    }
    readTool(write, ask, "t2", first.cite)
    write.at(60, .sources(hits.map(\.cite)))
    let quoted = hits.enumerated().map { index, hit -> String in
      let source = ask.sourceOf(hit.sourceId)
      let paragraphs = source?.paragraphs ?? []
      let paragraph = paragraphs.indices.contains(hit.paragraph) ? paragraphs[hit.paragraph] : ""
      let said =
        length == .thorough
        ? paragraph : TextKit.sentences(paragraph).prefix(2).joined(separator: " ")
      return "- **\(source?.title ?? "A source"):** \(said) [\(index + 1)]"
    }.joined(separator: "\n")
    let tail =
      length == .brief
      ? ""
      : "\n\nThese are the passages that share the most words with your question. I searched and quoted: I did not weigh them against each other."
    write.say(
      "\(opener(ask))Here is what the project's sources say about that.\n\n\(quoted)\(tail)\(closer(ask))"
    )
    return done(write, intent)
  }

  private static let address = Pattern(#"https?://\S+"#)

  private static func fetchTurn(_ ask: Ask) -> Script {
    let write = Writer()
    let url = address.firstMatch(in: ask.prompt)?.value ?? "the open web"
    write.reason(
      reasoning(
        ask, .fetch,
        "This asks for something outside the library. I can try the fetch tool, but this workspace has no network."
      ), 2)
    write.tool(
      id: "t1",
      name: "fetch_url",
      summary: TextKit.clip(url, 60),
      icon: "network",
      input: ["url": .string(url)],
      duration: "0.2s",
      status: .error,
      message: "No network. This workspace reads only what is in its library."
    )
    let hits = Search.passages(ask.sources, ask.prompt, limit: 2)
    if !hits.isEmpty {
      write.at(60, .sources(hits.map(\.cite)))
      let lines = hits.enumerated().map { index, hit -> String in
        let paragraphs = ask.sourceOf(hit.sourceId)?.paragraphs ?? []
        let paragraph = paragraphs.indices.contains(hit.paragraph) ? paragraphs[hit.paragraph] : ""
        return "- " + TextKit.sentences(paragraph).prefix(2).joined(separator: " ")
          + " [\(index + 1)]"
      }.joined(separator: "\n")
      write.say(
        "I could not fetch that. Nothing in Understory leaves this phone, so there is no web to read.\n\nThe library does have something close:\n\n\(lines)\n\nIf you have the page as a text file, attach it and I will read it here."
      )
    } else {
      write.say(
        "I could not fetch that. Nothing in Understory leaves this phone, so there is no web to read. If you have the page as a text file, attach it and I will read it here."
      )
    }
    return done(write, .fetch)
  }

  private static func help(_ ask: Ask) -> Script {
    let write = Writer()
    write.reason(
      reasoning(ask, .help, "The person is asking what I am. I should be plain about it."), 1)
    write.say(
      "I am Fern, and I am scripted. No model is called and nothing leaves this phone. I match your words to a set of prepared turns and build each answer from the \(ask.sources.count) sources in \"\(ask.project.name)\".\n\nI can:\n\n- **Summarise** what the sources say, with citations you can open\n- **Draft** a brief or a memo in the conversation\n- **Compare** options in a table\n- **Chart** the data, after asking to run a query\n- **Write** a script\n- **Draw** a form as a live screen\n- **Send** a summary, after asking\n\nAnything else gets a search of the library, with the passages quoted."
    )
    return done(write, .help)
  }

  private static func answers(_ ask: Ask) -> Script {
    let write = Writer()
    let parsed = ask.prompt.firstIndex(of: "{").flatMap {
      try? JSONValue.parse(String(ask.prompt[$0...]))
    }
    let values =
      parsed.flatMap { $0.members != nil ? $0["values"] : nil }.flatMap {
        $0.members != nil ? $0 : nil
      }
      ?? .object([])
    let changed = (parsed?["changed"]?.elements ?? []).compactMap { element -> String? in
      switch element {
      case .string(let text): return text
      case .number(let value): return TextKit.number(value)
      case .bool(let value): return value ? "true" : "false"
      case .null: return "null"
      default: return nil
      }
    }
    let names = values.keys
    write.reason(
      reasoning(
        ask, .answers,
        "The screen sent its values as data. I should read them back so the person can see what a host is told."
      ), 1)
    write.tool(
      id: "t1",
      name: "record_answers",
      summary: "\(names.count) fields",
      icon: "ledger",
      input: values,
      duration: "0.1s",
      output: "Kept on this turn only."
    )
    if names.isEmpty {
      write.say("The screen sent no named values.")
    } else {
      let which =
        changed.isEmpty
        ? "None of them was changed from what the screen started with"
        : "You changed \(changed.map { "`\($0)`" }.joined(separator: ", "))"
      write.say(
        "The screen sent \(names.count) values. \(which), and the rest are the defaults I wrote.\n\n"
          + names.map { "- `\($0)`: \(values[$0]?.compact ?? "null")" }.joined(separator: "\n")
          + "\n\nA real assistant would act on these. I only read them back, and they are kept on this turn."
      )
    }
    return done(write, .answers)
  }

  /// The turn that answers a prompt, as timed events.
  public static func scriptFor(_ ask: Ask) -> Script {
    let intent = intentOf(ask)
    switch intent {
    case .answers: return answers(ask)
    case .help: return help(ask)
    case .change:
      // `intentOf` names a change only when an artifact is open.
      guard let open = ask.open else { return search(ask, .search, ask.sources) }
      return change(ask, open)
    case .attachment: return attachment(ask)
    case .fetch: return fetchTurn(ask)
    default: break
    }
    if ask.sources.isEmpty { return noSources(ask, intent) }
    let playbook = ask.playbook ?? improvised(ask.project, ask.sources)
    switch intent {
    case .summary:
      return summary(ask, playbook)
    case .mentioned:
      let named = ask.sources.filter { ask.mentioned.contains($0.id) }
      return search(ask, intent, named.isEmpty ? ask.sources : named)
    case .brief:
      return make(
        ask, intent,
        Made(
          title: playbook.brief.title,
          kind: .document,
          text: playbook.brief.markdown,
          cites: playbook.brief.cites,
          reply: playbook.brief.reply,
          thought:
            "A document for someone else to read should lead with what it asks for. I should read the sources that carry the numbers, outline, and write it beside the conversation so it can be edited.",
          outline: [
            "Read the sources that carry the numbers", "Write the document",
            "Check each figure against its passage",
          ]
        ))
    case .table:
      let sheet = TextKit.writeSheet(playbook.table.columns, playbook.table.rows)
      return make(
        ask, intent,
        Made(
          title: playbook.table.title,
          kind: .table,
          text: sheet,
          pieces: TextKit.lines(sheet),
          cites: playbook.table.cites,
          reply: playbook.table.reply,
          thought:
            "A comparison reads best as rows against the same columns. I should take each figure from the passage that states it and leave a cell empty where no source says.",
          outline: ["Find the figures in the sources", "Build the table"]
        ))
    case .code:
      return make(
        ask, intent,
        Made(
          title: playbook.code.title,
          kind: .code,
          meta: ArtifactMeta(language: playbook.code.language),
          text: playbook.code.text,
          cites: [],
          reply: playbook.code.reply,
          thought:
            "The script should read a local file, do one thing and print a table. I cannot run it here, so I should say that.",
          outline: ["Decide what the file looks like", "Write the script"]
        ))
    case .screen:
      return make(
        ask, intent,
        Made(
          title: playbook.screen.title,
          kind: .screen,
          text: playbook.screen.spec,
          pieces: TextKit.chunks(playbook.screen.spec, 48),
          cites: [],
          reply: playbook.screen.reply,
          thought:
            "A form is better drawn than described. I should write it as a screen spec, which the app draws with its own members while it arrives, and bind one action so the answers come back as data.",
          outline: ["Choose the questions", "Write the screen spec"]
        ))
    case .chart:
      return chart(ask, playbook)
    case .send:
      return send(ask, playbook)
    default:
      return search(ask, intent, ask.sources)
    }
  }
}
